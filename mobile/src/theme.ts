/**
 * The "Fur" theme (22 Dec 2026 restyle, matching the team website): a warm
 * cream base, ginger / caramel / cocoa accents, espresso for contrast,
 * translucent surfaces and the Outfit typeface.
 *
 * The screens keep their Tailwind class names. Instead of rewriting them, the
 * colour families they use are re-pointed here (see tw.ts): `primary` is now
 * ginger, `slate` / `gray` are warm neutrals, and the decorative teal / sky /
 * violet / indigo become caramel and cocoa. Rose, amber and emerald are left
 * alone on purpose: they carry meaning (triage urgency, errors, success) and
 * must stay red / amber / green.
 */

export const FUR = {
  cream: "#FBF6EF",
  milk: "#FFFDF9",
  sand: "#EFE2D1",
  caramel: "#C8894E",
  ginger: "#D9702A",
  gingerInk: "#B4531A",
  gingerSoft: "#FBE7D4",
  cocoa: "#6B4226",
  cocoaSoft: "#F1E6DA",
  espresso: "#1E1712",
  ink: "#241A14",
  muted: "#76655A",
  line: "rgba(107,66,38,0.13)",
  inputBorder: "rgba(107,66,38,0.22)",
  /** Cards and sheets. The website blurs behind them; on a phone a nearly opaque fill reads the same. */
  surface: "rgba(255,252,247,0.92)",
  /** Header / tab bar. */
  bar: "rgba(251,246,239,0.94)",
  /** Cards inside cards. */
  tile: "rgba(255,253,249,0.7)",
  footerText: "#EADCCB",
  cardShadow: "0px 10px 28px rgba(74,44,24,0.14)",
  softShadow: "0px 4px 14px rgba(74,44,24,0.10)",
} as const;

/** `primary-*`: ginger. 600 is the brand ginger, 700 the small-text "ginger ink". */
export const GINGER = {
  50: "#FDF4EA",
  100: "#FBE7D4",
  200: "#F6D0AE",
  300: "#F0A060",
  400: "#E8873B",
  500: "#E07B2E",
  600: "#D9702A",
  700: "#B4531A",
  800: "#8F4115",
  900: "#6B3414",
  950: "#3D1F0C",
};

/** `slate-*` and `gray-*`: warm neutrals running from cream to espresso. */
export const WARM = {
  50: "#FBF6EF",
  100: "#F4EBDF",
  200: "#EADCCB",
  300: "#D9C7B3",
  400: "#A8968A",
  500: "#76655A",
  600: "#5E4F45",
  700: "#4A3C33",
  800: "#33281F",
  900: "#241A14",
  950: "#1E1712",
};

/** Stands in for teal: caramel. */
export const CARAMEL = {
  50: "#FBF3EA",
  100: "#F5E4D0",
  200: "#ECCDAA",
  300: "#DFB07F",
  400: "#D49C64",
  500: "#C8894E",
  600: "#A86E38",
  700: "#87562B",
  800: "#6B4423",
  900: "#53351C",
  950: "#2E1D0F",
};

/** Stands in for sky / violet: cocoa. */
export const COCOA = {
  50: "#F8F1EA",
  100: "#F1E6DA",
  200: "#E2CDB8",
  300: "#C9A88A",
  400: "#A67F5E",
  500: "#875F40",
  600: "#6B4226",
  700: "#5A371F",
  800: "#472B18",
  900: "#362113",
  950: "#1F130B",
};

/** Outfit, one file per weight (Android ignores fontWeight for custom fonts). */
export const FONT_BY_WEIGHT: Record<string, string> = {
  "100": "Outfit_300Light",
  "200": "Outfit_300Light",
  "300": "Outfit_300Light",
  "400": "Outfit_400Regular",
  normal: "Outfit_400Regular",
  "500": "Outfit_500Medium",
  "600": "Outfit_600SemiBold",
  "700": "Outfit_700Bold",
  bold: "Outfit_700Bold",
  "800": "Outfit_700Bold",
  "900": "Outfit_700Bold",
};
