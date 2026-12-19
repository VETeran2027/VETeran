import { ActivityIndicator } from "react-native";
import { resolveClasses } from "@/dom/tw";

type Size = "sm" | "md" | "lg";

const SIZE: Record<Size, number> = { sm: 16, md: 24, lg: 40 };

/** Loading indicator. A text-* class sets its colour, as it did on the web. */
export default function Spinner({
  size = "md",
  className = "",
}: {
  size?: Size;
  className?: string;
}) {
  const r = resolveClasses(className);
  const color = (r.text.color as string | undefined) ?? "#4f46e5";
  const scale = SIZE[size] / 20;
  return (
    <ActivityIndicator
      accessibilityLabel="Loading"
      color={color}
      size={size === "lg" ? "large" : "small"}
      style={size === "sm" ? { transform: [{ scale }] , width: SIZE.sm, height: SIZE.sm } : undefined}
    />
  );
}
