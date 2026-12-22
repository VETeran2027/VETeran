import { Img, Span } from "@/dom/dom";
type Size = "sm" | "md" | "lg";

const SIZE_CLASSES: Record<Size, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-16 w-16 text-xl",
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

export default function Avatar({
  name,
  src,
  size = "md",
  className = "",
}: {
  name: string;
  src?: string | null;
  size?: Size;
  className?: string;
}) {
  if (src) {
    return (
      <Img
        src={src}
        alt={name}
        className={`rounded-full border-2 border-white object-cover ${SIZE_CLASSES[size]} ${className}`}
      />
    );
  }
  return (
    <Span
      aria-hidden
      className={`inline-flex items-center justify-center rounded-full border-2 border-white bg-primary-500 font-semibold text-white ${SIZE_CLASSES[size]} ${className}`}
    >
      {initials(name) || "?"}
    </Span>
  );
}
