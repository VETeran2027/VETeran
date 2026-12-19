import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal as RNModal, Platform, Pressable, ScrollView, View } from "react-native";
import { useAndroidKeyboardInset } from "@/dom/platform";
import { Button as HButton, Div, H2 } from "@/dom/dom";
import { XIcon } from "./icons";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Rendered right-aligned below the content, typically Buttons. */
  footer?: ReactNode;
}

/**
 * A dialog over the current screen. The title and the footer stay put and
 * only the content scrolls, so the buttons — the reason the dialog is open —
 * can always be reached, also while the keyboard is up.
 */
export default function Modal({ open, onClose, title, children, footer }: ModalProps) {
  const keyboardInset = useAndroidKeyboardInset();
  return (
    <RNModal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} enabled={Platform.OS === "ios"} style={{ flex: 1 }}>
        <Pressable
          onPress={onClose}
          style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.5)", justifyContent: "center", padding: 16, paddingBottom: 16 + keyboardInset }}
        >
          <Pressable
            onPress={() => undefined}
            accessibilityViewIsModal
            accessibilityLabel={title}
            style={{
              maxHeight: "90%",
              width: "100%",
              maxWidth: 512,
              alignSelf: "center",
              borderRadius: 16,
              backgroundColor: "#ffffff",
              padding: 24,
            }}
          >
            <Div className="flex shrink-0 items-start justify-between gap-4">
              <H2 className="flex-1 text-lg font-semibold text-slate-800">{title}</H2>
              <HButton onClick={onClose} aria-label="Close dialog" className="rounded-lg p-1 text-slate-400">
                <XIcon className="h-4 w-4" />
              </HButton>
            </Div>
            <ScrollView style={{ marginTop: 16, flexShrink: 1 }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
            {footer && (
              <View style={{ marginTop: 24, flexDirection: "row", justifyContent: "flex-end", gap: 12, flexWrap: "wrap" }}>
                {footer}
              </View>
            )}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </RNModal>
  );
}
