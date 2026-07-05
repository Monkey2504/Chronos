/**
 * Cible chiffrée OPTIONNELLE d'un objectif (« 340 € / 1000 € »).
 *
 * Choix d'implémentation : la cible est un confort d'affichage, PAS une vérité
 * on-chain (les contrats ne connaissent que des dépôts horodatés). On la stocke
 * donc en localStorage, indexée par la clé d'objectif `${label}|${unlock}` —
 * exactement la clé qui regroupe les dépôts. Web-only et best-effort : si le
 * stockage est indisponible, on retombe proprement sur « pas de cible » et l'UI
 * affiche simplement le total cumulé + la date (le « ça grossit » suffit).
 *
 * La cible est stockée en CENTIMES (entier) pour rester exacte et homogène avec
 * l'unité monétaire 2-décimales, sans flottants.
 */

const PREFIX = "cerbere.objectif.target.v1:";

function store(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Lit la cible (en centimes) pour une clé d'objectif, ou `null` si non définie. */
export function getObjectifTargetCents(key: string): number | null {
  const s = store();
  if (!s) return null;
  try {
    const raw = s.getItem(PREFIX + key);
    if (raw == null) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  } catch {
    return null;
  }
}

/** Écrit (ou efface si `cents` est nul/0) la cible d'un objectif. */
export function setObjectifTargetCents(key: string, cents: number | null): void {
  const s = store();
  if (!s) return;
  try {
    if (!cents || cents <= 0) s.removeItem(PREFIX + key);
    else s.setItem(PREFIX + key, String(Math.round(cents)));
  } catch {
    /* best-effort */
  }
}
