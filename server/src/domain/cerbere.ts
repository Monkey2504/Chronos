/**
 * Règles du coffre Cerbère (décisions #5, #6, #7, #12, #13).
 *
 *  #5  Aucune sortie avant la date (blocage strict, anti-dépense).
 *  #6  Durée libre, sans plafond.
 *  #7  Coffre scellé : ajout autorisé, retrait/annulation interdits.
 *  #12 À la date d'ouverture : virement automatique (l'app marque `unlocked`).
 *  #13 Montant minimum 10 €, pas de maximum.
 *
 * Temps en SECONDES epoch ; montants en CENTIMES entiers.
 */

export const MIN_DEPOSIT_CENTS = 1000; // 10 €

export type CoffreStatus = "sealed" | "unlocked" | "withdrawn";

export interface Coffre {
  amountCents: number;
  /** Date de scellement (epoch s). */
  createdAt: number;
  /** Date d'ouverture choisie (epoch s). */
  unlockAt: number;
  status: CoffreStatus;
}

/** #13 — montant valide à l'ajout (min 10 €, pas de plafond). */
export function validateDepositAmount(cents: number): void {
  if (!Number.isInteger(cents)) throw new Error("le montant doit être en centimes entiers");
  if (cents < MIN_DEPOSIT_CENTS) throw new Error(`minimum ${MIN_DEPOSIT_CENTS} centimes (10 €)`);
}

/** #6 — la date doit être future ; aucune borne supérieure. */
export function validateUnlockDate(createdAt: number, unlockAt: number): void {
  if (!Number.isInteger(unlockAt)) throw new Error("date invalide");
  if (unlockAt <= createdAt) throw new Error("la date d'ouverture doit être dans le futur");
}

/** La date d'ouverture est-elle atteinte ? */
export function isUnlocked(c: Coffre, now: number): boolean {
  return now >= c.unlockAt;
}

/** #7 — on peut renforcer le coffre tant qu'il est scellé (et pas encore ouvert). */
export function canDeposit(c: Coffre, now: number): boolean {
  return c.status === "sealed" && !isUnlocked(c, now);
}

/** #5 — retrait possible UNIQUEMENT à partir de la date d'ouverture. */
export function canWithdraw(c: Coffre, now: number): boolean {
  return c.status !== "withdrawn" && isUnlocked(c, now);
}

/** #7 — l'annulation n'existe pas : un coffre scellé ne se casse jamais. */
export function canCancel(): boolean {
  return false;
}
