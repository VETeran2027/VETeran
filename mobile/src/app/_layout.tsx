import "react-native-url-polyfill/auto";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "../auth/SessionContext";
import VoiceAssistantBubble from "../components/assistant/VoiceAssistantBubble";
import { ToastProvider } from "../components/ui/toast";
import { hydrateStorage, installApiHeaders } from "@/dom/platform";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
installApiHeaders();

/**
 * Root of the app: providers, the screen stack, and the voice assistant,
 * which floats above every screen and keeps its conversation while the user
 * moves between them.
 */
export default function RootLayout() {
  // Stored values (the session token above all) are read synchronously by the
  // screens, so they are loaded before the first screen renders.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    hydrateStorage().finally(() => {
      setReady(true);
      void SplashScreen.hideAsync().catch(() => undefined);
    });
  }, []);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ToastProvider>
        <SessionProvider>
          <View style={{ flex: 1 }}>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: "slide_from_right",
                contentStyle: { backgroundColor: "#f8fafc" },
              }}
            />
            <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
              <VoiceAssistantBubble />
            </View>
          </View>
        </SessionProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
