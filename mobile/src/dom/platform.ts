/**
 * The browser services the web app relied on, rebuilt for a phone:
 * where the API lives, synchronous key-value storage, and file objects.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// ---------------------------------------------------------------------------
// API location
//
// On the web the Vite dev server proxied /v1 and /media to FastAPI, so every
// URL could stay origin-relative. A phone has no origin to be relative to.
// EXPO_PUBLIC_API_URL wins when set; otherwise, during development, the API
// is assumed to run on port 8000 of the same machine that serves the bundle
// (the laptop running `npx expo start`), which is what a phone on the same
// Wi-Fi network can reach.

function guessApiOrigin(): string {
  const hostUri = Constants.expoConfig?.hostUri ?? "";
  const host = hostUri.split(":")[0];
  if (host) return `http://${host}:8000`;
  if (Platform.OS === "android") return "http://10.0.2.2:8000";
  return "http://localhost:8000";
}

export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || guessApiOrigin()).replace(/\/+$/, "");

/**
 * Headers every request to our API carries. The free ngrok tunnel puts a
 * warning page in front of requests that look like a browser's; this header
 * tells it the request comes from our own app. Harmless anywhere else.
 */
export const API_HEADERS: Record<string, string> = { "ngrok-skip-browser-warning": "1" };

let fetchPatched = false;

/** Add API_HEADERS to every fetch() aimed at the API, whoever makes it. */
export function installApiHeaders(): void {
  if (fetchPatched) return;
  fetchPatched = true;
  const original = globalThis.fetch.bind(globalThis);
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(API_ORIGIN)) return original(input, init);
    const headers = new Headers(init?.headers ?? (typeof input === "object" && "headers" in input ? input.headers : undefined));
    for (const [key, value] of Object.entries(API_HEADERS)) if (!headers.has(key)) headers.set(key, value);
    return original(input, { ...init, headers });
  }) as typeof fetch;
}

/** Absolute URL for an API path or a stored media path such as "/media/x.jpg". */
export function apiUrl(path: string): string;
export function apiUrl(path: string | null | undefined): string | null | undefined;
export function apiUrl(path: string | null | undefined): string | null | undefined {
  if (!path) return path;
  if (/^(https?:|data:|file:|blob:|content:|ph:|asset:)/i.test(path)) return path;
  return `${API_ORIGIN}${path.startsWith("/") ? "" : "/"}${path}`;
}

// ---------------------------------------------------------------------------
// Storage
//
// The web code reads localStorage synchronously (the session token is read on
// every request). Native storage is asynchronous, so everything is loaded into
// memory once at start-up (`hydrateStorage`, awaited by the root layout) and
// written through in the background. The session token goes to the device's
// secure keychain/keystore rather than plain storage.

const SECURE_KEYS = new Set(["veteran.token"]);
const memory = new Map<string, string>();
let hydrated = false;

const secureAvailable = Platform.OS !== "web";

function secureKey(key: string): string {
  // SecureStore keys allow only alphanumerics, ".", "-" and "_".
  return key.replace(/[^A-Za-z0-9._-]/g, "_");
}

export async function hydrateStorage(): Promise<void> {
  if (hydrated) return;
  try {
    const keys = await AsyncStorage.getAllKeys();
    const pairs = await AsyncStorage.multiGet(keys);
    for (const [key, value] of pairs) if (value !== null) memory.set(key, value);
  } catch {
    // Storage unavailable: start empty rather than not at all.
  }
  for (const key of SECURE_KEYS) {
    try {
      const value = secureAvailable
        ? await SecureStore.getItemAsync(secureKey(key))
        : await AsyncStorage.getItem(key);
      if (value !== null && value !== undefined) memory.set(key, value);
    } catch {
      // ignore
    }
  }
  hydrated = true;
}

function persist(key: string, value: string | null): void {
  const secure = SECURE_KEYS.has(key) && secureAvailable;
  const op = secure
    ? value === null
      ? SecureStore.deleteItemAsync(secureKey(key))
      : SecureStore.setItemAsync(secureKey(key), value)
    : value === null
      ? AsyncStorage.removeItem(key)
      : AsyncStorage.setItem(key, value);
  op.catch(() => undefined);
}

/** Drop-in for `localStorage`: synchronous reads, persisted on the device. */
export const storage = {
  getItem(key: string): string | null {
    return memory.has(key) ? memory.get(key)! : null;
  },
  setItem(key: string, value: string): void {
    memory.set(key, String(value));
    persist(key, String(value));
  },
  removeItem(key: string): void {
    memory.delete(key);
    persist(key, null);
  },
};

const sessionMemory = new Map<string, string>();

/** Drop-in for `sessionStorage`: lives as long as the app process. */
export const sessionStore = {
  getItem(key: string): string | null {
    return sessionMemory.has(key) ? sessionMemory.get(key)! : null;
  },
  setItem(key: string, value: string): void {
    sessionMemory.set(key, String(value));
  },
  removeItem(key: string): void {
    sessionMemory.delete(key);
  },
};

// ---------------------------------------------------------------------------
// Files
//
// A browser `File` becomes a reference to a file on the device. React Native's
// FormData uploads `{ uri, name, type }` objects, so the shape below can be
// appended to FormData exactly where the web code appended a File.

export interface DeviceFile {
  uri: string;
  name: string;
  type: string;
  size: number;
  lastModified: number;
  /**
   * The file's contents. Expo's fetch (the default since SDK 54) builds
   * multipart bodies from parts that can hand over their bytes; it does not
   * read `{ uri }` references the way React Native's old fetch did. Without
   * this, every upload failed with "Unsupported FormDataPart implementation".
   */
  bytes: () => Promise<Uint8Array>;
}

export function deviceFile(uri: string, name?: string | null, type?: string | null, size?: number | null): DeviceFile {
  // Some native modules report a bare path; file APIs want a URI.
  const fileUri = uri.startsWith("/") ? `file://${uri}` : uri;
  const fallbackName = fileUri.split("/").pop()?.split("?")[0] || "file";
  return {
    uri: fileUri,
    name: name || fallbackName,
    type: type || guessMime(name || fallbackName),
    size: size ?? 0,
    lastModified: Date.now(),
    async bytes() {
      const { File } = await import("expo-file-system");
      return new File(fileUri).bytes();
    },
  };
}

function guessMime(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    heic: "image/heic",
    gif: "image/gif",
    pdf: "application/pdf",
    m4a: "audio/m4a",
    mp4: "video/mp4",
    webm: "audio/webm",
    wav: "audio/wav",
    caf: "audio/x-caf",
    "3gp": "audio/3gpp",
  };
  return map[ext] ?? "application/octet-stream";
}

/** Replacement for `URL.createObjectURL(file)`: a device file already has a URI. */
export function objectUrl(file: unknown): string {
  if (file && typeof file === "object" && "uri" in file) return (file as DeviceFile).uri;
  return "";
}

/** Replacement for `URL.revokeObjectURL`: nothing to release on a phone. */
export function revokeObjectUrl(_url: string): void {}

// ---------------------------------------------------------------------------
// Saving a file the user asked for
//
// The web code built a Blob and clicked a hidden <a download>. On a phone the
// file is written to the app's cache and handed to the share sheet, where the
// user can save it to Files, open it in their calendar, or send it on.

export async function saveAndShareFile(name: string, contents: string, mimeType: string): Promise<boolean> {
  if (Platform.OS === "web") {
    const blob = new Blob([contents], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    return true;
  }
  const { File, Paths } = await import("expo-file-system");
  const Sharing = await import("expo-sharing");
  const file = new File(Paths.cache, name);
  try {
    if (file.exists) file.delete();
  } catch {
    // A stale copy that cannot be removed is overwritten below.
  }
  file.create();
  file.write(contents);
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
  return true;
}

// ---------------------------------------------------------------------------
// Confirmation dialogs (`window.confirm`)

export function confirmAsync(message: string, confirmLabel = "OK", destructive = true): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Alert } = require("react-native") as typeof import("react-native");
    Alert.alert("Are you sure?", message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

// ---------------------------------------------------------------------------
// Location (`navigator.geolocation`), same callback shape as the browser API.

interface Position {
  coords: { latitude: number; longitude: number; accuracy: number | null };
}

export const geolocation = {
  getCurrentPosition(
    success: (position: Position) => void,
    failure?: (error: { code: number; message: string }) => void,
    options?: { timeout?: number },
  ): void {
    (async () => {
      const Location = await import("expo-location");
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw Object.assign(new Error("Permission denied"), { code: 1 });
      const timeout = options?.timeout ?? 15_000;
      const found = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) => setTimeout(() => reject(Object.assign(new Error("Timed out"), { code: 3 })), timeout)),
      ]);
      success({ coords: { latitude: found.coords.latitude, longitude: found.coords.longitude, accuracy: found.coords.accuracy } });
    })().catch((error: { code?: number; message?: string }) => {
      failure?.({ code: error?.code ?? 2, message: error?.message ?? "Location unavailable" });
    });
  },
};

// ---------------------------------------------------------------------------
// Keyboard
//
// iOS: screens use KeyboardAvoidingView, which works reliably there.
// Android: depending on the device and edge-to-edge mode, the window may or may
// not shrink when the keyboard opens. KeyboardAvoidingView on top of a window
// that already shrank takes the keyboard's height off twice, which left only
// half a screen and pushed buttons out of reach. Instead, Android screens add
// the keyboard's height as extra room at the end of their scroll view: if the
// window shrank as well, that only adds blank space below the last control,
// and if it did not, it is exactly what lets the last control scroll into view.

import { useEffect as useKeyboardEffect, useState as useKeyboardState } from "react";
import { Keyboard } from "react-native";

export function useAndroidKeyboardInset(): number {
  const [inset, setInset] = useKeyboardState(0);
  useKeyboardEffect(() => {
    if (Platform.OS !== "android") return;
    const show = Keyboard.addListener("keyboardDidShow", (e) => setInset(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return inset;
}
