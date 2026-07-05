import { IS_CHRONOS } from "./product";

/**
 * Design system — Cerbère & Chronos.
 *
 * Shared premium/sober base ("same tech"): near-black ink on warm off-white,
 * hairline borders over heavy shadows, generous whitespace, geometric display
 * type. Two registers diverge on top of it:
 *   - Cerbère  → minimal vault. Quiet, sealed, serious. Accent: deep indigo.
 *   - Chronos  → daily-management dashboard. Lively, pedagogical, data-rich.
 *                Accent: finance green + a chart palette.
 */
export const colors = {
  // ---- Base (shared) ----
  background: "#FAFAF9",
  surface: "#FFFFFF",
  surfaceAlt: "#F1F0EC",
  border: "rgba(20,20,26,0.08)",
  borderStrong: "rgba(20,20,26,0.16)",
  text: "#16161A",
  textSoft: "#5B5B65",
  textFaint: "#9A9AA2",

  // ---- Cerbère register (minéral: cold, sealed, solemn) ----
  cerbere: "#2B3A55",
  cerbereSoft: "#EBEEF4",
  cerbereStrong: "#1E2B43",
  cerbereInk: "#161B26", // deep slate surface for the sealed vault card
  cerbereInkSoft: "#222A3A", // raised plate / inner frame on ink
  cerbereLine: "rgba(180,196,224,0.18)", // hairline engraved on ink
  cerbereOnInk: "#C7D2E6", // muted blue-grey text on ink
  cerbereOnInkFaint: "rgba(199,210,230,0.55)",

  // ---- Chronos register (vivant: warm, rhythmic, pedagogical) ----
  chronos: "#1F8A5B",
  chronosSoft: "#E6F2EB",
  chronosStrong: "#156B45",
  chronosWarm: "#C77D43",
  chronosTint: "#F4FBF6", // airy green-tinted card surface
  chronosLine: "rgba(31,138,91,0.16)",

  // ---- Status ----
  success: "#1F8A5B",
  warning: "#C9923E",
  danger: "#C0392B",

  // ---- Overlays ----
  overlay: "rgba(16,16,20,0.55)",
  inkOverlay: "rgba(16,16,20,0.93)",

  // ---- Back-compat aliases (legacy components) ----
  brand: "#2B3A55",
  brandSoft: "#EBEEF4",
  brandStrong: "#1E2B43",
  accent: "#1F8A5B",
};

/**
 * "Dark luxe lumineux" — a self-contained warm-night world for the public
 * landing only. Anthracite/aubergine base (never cold blue-black), soft glows,
 * and two distinct heats: Cerbère = molten amber/gold (sealed treasure),
 * Chronos = warm rose-copper light in motion (flowing energy). These are
 * ADDITIVE: the rest of the app keeps the light palette above.
 */
export const luxe = {
  // Warm-night canvas — deep aubergine/anthracite, layered top→bottom.
  bgTop: "#1C1620",
  bg: "#17131C",
  bgDeep: "#100C14",
  // Velvety raised glass surfaces.
  surface: "rgba(40,32,46,0.55)",
  surfaceStrong: "rgba(48,38,54,0.72)",
  hairline: "rgba(255,236,210,0.10)",
  hairlineStrong: "rgba(255,236,210,0.20)",

  // Warm ivory text on the night.
  text: "#F6EFE6",
  textSoft: "rgba(246,239,230,0.66)",
  textFaint: "rgba(246,239,230,0.40)",

  // Cerbère — molten gold/amber treasure glowing in the dark.
  gold: "#F4C66A",
  goldStrong: "#FFB347",
  goldDeep: "#B07A2E",
  goldGlow: "rgba(244,180,90,0.30)",
  goldTint: "rgba(244,198,106,0.12)",
  goldLine: "rgba(244,198,106,0.28)",

  // Chronos — warm rose-copper light flowing.
  flux: "#FF9E7A",
  fluxStrong: "#FF7E9C",
  fluxDeep: "#C65C6E",
  fluxGlow: "rgba(255,140,120,0.28)",
  fluxTint: "rgba(255,140,120,0.12)",
  fluxLine: "rgba(255,158,122,0.26)",

  // ---- Landing v2 (additive) — two grammars, one night ----
  // Cerbère = mineral slab (stèle); Chronos = silk veil in motion.
  stone: "rgba(33,28,40,0.66)",
  silk: "rgba(44,29,38,0.44)",
  sheen: "rgba(255,243,222,0.32)",
  goldFaint: "rgba(244,198,106,0.10)",
  fluxFaint: "rgba(255,158,122,0.10)",

  // ---- Brand v3 "Le Coffre & la Marée" (additive) ----
  // Cerbère — coffer, Florentine register: warm ebony + brass + rosso thread.
  ebene: "#1A130D",
  ebeneHi: "#2A1F15",
  ebeneMid: "#1C140D",
  ebeneDeep: "#120B07",
  cream: "#F0E9DB",
  creamStrong: "#F4EEE1",
  laiton: "#C8A24A",
  laitonLight: "#E6C57C",
  laitonDeep: "#8A6A2E",
  rosso: "#B11226",
  // Chronos — tide, marine register: sève marine (teal) + light.
  seve: "#2C6F66",
  seveLight: "#3E9C8E",
  seveMid: "#4FA597",
  seveDeep: "#1C544C",
  seveInk: "#15302B",
  tide1: "#F3F0E8",
  tide2: "#E3EDE7",
  tide3: "#C6DED6",
  tide4: "#A6CEC4",
  parchemin: "#F2EEE6",
};

/**
 * "Le Cadran" — the public landing's high-fidelity dark world (additive).
 *
 * The product as a precision time-measuring instrument: near-black ink, one
 * phosphorescent green accent, IBM Plex Mono for data/labels and Instrument
 * Serif for the big numbers & titles. Amber is RESERVED for "sealed/locked"
 * states only. These tokens are self-contained — the dashboard keeps `ui`.
 */
export const cadran = {
  // Backgrounds — EXACT source hexes. Flat, sober ink; no warmth/glow rebasing.
  bg: "#0C0D10", // ink — page bg & first paint
  bgDeep: "#08090B", // deep — Garanties section / on-accent text
  card: "#131519", // card surface (the two complications)
  cardHover: "#171A1F", // card surface on hover (clickable → connect)
  app: "#0A0B0E", // app panel (right column of "L'app")
  disabled: "#0E1013", // disabled / "done" deadline row

  // Text — warm off-white descending to faint (source values).
  text: "#ECEAE3",
  textSoft: "#9A9B9F",
  textTertiary: "#8A8C92",
  // Faint labels lifted to clear WCAG AA (≈4.6:1) on the #0C0D10 ink — still
  // a muted grey, just legible (countdown labels, legal footer, units…).
  textFaint: "#83858B",
  monoMid: "#86888E",

  // Accent — signature phosphorescent green (the through-line).
  accent: "#7FE9C3",
  accentHover: "#9CF0D4",
  accentText: "#08090B",

  // Secondary accent — amber, RESERVED for locked/sealed states only.
  amber: "#D9A05B",

  // Borders — hairlines over the ink (white-alpha + accent variants).
  border: "rgba(236,234,227,0.10)",
  borderFaint: "rgba(236,234,227,0.08)",
  borderSoft: "rgba(236,234,227,0.12)",
  borderStrong: "rgba(236,234,227,0.22)",
  accentBorder: "rgba(127,233,195,0.16)",
  accentBorderMid: "rgba(127,233,195,0.35)",
  accentBorderStrong: "rgba(127,233,195,0.40)",
  accentVeil: "rgba(127,233,195,0.10)",
} as const;

/**
 * "Le Cadran" — DASHBOARD extension (additive, self-contained).
 *
 * The logged-in app continues the landing's instrument world, but the two
 * products must NOT read alike. Same DNA (ink base, phosphorescent green accent
 * as the through-line, Instrument Serif numbers, IBM Plex Mono labels, hairline
 * borders), diverging on LUMINOSITY · DENSITY · SPACE · MOTIF:
 *
 *   - Cerbère = the COFFER. Darker, denser, mineral. One sum, one engraved date,
 *     a single countdown. Deep ink surfaces; amber reserved for sealed/locked.
 *   - Chronos = the SALARY. Lighter, airier than Cerbère, cadenced. Money that
 *     comes back a little each day/week. Raised, paler surfaces; more negative
 *     space; day/week rhythm everywhere — NO single grand countdown.
 *
 * These are resolved once at build time from EXPO_PUBLIC_PRODUCT (`IS_CHRONOS`),
 * so each export ships a single palette. The landing keeps using `cadran` raw.
 */
export type DashTheme = {
  /** Page background (first paint) + the gradient stops layered over it. */
  bg: string;
  bgGrad: [string, string, string];
  /** Card / panel surfaces — Cerbère deep, Chronos raised & paler. */
  surface: string;
  surfaceRaised: string; // hero / flagship surface (one notch up from surface)
  surfaceSunken: string; // inset rows, tracks, disabled
  field: string; // text-input / option background
  /** Hairlines. */
  line: string;
  lineSoft: string;
  lineStrong: string;
  /** Accent veils for the per-product accent. */
  accentVeil: string;
  /** Modal scrim. */
  overlay: string;
};

// Cerbère — the coffer: DEEPER than the landing card. Mineral, sealed, dense.
const cerbereDash: DashTheme = {
  bg: "#0A0B0E", // a touch below the landing bg → reads heavier/sealed
  bgGrad: ["#0E0F13", "#0A0B0E", "#08090B"],
  surface: "#101216", // below cadran.card → denser than the landing
  surfaceRaised: "#15171C", // hero plate, raised over the page
  surfaceSunken: "#0C0D11", // engraved inset rows, progress tracks
  field: "#0E0F13",
  line: "rgba(236,234,227,0.10)",
  lineSoft: "rgba(236,234,227,0.07)",
  lineStrong: "rgba(236,234,227,0.20)",
  accentVeil: "rgba(127,233,195,0.09)",
  overlay: "rgba(5,6,8,0.78)",
};

// Chronos — the salary/tide: LIGHTER & airier than Cerbère. Lifted ink, more
// breathing room; the green accent flows. Still the same night, one stop up.
const chronosDash: DashTheme = {
  bg: "#13151A", // markedly lighter than Cerbère's #0A0B0E
  bgGrad: ["#181B21", "#14161C", "#101216"],
  surface: "#1A1D23", // raised, paler card → reads airy next to Cerbère
  surfaceRaised: "#1F232A", // hero / flagship, lifted further
  surfaceSunken: "#15171D",
  field: "#15171D",
  line: "rgba(236,234,227,0.12)",
  lineSoft: "rgba(236,234,227,0.08)",
  lineStrong: "rgba(236,234,227,0.22)",
  accentVeil: "rgba(127,233,195,0.10)",
  overlay: "rgba(7,9,11,0.72)",
};

export const dash: DashTheme = IS_CHRONOS ? chronosDash : cerbereDash;

/** "Le Cadran" type families — loaded in app/_layout.tsx + app/+html.tsx (web). */
export const cadranFonts = {
  serif: "InstrumentSerif_400Regular",
  serifItalic: "InstrumentSerif_400Regular_Italic",
  body: "HankenGrotesk_400Regular",
  bodyMedium: "HankenGrotesk_500Medium",
  bodySemibold: "HankenGrotesk_600SemiBold",
  bodyBold: "HankenGrotesk_700Bold",
  mono: "IBMPlexMono_400Regular",
  monoMedium: "IBMPlexMono_500Medium",
} as const;

/**
 * `ui` — the per-SITE dashboard palette. One technology, two sites: the logged-in
 * experience wears the same world as its landing. Resolved once, at build time,
 * from EXPO_PUBLIC_PRODUCT — so each export ships a single palette.
 *   - Cerbère → the coffer: warm ébène night, brass (laiton) accents, cream ink.
 *   - Chronos → the tide: light marine canvas, teal (sève) accents, deep ink.
 */
export type UITheme = {
  dark: boolean;
  bg: string;
  bgGrad: [string, string, string];
  surface: string;
  surfaceAlt: string;
  surfaceLine: string;
  text: string;
  textSoft: string;
  textFaint: string;
  accent: string;
  accentSoft: string;
  accentText: string; // ink that sits ON the accent (button labels)
  accentStrong: string; // brighter accent for emphasis text on dark
  success: string; // progress / "on track" / growth
  successSoft: string;
  danger: string;
  dangerTint: string;
  overlay: string; // modal backdrop scrim
  sheet: string; // raised modal sheet surface
  field: string; // text-input / option background
};

// Cerbère — clair, chaleureux & motivant : crème lumineuse, or vivant (trésor),
// vert de croissance pour la progression. Lumineux, pas caveau.
const cerbereUI: UITheme = {
  dark: false,
  bg: "#FBF8F2",
  bgGrad: ["#FFFFFF", "#FBF5EA", "#F6EEDF"],
  surface: "#FFFFFF",
  surfaceAlt: "#F4EEE1",
  surfaceLine: "rgba(43,32,16,0.10)",
  text: "#241F17",
  textSoft: "rgba(36,31,23,0.62)",
  textFaint: "rgba(36,31,23,0.42)",
  accent: "#E8920F",
  accentSoft: "rgba(232,146,15,0.13)",
  accentText: "#2A1D06",
  accentStrong: "#A8650B",
  success: "#179E68",
  successSoft: "rgba(23,158,104,0.14)",
  danger: "#D7483B",
  dangerTint: "#FCEAE7",
  overlay: "rgba(35,25,10,0.45)",
  sheet: "#FFFFFF",
  field: "#F6F1E7",
};

const chronosUI: UITheme = {
  dark: false,
  bg: luxe.tide1,
  bgGrad: ["#F6F3EC", luxe.tide2, luxe.tide3],
  surface: "#FFFFFF",
  surfaceAlt: "#E8F0EC",
  surfaceLine: "rgba(28,84,76,0.14)",
  text: luxe.seveInk,
  textSoft: "rgba(21,48,43,0.66)",
  textFaint: "rgba(21,48,43,0.45)",
  accent: luxe.seve,
  accentSoft: "rgba(44,111,102,0.12)",
  accentText: "#FFFFFF",
  accentStrong: luxe.seveDeep,
  success: "#1F8A5B",
  successSoft: "rgba(31,138,91,0.14)",
  danger: "#C0392B",
  dangerTint: "#FBEAE8",
  overlay: "rgba(13,26,23,0.50)",
  sheet: "#FFFFFF",
  field: "#F1F5F3",
};

export const ui: UITheme = IS_CHRONOS ? chronosUI : cerbereUI;

export const radii = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 };
export const spacing = { xs: 6, sm: 10, md: 16, lg: 24, xl: 32, xxl: 48 };

/** Icon sizing scale — keep glyphs on rhythm (no arbitrary 19/23/27 values). */
export const iconSize = { sm: 16, md: 20, lg: 24, xl: 28 } as const;

/**
 * Tabular (monospaced) figures — apply to every amount, %, countdown and date so
 * numbers don't reflow as digits change. RN honours `fontVariant` on iOS/Android
 * and `font-variant-numeric` on web.
 */
export const tnum = { fontVariant: ["tabular-nums" as const] };

