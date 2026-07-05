/** Small helpers — keep them dumb. */
import { formatUnits, parseUnits } from "viem";

export const USDC_DECIMALS = 6;

// fr-FR uses a NARROW NO-BREAK SPACE (U+202F) as the thousands separator, which
// has near-zero advance width in Space Grotesk and makes large amounts visually
// collide (e.g. "1 160" → "1160"). Normalise it to a regular space so big display
// figures keep a readable gap.
function normalizeDigitGroups(s: string): string {
  return s.replace(/[\u202f\u00a0\u2009]/g, " ");
}

export function formatAmount(value: bigint | undefined, opts: { compact?: boolean } = {}): string {
  if (!value) return "0";
  const n = Number(formatUnits(value, USDC_DECIMALS));
  if (opts.compact && n >= 1000) {
    return normalizeDigitGroups(n.toLocaleString("fr-FR", { maximumFractionDigits: 1 }));
  }
  return normalizeDigitGroups(n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }));
}

export function parseAmount(input: string): bigint {
  const cleaned = input.replace(",", ".").replace(/[^0-9.]/g, "");
  if (!cleaned || cleaned === ".") return 0n;
  return parseUnits(cleaned, USDC_DECIMALS);
}

/**
 * Live-format an amount being typed into a € field: group the integer part with
 * fr-FR thousands separators ("1000" → "1 000") WITHOUT breaking decimal entry.
 *
 * - Keeps a single decimal separator (comma or dot) the user typed, even with no
 *   digits after it yet ("12," stays "12,") so the caret never jumps.
 * - Caps the decimals at 2 (we deposit cents).
 * - The returned string stays fully parseable by `parseAmount` (which strips any
 *   non-digit/dot), so it is safe to store straight into the input's `value`.
 */
export function formatAmountInput(raw: string): string {
  // Strip everything but digits and the first decimal mark; remember the mark.
  let sawSep = false;
  let intPart = "";
  let decPart = "";
  for (const ch of raw) {
    if (ch >= "0" && ch <= "9") {
      if (sawSep) decPart += ch;
      else intPart += ch;
    } else if ((ch === "," || ch === ".") && !sawSep) {
      sawSep = true;
    }
  }
  if (intPart === "" && !sawSep) return "";
  // Trim leading zeros on the integer part but keep a lone "0".
  intPart = intPart.replace(/^0+(?=\d)/, "");
  const grouped = intPart === "" ? "0" : normalizeDigitGroups(Number(intPart).toLocaleString("fr-FR"));
  if (!sawSep) return grouped;
  return `${grouped},${decPart.slice(0, 2)}`;
}

export function shortAddress(addr?: string | null): string {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

/** Seconds → "12 j 4 h 32 min 8 s" with progressive truncation. */
export function formatCountdown(seconds: number): string {
  if (seconds <= 0) return "Disponible";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (d > 0) return `${d} j ${h.toString().padStart(2, "0")} h ${m.toString().padStart(2, "0")} min`;
  if (h > 0) return `${h} h ${m.toString().padStart(2, "0")} min ${s.toString().padStart(2, "0")} s`;
  if (m > 0) return `${m} min ${s.toString().padStart(2, "0")} s`;
  return `${s} s`;
}

export function formatLongDate(timestamp: number): string {
  const d = new Date(timestamp * 1000);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * Convertit une date civile « YYYY-MM-DD » (telle que rend `<input type="date">`)
 * en timestamp UNIX (secondes) à la **fin de la journée locale** (23:59:59).
 *
 * Convention « fin de journée » : si l'utilisateur choisit le 31/12, le coffre
 * reste scellé jusqu'au tout dernier instant de ce jour-là — jamais d'ouverture
 * « surprise » à minuit pile. On construit la date en heure LOCALE (constructeur
 * Date à composants) pour respecter le fuseau de l'utilisateur.
 *
 * Renvoie `null` si la chaîne est vide ou mal formée.
 */
export function dateInputToUnlock(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]); // 1-12
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Heure locale, dernier instant du jour.
  const d = new Date(year, month - 1, day, 23, 59, 59, 0);
  if (Number.isNaN(d.getTime())) return null;
  return Math.floor(d.getTime() / 1000);
}

/** Timestamp UNIX (s) → « YYYY-MM-DD » en heure LOCALE, pour pré-remplir un `<input type="date">`. */
export function unlockToDateInput(timestamp: number): string {
  const d = new Date(timestamp * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export type LockOption = {
  label: string;
  days: number;
  hint: string;
};

export const LOCK_OPTIONS: LockOption[] = [
  { label: "1 semaine", days: 7, hint: "Court terme" },
  { label: "1 mois", days: 30, hint: "Pour résister à une envie" },
  { label: "3 mois", days: 90, hint: "Un projet qui mûrit" },
  { label: "6 mois", days: 180, hint: "Une vraie attente" },
  { label: "1 an", days: 365, hint: "Le cadeau anniversaire" },
];

/** Used for unlock animation timing. */
export const SPRING = { damping: 14, mass: 0.9, stiffness: 180 } as const;

// ---------------------------------------------------------------- Chronos

export const DAY_SECONDS = 86400;
export const WEEK_SECONDS = 7 * 86400;

export type Cadence = {
  key: "daily" | "weekly";
  label: string;
  unit: string; // singular noun for one tranche
  periodSeconds: number;
};

export const CADENCES: Cadence[] = [
  { key: "daily", label: "Chaque jour", unit: "jour", periodSeconds: DAY_SECONDS },
  { key: "weekly", label: "Chaque semaine", unit: "semaine", periodSeconds: WEEK_SECONDS },
];

/** Human label for a stream schedule, e.g. "100 € / jour pendant 7 jours". */
export function formatSchedule(
  perPeriod: bigint,
  periodSeconds: number,
  totalPeriods: number,
): string {
  const cadence = CADENCES.find((c) => c.periodSeconds === periodSeconds);
  const unit = cadence?.unit ?? "période";
  const plural = totalPeriods > 1 ? "s" : "";
  return `${formatAmount(perPeriod)} € / ${unit} pendant ${totalPeriods} ${unit}${plural}`;
}
