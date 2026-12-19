import { createContext, useCallback, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Div } from "@/dom/dom";

type ToastKind = "success" | "error" | "info";

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  toast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const KIND_CLASSES: Record<ToastKind, string> = {
  success: "bg-emerald-600",
  error: "bg-rose-600",
  info: "bg-slate-800",
};

const TOAST_DURATION_MS = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const insets = useSafeAreaInsets();

  const toast = useCallback((message: string, kind: ToastKind = "info") => {
    const id = nextId.current++;
    setToasts((current) => [...current, { id, kind, message }]);
    setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, TOAST_DURATION_MS);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <View
        pointerEvents="none"
        accessibilityLiveRegion="polite"
        style={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + 16, zIndex: 50, gap: 8 }}
      >
        {toasts.map((item) => (
          <Div
            key={item.id}
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${KIND_CLASSES[item.kind]}`}
          >
            {item.message}
          </Div>
        ))}
      </View>
    </ToastContext.Provider>
  );
}

/** Show transient feedback: `const { toast } = useToast(); toast("Saved!", "success");` */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
