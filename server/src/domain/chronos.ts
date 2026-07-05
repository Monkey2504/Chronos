/**
 * Règles du flux Chronos (décisions #8, #9, #10, #13).
 *
 *  #8  Cadence choisie par l'utilisateur : jour / semaine / mois + durée.
 *  #9  Aucune sortie anticipée : seule la part échue est atteignable.
 *  #10 À chaque échéance : virement automatique (on suit `paidPeriods`).
 *  #13 Montant minimum 10 €.
 *
 * Temps en SECONDES epoch ; montants en CENTIMES entiers.
 */

export const MIN_STREAM_CENTS = 1000; // 10 €

export type Cadence = "day" | "week" | "month";

export const PERIOD_SECONDS: Record<Cadence, number> = {
  day: 86_400,
  week: 604_800,
  month: 2_629_800, // mois moyen (365.25 / 12 jours)
};

export interface Stream {
  totalCents: number;
  startAt: number;
  cadence: Cadence;
  totalPeriods: number;
  /** Nombre de tranches déjà virées automatiquement (#10). */
  paidPeriods: number;
}

export function validateStream(totalCents: number, totalPeriods: number): void {
  if (!Number.isInteger(totalCents)) throw new Error("montant en centimes entiers");
  if (totalCents < MIN_STREAM_CENTS) throw new Error(`minimum ${MIN_STREAM_CENTS} centimes (10 €)`);
  if (!Number.isInteger(totalPeriods) || totalPeriods < 2) throw new Error("au moins 2 versements");
}

/** Montant d'une tranche (le reste éventuel est ajouté à la dernière). */
export function perPeriodCents(s: Stream): number {
  return Math.floor(s.totalCents / s.totalPeriods);
}

/** Nombre de tranches arrivées à échéance (borné par le total). */
export function vestedPeriods(s: Stream, now: number): number {
  if (now <= s.startAt) return 0;
  const elapsed = Math.floor((now - s.startAt) / PERIOD_SECONDS[s.cadence]);
  return Math.min(Math.max(elapsed, 0), s.totalPeriods);
}

/** Part totale débloquée à l'instant `now` (dernière tranche = solde restant). */
export function vestedCents(s: Stream, now: number): number {
  const v = vestedPeriods(s, now);
  if (v >= s.totalPeriods) return s.totalCents; // la dernière solde tout
  return v * perPeriodCents(s);
}

/** #9 — montant encore verrouillé, hors d'atteinte. */
export function lockedCents(s: Stream, now: number): number {
  return s.totalCents - vestedCents(s, now);
}

/** #10 — tranches échues mais pas encore virées (à envoyer automatiquement). */
export function duePeriods(s: Stream, now: number): number {
  return Math.max(0, vestedPeriods(s, now) - s.paidPeriods);
}

export function dueCents(s: Stream, now: number): number {
  const due = duePeriods(s, now);
  if (due <= 0) return 0;
  const lastPeriodPaid = s.paidPeriods + due;
  if (lastPeriodPaid >= s.totalPeriods) {
    // englobe le solde final
    return s.totalCents - s.paidPeriods * perPeriodCents(s);
  }
  return due * perPeriodCents(s);
}

/** Date du prochain versement, ou null si tout est débloqué. */
export function nextReleaseAt(s: Stream, now: number): number | null {
  const v = vestedPeriods(s, now);
  if (v >= s.totalPeriods) return null;
  return s.startAt + (v + 1) * PERIOD_SECONDS[s.cadence];
}
