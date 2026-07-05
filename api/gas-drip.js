/**
 * Serverless gas drip — "auto-recharge" sponsored gas (Option A).
 *
 * A brand-new Privy embedded wallet holds ZERO ETH, so it cannot pay the few
 * cents of Base gas needed to sign its first transaction. This endpoint sends a
 * tiny, fixed amount of ETH from the project's funder wallet to such a wallet,
 * and ONLY when the recipient is nearly empty. That single drip covers several
 * Base transactions; once the user has spent it, a later call tops it up again.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * SECURITY MODEL (read before changing anything):
 *  - FUNDER_PRIVATE_KEY is a SERVER-ONLY secret. It is read from the Vercel
 *    environment, never hardcoded, never returned to the client, never logged.
 *  - INERT WITHOUT THE KEY: if FUNDER_PRIVATE_KEY is unset, this responds
 *    { ok:false, skipped:"not configured" } with HTTP 200. The site keeps
 *    working; the frontend treats this as a no-op.
 *  - NEVER 500 WITH DETAILS: all failures are caught and reduced to a generic
 *    message so a key/chain error can never leak through the response body.
 *
 * ANTI-DRAIN GUARDS (the funder wallet holds only ~5 EUR of ETH):
 *  - Fixed, tiny drip amount (GAS_DRIP_WEI). No caller-supplied amount.
 *  - Drip ONLY if the recipient balance is below GAS_MIN_BALANCE_WEI, so a
 *    funded/active wallet is skipped — in practice ~1 drip per fresh address
 *    until it has spent the ETH.
 *  - Strict input validation: POST only, JSON body, viem isAddress checksum.
 *
 * ⚠️ NOT YET PUBLIC-GRADE: this is enough for the closed test phase, but BEFORE
 * opening to the public add (a) a real rate-limit / per-address cooldown and
 * (b) stronger auth (e.g. a signed Privy token verified server-side) so the
 * endpoint cannot be hammered to slowly bleed the funder wallet. See README.
 */

const { createPublicClient, createWalletClient, http, isAddress, getAddress } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { base } = require("viem/chains");

// Base mainnet RPC. Overridable via env (e.g. a paid/managed RPC) without code
// changes. Defaults to the public Base endpoint.
const RPC_URL = process.env.GAS_DRIP_RPC_URL || "https://mainnet.base.org";

// Fixed drip amount. Default 0.0000020 ETH (2e12 wei). On Base, a typical
// contract tx costs well under 0.0000003 ETH, so this comfortably covers ~5–10
// transactions while keeping the per-call spend to a fraction of a cent — even
// abused, draining ~5 EUR would take thousands of distinct empty addresses.
const GAS_DRIP_WEI = BigInt(process.env.GAS_DRIP_WEI || "2000000000000"); // 2e12

// Drip only if the recipient is below this. Default 0.0000010 ETH (1e12 wei) —
// roughly the cost of ~2 Base txs. Above it, the wallet can already act and we
// skip, which is what makes the drip self-limiting (~once per fresh address).
const GAS_MIN_BALANCE_WEI = BigInt(process.env.GAS_MIN_BALANCE_WEI || "1000000000000"); // 1e12

/** Best-effort JSON body parse — Vercel populates req.body for JSON, but guard
 *  the raw-stream case too so a non-JSON body never throws past the try/catch. */
function readJsonBody(req) {
  if (req.body == null) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return null; // signal malformed
    }
  }
  return req.body; // already-parsed object
}

module.exports = async function handler(req, res) {
  // Only POST is accepted.
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "method not allowed" });
    return;
  }

  try {
    const body = readJsonBody(req);
    if (body === null || typeof body !== "object") {
      res.status(400).json({ ok: false, error: "bad request" });
      return;
    }

    const rawAddress = body.address;
    if (typeof rawAddress !== "string" || !isAddress(rawAddress)) {
      res.status(400).json({ ok: false, error: "invalid address" });
      return;
    }
    // Normalise to checksum form (isAddress already validated the checksum if
    // mixed-case; getAddress yields the canonical EIP-55 form).
    const to = getAddress(rawAddress);

    // INERT WITHOUT THE KEY — never an error, just a clean skip.
    const pk = process.env.FUNDER_PRIVATE_KEY;
    if (!pk || typeof pk !== "string" || pk.trim() === "") {
      res.status(200).json({ ok: false, skipped: "not configured" });
      return;
    }
    // Accept the key with or without the 0x prefix; normalise for viem.
    const normalisedPk = pk.startsWith("0x") ? pk : `0x${pk}`;

    const publicClient = createPublicClient({ chain: base, transport: http(RPC_URL) });

    // Self-limiting: skip if the recipient already has enough gas.
    const recipientBalance = await publicClient.getBalance({ address: to });
    if (recipientBalance >= GAS_MIN_BALANCE_WEI) {
      res.status(200).json({ ok: true, skipped: "sufficient balance" });
      return;
    }

    const account = privateKeyToAccount(normalisedPk);
    const walletClient = createWalletClient({ account, chain: base, transport: http(RPC_URL) });

    const txHash = await walletClient.sendTransaction({ to, value: GAS_DRIP_WEI });

    res.status(200).json({ ok: true, txHash });
  } catch (err) {
    // Generic, detail-free failure. Log a short server-side marker WITHOUT the
    // error object (which could echo the key in some edge cases) or the address.
    console.error("[gas-drip] request failed");
    res.status(200).json({ ok: false, skipped: "error" });
  }
};
