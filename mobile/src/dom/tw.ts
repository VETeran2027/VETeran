/**
 * Tailwind class strings -> React Native styles.
 *
 * The web app was written with Tailwind classes. Rather than hand-translate
 * thousands of class strings, the mobile port keeps them and resolves them at
 * runtime through twrnc, plus a thin layer for what twrnc does not do (web-only
 * states, grid, ring, line clamping, responsive prefixes evaluated against the
 * phone's width, and text styles that cascade the way CSS does).
 */
import { Dimensions, type TextStyle, type ViewStyle } from "react-native";
import { create } from "twrnc";

export const tw = create({
  theme: {
    extend: {
      colors: {
        primary: {
          50: "#eef2ff",
          100: "#e0e7ff",
          200: "#c7d2fe",
          300: "#a5b4fc",
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          800: "#3730a3",
          900: "#312e81",
          950: "#1e1b4b",
        },
      },
    },
  },
});

const BREAKPOINTS: Record<string, number> = { sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 };

/** Prefixes that describe browser states a touch screen does not have. */
const DROPPED_PREFIXES = new Set([
  "hover", "focus", "focus-visible", "focus-within", "group-hover", "group-focus", "peer-focus",
  "peer-checked", "peer-hover", "active", "visited", "print", "motion-safe", "motion-reduce",
  "dark", "file", "selection", "marker", "open", "group-open", "first-letter", "first-line",
  "aria-selected", "aria-current", "aria-expanded", "aria-pressed", "aria-disabled", "data-active",
  "invalid", "required", "checked", "even", "odd", "first", "last", "only", "empty", "target",
  "before", "after", "backdrop", "has-checked", "group-aria-selected", "enabled", "read-only",
]);

const DROPPED_PATTERNS = [
  /^transition/, /^duration-/, /^ease-/, /^delay-/, /^animate-/, /^cursor-/, /^select-/,
  /^outline/, /^ring-offset/, /^whitespace-/, /^break-/, /^antialiased$/, /^list-/, /^resize/,
  /^appearance-/, /^backdrop-/, /^scroll-/, /^snap-/, /^accent-/, /^caret-/, /^sticky$/,
  /^will-change/, /^isolate$/, /^contain-/, /^text-(balance|pretty|wrap|nowrap|ellipsis|clip)$/,
  /^hyphens-/, /^align-/, /^decoration-/, /^underline-offset/, /^origin-/, /^table/, /^object-/,
  /^place-/, /^auto-rows/, /^grid-rows/, /^row-span/, /^col-start/, /^col-end/, /^inline$/, /^block$/,
  /^inline-block$/, /^shadow-(inner|none)$/, /^shadow-\w+-\d+/, /^overflow-(y|x)-(auto|scroll)$/,
  /^overflow-(auto|scroll|visible)$/, /^-?translate-y-1\/2$/, /^-?translate-x-1\/2$/, /^order-/,
  /^from-/, /^via-/, /^to-/, /^bg-gradient/, /^bg-clip/, /^fill-/, /^stroke-/, /^text-transparent$/,
  /^sr-only$/, /^not-sr-only$/, /^pointer-events-/, /^grid$/, /^grid-cols-/, /^col-span-/,
  /^divide-/, /^line-clamp-/, /^truncate$/, /^space-[xy]-/, /^ring/, /^leading-/, /^tracking-/,
  /^fixed$/, /^static$/, /^contents$/, /^flow-root$/, /^bg-(cover|center|no-repeat)$/, /^shrink$/,
  /^grow$/, /^bg-\[url/, /^content-/, /^indent-/, /^columns-/, /^aspect-auto$/, /^h-dvh$/,
  /^min-h-dvh$/, /^max-h-\[calc/, /^h-\[calc/, /^min-h-\[calc/, /^w-\[calc/, /^max-w-\[calc/,
  /^max-w-(prose|none|screen-\w+)$/, /^w-(fit|max|min)$/, /^h-(fit|max|min|screen)$/, /^min-h-screen$/,
  /^min-w-(max|fit)$/, /^line-through$/, /^no-underline$/, /^touch-/, /^overscroll-/,
];

const LEADING: Record<string, number> = { none: 1, tight: 1.25, snug: 1.375, normal: 1.5, relaxed: 1.625, loose: 2 };
const TRACKING: Record<string, number> = { tighter: -0.05, tight: -0.025, normal: 0, wide: 0.025, wider: 0.05, widest: 0.1 };

export const TEXT_KEYS = new Set([
  "color", "fontSize", "fontWeight", "fontStyle", "fontFamily", "lineHeight", "letterSpacing",
  "textAlign", "textTransform", "textDecorationLine", "textDecorationColor", "fontVariant",
]);

export interface Resolved {
  /** Everything for the element itself (view + its own text props). */
  view: ViewStyle;
  /** Text props that cascade to descendants, CSS style. */
  text: TextStyle;
  /** Unitless line-height / letter-spacing factors resolved against the final font size. */
  leading?: number;
  tracking?: number;
  /** Layout hints twrnc does not express. */
  row: boolean;
  /** A flex container: every child is its own flex item, as in CSS. */
  flex: boolean;
  grid?: { cols: number; gap: number; colGap: number; rowGap: number };
  colSpan?: number;
  spaceY?: number;
  spaceX?: number;
  divideY?: string;
  divideX?: string;
  lines?: number;
  hidden: boolean;
  scrollY: boolean;
  scrollX: boolean;
  pointerNone: boolean;
  placeholderColor?: string;
  objectFit?: "cover" | "contain" | "fill";
  absolute: boolean;
}

const tokenCache = new Map<string, boolean>();

function supported(token: string): boolean {
  let ok = tokenCache.get(token);
  if (ok !== undefined) return ok;
  const originalWarn = console.warn;
  let warned = false;
  console.warn = () => {
    warned = true;
  };
  try {
    tw.style(token);
  } catch {
    warned = true;
  } finally {
    console.warn = originalWarn;
  }
  ok = !warned;
  tokenCache.set(token, ok);
  return ok;
}

function spacing(value: string): number | undefined {
  if (value === "px") return 1;
  if (/^\[\d+(\.\d+)?px\]$/.test(value)) return parseFloat(value.slice(1));
  const n = Number(value);
  return Number.isFinite(n) ? n * 4 : undefined;
}

function colorOf(token: string): string | undefined {
  // Reuse twrnc's palette: "slate-200" -> whatever bg-slate-200 resolves to.
  if (!supported(`bg-${token}`)) return undefined;
  const style = tw.style(`bg-${token}`) as ViewStyle;
  return style.backgroundColor as string | undefined;
}

/**
 * Apply responsive and state prefixes. Returns the bare utility, or null when
 * the class does not apply on this device / in this state.
 */
function applicable(cls: string, width: number, state: { disabled?: boolean }): string | null {
  const parts = cls.split(":");
  const base = parts.pop()!;
  for (const prefix of parts) {
    if (prefix in BREAKPOINTS) {
      if (width < BREAKPOINTS[prefix]) return null;
    } else if (prefix === "disabled") {
      if (!state.disabled) return null;
    } else if (prefix === "max-sm") {
      if (width >= BREAKPOINTS.sm) return null;
    } else if (prefix === "placeholder") {
      return `placeholder:${base}`;
    } else if (DROPPED_PREFIXES.has(prefix) || prefix.startsWith("group-") || prefix.startsWith("peer-") || prefix.startsWith("aria-") || prefix.startsWith("data-") || prefix.startsWith("[") || prefix.startsWith("has-") || prefix.startsWith("supports-") || prefix.startsWith("min-") || prefix.startsWith("max-")) {
      return null;
    } else {
      return null;
    }
  }
  return base;
}

const resolvedCache = new Map<string, Resolved>();

export function resolveClasses(className: string | undefined, state: { disabled?: boolean } = {}): Resolved {
  const width = Dimensions.get("window").width;
  const key = `${className ?? ""}|${state.disabled ? 1 : 0}|${width >= 640 ? (width >= 768 ? 2 : 1) : 0}`;
  const cached = resolvedCache.get(key);
  if (cached) return cached;

  const out: Resolved = {
    view: {},
    text: {},
    row: false,
    flex: false,
    hidden: false,
    scrollY: false,
    scrollX: false,
    pointerNone: false,
    absolute: false,
  };
  const keep: string[] = [];
  let isFlex = false;
  let isCol = false;
  let isGrid = false;
  let cols = 1;
  let gap: number | undefined;
  let gapX: number | undefined;
  let gapY: number | undefined;
  let ringWidth: number | undefined;
  let ringColor: string | undefined;
  let hasBorderColor = false;
  let hasBorderWidth = false;
  let gradientFrom: string | undefined;

  for (const raw of (className ?? "").split(/\s+/)) {
    if (!raw) continue;
    const cls = applicable(raw.replace(/^!/, ""), width, state);
    if (!cls) continue;
    if (cls.startsWith("placeholder:")) {
      const c = colorOf(cls.slice("placeholder:text-".length));
      if (c) out.placeholderColor = c;
      continue;
    }
    if (cls === "flex" || cls === "inline-flex") isFlex = true;
    if (cls === "flex-col" || cls === "flex-col-reverse") isCol = true;
    if (cls === "flex-row" || cls === "flex-row-reverse") isFlex = true;
    if (cls === "grid" || cls === "inline-grid") isGrid = true;
    let m: RegExpMatchArray | null;
    if ((m = cls.match(/^grid-cols-(\d+)$/))) cols = Number(m[1]);
    if ((m = cls.match(/^col-span-(\d+|full)$/))) out.colSpan = m[1] === "full" ? 99 : Number(m[1]);
    if ((m = cls.match(/^gap-(.+)$/)) && !cls.startsWith("gap-x") && !cls.startsWith("gap-y")) gap = spacing(m[1]);
    if ((m = cls.match(/^gap-x-(.+)$/))) gapX = spacing(m[1]);
    if ((m = cls.match(/^gap-y-(.+)$/))) gapY = spacing(m[1]);
    if ((m = cls.match(/^space-y-(.+)$/))) out.spaceY = spacing(m[1]);
    if ((m = cls.match(/^space-x-(.+)$/))) out.spaceX = spacing(m[1]);
    if (cls === "divide-y") out.divideY = out.divideY ?? "#e2e8f0";
    if (cls === "divide-x") out.divideX = out.divideX ?? "#e2e8f0";
    if ((m = cls.match(/^divide-(?!x$|y$)(.+)$/))) {
      const c = colorOf(m[1]);
      if (c) {
        if (out.divideX !== undefined) out.divideX = c;
        out.divideY = c;
      }
    }
    if ((m = cls.match(/^line-clamp-(\d+)$/))) out.lines = Number(m[1]);
    if (cls === "truncate") out.lines = 1;
    if (cls === "sr-only") out.hidden = true;
    if (cls === "overflow-y-auto" || cls === "overflow-auto" || cls === "overflow-y-scroll" || cls === "overflow-scroll") out.scrollY = true;
    if (cls === "overflow-x-auto" || cls === "overflow-x-scroll") out.scrollX = true;
    if (cls === "pointer-events-none") out.pointerNone = true;
    if ((m = cls.match(/^object-(cover|contain|fill)$/))) out.objectFit = m[1] as Resolved["objectFit"];
    if (cls === "fixed" || cls === "absolute") out.absolute = true;
    if ((m = cls.match(/^leading-(none|tight|snug|normal|relaxed|loose)$/))) out.leading = LEADING[m[1]];
    if ((m = cls.match(/^leading-(\d+)$/))) (out.text as Record<string, unknown>).lineHeight = Number(m[1]) * 4;
    if ((m = cls.match(/^leading-\[(\d+)px\]$/))) (out.text as Record<string, unknown>).lineHeight = Number(m[1]);
    if ((m = cls.match(/^tracking-(tighter|tight|normal|wide|wider|widest)$/))) out.tracking = TRACKING[m[1]];
    if (cls === "ring") ringWidth = 3;
    if ((m = cls.match(/^ring-(\d+)$/))) ringWidth = Number(m[1]);
    if ((m = cls.match(/^ring-(?!\d+$|offset)(.+)$/)) && cls !== "ring-inset") ringColor = colorOf(m[1]);
    if (/^border-(?!\d|[xytrbl]-|[xytrbl]$|solid|dashed|dotted|none|collapse|separate)/.test(cls)) hasBorderColor = true;
    if (/^border(-\d+|-[xytrbl](-\d+)?)?$/.test(cls)) hasBorderWidth = true;
    if ((m = cls.match(/^from-(.+)$/))) gradientFrom = colorOf(m[1]);
    if (cls === "fixed") {
      keep.push("absolute");
      continue;
    }

    if (DROPPED_PATTERNS.some((re) => re.test(cls))) continue;
    if (supported(cls)) keep.push(cls);
  }

  const style = keep.length ? (tw.style(keep.join(" ")) as ViewStyle & TextStyle) : {};
  const view: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(style)) {
    if (TEXT_KEYS.has(k)) (out.text as Record<string, unknown>)[k] = v;
    view[k] = v;
  }
  if (ringWidth !== undefined && !hasBorderWidth) {
    view.borderWidth = ringWidth;
    if (!hasBorderColor) view.borderColor = ringColor ?? "rgba(59,130,246,0.5)";
  } else if (ringColor && !hasBorderColor && hasBorderWidth) {
    view.borderColor = ringColor;
  }
  if (gradientFrom && view.backgroundColor === undefined) view.backgroundColor = gradientFrom;

  // `mx-auto` (usually with a max-w-*): in a browser a block fills the width,
  // stops at its maximum and is centred. React Native's layout engine instead
  // shrinks a box with auto margins to its content, and with wrapping text
  // inside that measurement can come out wider than the screen — boxes then
  // run off the right edge. Say what the web meant: full width (capped by the
  // max width), centred. A box with its own width just gets centred.
  if (view.marginLeft === "auto" && view.marginRight === "auto") {
    delete view.marginLeft;
    delete view.marginRight;
    if (view.width === undefined) {
      if (isGrid) view.alignSelf = "stretch";
      else {
        view.width = "100%";
        view.alignSelf = "center";
      }
    } else view.alignSelf = "center";
  }

  out.flex = isFlex;
  if (isGrid) {
    out.grid = {
      cols,
      gap: gap ?? 0,
      colGap: gapX ?? gap ?? 0,
      rowGap: gapY ?? gap ?? 0,
    };
    delete view.gap;
    delete view.columnGap;
    delete view.rowGap;
  } else if (isFlex && !isCol) {
    out.row = true;
    view.flexDirection = view.flexDirection ?? "row";
  }
  if (out.spaceY !== undefined && view.rowGap === undefined && view.gap === undefined) view.rowGap = out.spaceY;
  if (out.spaceX !== undefined && view.columnGap === undefined && view.gap === undefined) {
    view.columnGap = out.spaceX;
    if (!isCol && view.flexDirection === undefined) {
      view.flexDirection = "row";
      out.row = true;
    }
  }
  if (view.display === "flex") delete view.display;
  if (out.hidden) view.display = "none";
  out.view = view as ViewStyle;
  resolvedCache.set(key, out);
  return out;
}

/** Turn unitless leading/tracking factors into numbers against a font size. */
export function finishText(text: TextStyle, leading?: number, tracking?: number): TextStyle {
  if (leading === undefined && tracking === undefined) return text;
  const size = (text.fontSize as number | undefined) ?? 14;
  const next: Record<string, unknown> = { ...text };
  if (leading !== undefined) next.lineHeight = Math.round(size * leading);
  if (tracking !== undefined) next.letterSpacing = size * tracking;
  return next as TextStyle;
}
