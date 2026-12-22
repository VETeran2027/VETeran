import * as Updates from "expo-updates";
import { useEffect } from "react";
import { AppState } from "react-native";

/**
 * Apply over-the-air updates the first time the app opens, not the second.
 *
 * Left alone, expo-updates downloads a new update in the background and only
 * runs it on the *next* launch, so everyone had to open, close and open the
 * app again. Instead:
 *
 * - At start-up, while the splash screen is still showing, look for an update
 *   and, if there is one, download it and restart into it. Nobody sees the old
 *   version. If that takes longer than START_BUDGET_MS (slow network), give up
 *   and open the version already on the phone; expo-updates keeps downloading
 *   and the next launch gets it.
 * - When the app comes back after at least AWAY_MS in the background (Android
 *   rarely kills apps, so "opening" it is often just resuming), do the same.
 *   Short trips away (the camera, photo picker, share sheet, calendar) never
 *   trigger it, so a form being filled in is never thrown away.
 */
const START_BUDGET_MS = 6_000;
const AWAY_MS = 10 * 60_000;

const enabled = Updates.isEnabled && !__DEV__;

/** Download and switch to a newer update if one exists. Never throws. */
async function applyIfAvailable(): Promise<void> {
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return;
    const fetched = await Updates.fetchUpdateAsync();
    if (fetched.isNew) await Updates.reloadAsync();
  } catch {
    // Offline, Expo unreachable, or a bad update: keep running what we have.
  }
}

/** Start-up check, bounded so a slow network can't hold the splash screen. */
export function applyUpdateAtStartup(): Promise<void> {
  if (!enabled) return Promise.resolve();
  return Promise.race([applyIfAvailable(), new Promise<void>((done) => setTimeout(done, START_BUDGET_MS))]);
}

/** Re-check when the app returns after a long time in the background. */
export function useApplyUpdatesOnResume(): void {
  useEffect(() => {
    if (!enabled) return;
    let leftAt: number | null = null;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") leftAt = Date.now();
      else if (state === "active" && leftAt !== null) {
        const away = Date.now() - leftAt;
        leftAt = null;
        if (away >= AWAY_MS) void applyIfAvailable();
      }
    });
    return () => sub.remove();
  }, []);
}
