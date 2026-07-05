/** Polyfills needed by viem / walletconnect when bundled by Metro for web. */
import { Buffer } from "buffer";

if (typeof globalThis.Buffer === "undefined") {
  // @ts-ignore
  globalThis.Buffer = Buffer;
}

// Some libs expect `global` to exist (Node-style).
if (typeof (globalThis as any).global === "undefined") {
  (globalThis as any).global = globalThis;
}
