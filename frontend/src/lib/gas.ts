/**
 * Sponsored-gas client helper ("auto-recharge" / gas drip — Option A).
 *
 * A fresh Privy embedded wallet has no ETH, so it cannot pay Base gas. After
 * login we ping the serverless endpoint `/api/gas-drip`, which (server-side,
 * with a funder key the client never sees) sends a tiny amount of ETH to the
 * wallet IF it is nearly empty.
 *
 * DESIGN: this is a fire-and-forget, FAIL-SILENT helper. It must NEVER throw,
 * never block the UI, and never surface an error to the user. If the endpoint
 * is absent (e.g. local export, or before the key is configured), responds with
 * a skip, or errors, we simply do nothing — the app continues exactly as before
 * (the user can still self-fund, and on testnet the faucet path is unaffected).
 */

/** One-shot guard so we don't spam the endpoint within a single session. */
const requested = new Set<string>();

export type GasDripResult =
  | { ok: true; txHash?: string; skipped?: string }
  | { ok: false; skipped?: string; error?: string }
  | { ok: false; skipped: "no-op" };

/**
 * Ask the backend to top up `address` with a little gas. Resolves to a result
 * object but NEVER rejects. Safe to call eagerly; de-duped per address/session.
 *
 * @param address the embedded wallet address (0x…)
 */
export async function requestGasDrip(address: string | null | undefined): Promise<GasDripResult> {
  // Only run on web with a real fetch + a real address. No-op everywhere else.
  if (!address || typeof fetch !== "function") {
    return { ok: false, skipped: "no-op" };
  }
  const key = address.toLowerCase();
  if (requested.has(key)) {
    return { ok: false, skipped: "no-op" };
  }
  requested.add(key);

  try {
    const res = await fetch("/api/gas-drip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address }),
    });
    if (!res.ok) {
      // 404 (endpoint absent on a static-only deploy) / 4xx / 5xx → silent skip.
      return { ok: false, skipped: "no-op" };
    }
    const data = (await res.json()) as GasDripResult;
    return data;
  } catch {
    // Network error, malformed JSON, endpoint missing — all silently ignored.
    return { ok: false, skipped: "no-op" };
  }
}
