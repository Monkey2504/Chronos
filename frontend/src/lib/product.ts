// One technology, two sites.
//
// Cerbère & Chronos share the same smart contracts, the same Google/email login,
// the same € plumbing — but ship as two SEPARATE sites, each with one promise.
// A single build-time flag decides which face this bundle wears:
//
//   EXPO_PUBLIC_PRODUCT=cerbere   → the coffer (lock a sum until a date)
//   EXPO_PUBLIC_PRODUCT=chronos   → the tide  (drip a sum over time)
//
// Set it per Vercel project (one deploy + one domain each). Metro inlines the
// STATIC `process.env.EXPO_PUBLIC_PRODUCT` access at build time, so each export
// is hard-wired to a single product — no runtime branching shipped to users.

export type Product = "chronos";

export const PRODUCT: Product = "chronos";

export const IS_CERBERE = false;
export const IS_CHRONOS = true;

export const PRODUCT_NAME = "Chronos";
export const OTHER_PRODUCT: Product = "chronos";
export const OTHER_PRODUCT_NAME = "Chronos";

/**
 * Switch product helper, now a no-op since only Chronos is supported.
 */
export function switchProduct(to: Product = "chronos"): void {
  // No-op
}

export const PRODUCT_TAGLINE = "Un peu, chaque jour. Plus jamais la fin du mois.";

export const FAMILY_NAME = "Chronos";
