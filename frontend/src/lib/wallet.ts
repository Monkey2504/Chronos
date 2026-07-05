/**
 * Platform-resolution barrel for the wallet context.
 *
 * Metro picks `wallet.native.tsx` on iOS/Android and `wallet.web.tsx` on web
 * (platform-specific extensions win over this bare `.ts` file). TypeScript,
 * however, does NOT understand `.native`/`.web` resolution for a bare import,
 * so this barrel exists purely to give `tsc` (and editor tooling) a module to
 * resolve `@/src/lib/wallet` against.
 *
 * It re-exports the WEB implementation: it shares the exact same public shape as
 * the native one (`WalletProvider`, `useWallet`, `WalletCtx`), and crucially it
 * does NOT import `@privy-io/expo`, so this file is safe in every bundle. The
 * actual runtime code used on device is `wallet.native.tsx`.
 */
export { WalletProvider, useWallet, type WalletCtx } from "./wallet.web";
