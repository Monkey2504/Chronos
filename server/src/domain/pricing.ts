/**
 * Modèle économique (décision #14) : cost-plus ×3.
 *
 * Chaque opération a un coût réel (frais Swan, acquisition carte, KYC…). On
 * facture ce coût multiplié par un facteur central (3 par défaut). Le facteur
 * est paramétrable pour ajuster la marge sans toucher au reste du code.
 *
 * Tous les montants sont en CENTIMES entiers (jamais de flottant sur l'argent).
 */

export const DEFAULT_MARKUP = 3;

export interface FeeBreakdown {
  /** Coût réel supporté par nous (centimes). */
  costCents: number;
  /** Facteur appliqué. */
  multiplier: number;
  /** Montant facturé au client (centimes) = coût × facteur. */
  feeCents: number;
  /** Notre marge (centimes) = facturé − coût. */
  marginCents: number;
}

/**
 * Calcule les frais facturés pour une opération à partir de son coût réel.
 * Transparence DSP2 : ce détail est destiné à être affiché AVANT confirmation.
 */
export function priceOperation(costCents: number, multiplier: number = DEFAULT_MARKUP): FeeBreakdown {
  if (!Number.isFinite(costCents) || costCents < 0) {
    throw new Error("costCents doit être un entier positif");
  }
  if (!Number.isFinite(multiplier) || multiplier < 1) {
    throw new Error("multiplier doit être >= 1");
  }
  const feeCents = Math.round(costCents * multiplier);
  return { costCents, multiplier, feeCents, marginCents: feeCents - costCents };
}
