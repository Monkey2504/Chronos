/**
 * Wallet context — NATIVE implementation (iOS / Android), powered by Privy.
 *
 * Metro resolves this `.native.tsx` on device and `wallet.web.tsx` on web, so
 * `@privy-io/expo` is NEVER bundled for the web vitrine.
 *
 * Phase 1 model (account-based, same as the old Reown flow):
 *   - `connect()` → Privy Google OAuth login.
 *   - On login, Privy creates/loads an *embedded* Ethereum wallet → `account`.
 *   - `walletClient` is a viem WalletClient built over the embedded wallet's
 *     EIP-1193 provider (custom transport).
 *   - `disconnect()` → Privy logout.
 *
 * A later phase will defer wallet creation to "first time money is added".
 *
 * ⚠️ TO VALIDATE ON DEVICE (cannot be exercised here — no simulator/network):
 *   - Google OAuth round-trip returns to the app via the `scheme` redirect.
 *   - Embedded wallet is auto-created on first login and its address surfaces.
 *   - `walletClient.writeContract(...)` triggers a Privy signature prompt and
 *     broadcasts (faucet mint, deposit, withdraw, claim…).
 *   - `ensureChain` / chain switching against the embedded wallet provider.
 */
import React, { useEffect, useMemo, useState } from "react";
import {
  createWalletClient,
  custom,
  type Address,
  type PublicClient,
  type WalletClient,
} from "viem";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  PrivyProvider,
  usePrivy,
  useLoginWithOAuth,
  useEmbeddedEthereumWallet,
} from "@privy-io/expo";
import { createPublicClient, http } from "viem";
import {
  DEFAULT_NETWORK,
  SUPPORTED_NETWORKS,
  getNetwork,
  type NetworkConfig,
} from "@/src/lib/contracts";

const PRIVY_APP_ID = process.env.EXPO_PUBLIC_PRIVY_APP_ID || "cmqatyqpq02tl0ci97e8r5tqj";

const queryClient = new QueryClient();

// Read-only viem clients per network, memoised at module scope. The active one
// is selected by the embedded wallet's current chain.
const publicClients: Record<number, PublicClient> = Object.fromEntries(
  SUPPORTED_NETWORKS.map((n) => [
    n.chainId,
    createPublicClient({ transport: http(n.rpcUrl) }) as PublicClient,
  ]),
);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  if (!PRIVY_APP_ID && typeof console !== "undefined") {
    // The app must still render (landing/login screen) even mis-configured.
    console.warn(
      "[wallet] EXPO_PUBLIC_PRIVY_APP_ID manquant — la connexion Privy ne fonctionnera pas tant qu'un App ID n'est pas fourni.",
    );
  }
  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      // NOTE: Privy's default supportedChains list does not include Arbitrum
      // Sepolia (421614). We don't override it here in phase 1 — the embedded
      // wallet still signs against whatever chain viem's WalletClient targets.
      // TO VALIDATE ON DEVICE: confirm tx on Arbitrum Sepolia is accepted; if
      // Privy rejects unsupported chains, add `supportedChains={[...]}` here.
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </PrivyProvider>
  );
}

export type WalletCtx = {
  account: Address | null;
  chainId: number | null;
  network: NetworkConfig;
  unsupportedChain: boolean;
  isConnecting: boolean;
  connectError: string | null;
  publicClient: PublicClient;
  walletClient: WalletClient | null;
  connect: () => void;
  disconnect: () => void;
  ensureChain: (targetChainId?: number) => Promise<boolean>;
  identity?: { email: string | null; name: string | null; initials: string } | null;
  canConnect?: boolean;
};

export function useWallet(): WalletCtx {
  const { user, isReady, logout } = usePrivy();
  const { login, state: oauthState } = useLoginWithOAuth();
  const { wallets } = useEmbeddedEthereumWallet();

  // The first embedded Ethereum wallet is the user's account (phase 1).
  const embedded = wallets[0];
  const account = (embedded?.address as Address) ?? null;

  // We keep the model account-based: the app targets DEFAULT_NETWORK and lets
  // `ensureChain` best-effort switch. Privy embedded wallets don't expose a
  // reactive chainId on the hook, so we track the intended chain locally.
  const [chainId, setChainId] = useState<number>(DEFAULT_NETWORK.chainId);
  const network = getNetwork(chainId) || DEFAULT_NETWORK;
  const publicClient = publicClients[network.chainId] ?? publicClients[DEFAULT_NETWORK.chainId];

  const [walletClient, setWalletClient] = useState<WalletClient | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  // Build a viem WalletClient over the embedded wallet's EIP-1193 provider once
  // an account exists. `getProvider()` is async, so the client is null until it
  // resolves (callers already null-guard `walletClient`).
  useEffect(() => {
    let cancelled = false;
    if (!embedded) {
      setWalletClient(null);
      return;
    }
    (async () => {
      try {
        const provider = await embedded.getProvider();
        if (cancelled) return;
        // TO VALIDATE ON DEVICE: provider.request shape matches viem custom().
        const wc = createWalletClient({
          account: embedded.address as Address,
          transport: custom(provider),
        });
        setWalletClient(wc as WalletClient);
      } catch (e: any) {
        if (!cancelled) {
          setWalletClient(null);
          setConnectError(e?.message ?? "Provider indisponible");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [embedded]);

  const oauthStatus = oauthState.status;
  const isConnecting = !isReady || oauthStatus === "loading";

  useEffect(() => {
    if (oauthStatus === "error") {
      const err = (oauthState as { status: "error"; error: Error | null }).error;
      setConnectError(err?.message ?? "Connexion échouée");
    } else if (oauthStatus === "loading") {
      setConnectError(null);
    }
  }, [oauthStatus, oauthState]);

  return useMemo<WalletCtx>(
    () => ({
      account,
      chainId: account ? chainId : null,
      network,
      // We can't yet read the embedded wallet's *actual* chain, so phase 1
      // assumes the wallet follows the app's target network → never "unsupported".
      unsupportedChain: false,
      isConnecting,
      connectError,
      publicClient,
      walletClient,
      // Identité humaine : non câblée en natif (phase 1) — l'UI retombe alors sur
      // un libellé générique. Optionnel par contrat.
      identity: null,
      canConnect: true,
      connect: () => {
        setConnectError(null);
        // Google login. The OAuth flow returns to the app via the Expo `scheme`.
        login({ provider: "google" }).catch((e: any) => {
          const msg = e?.message ?? "";
          if (/cancel|dismiss/i.test(msg)) return; // user backed out → no noise
          setConnectError(msg || "Connexion échouée");
        });
      },
      disconnect: () => {
        logout().catch(() => {});
      },
      ensureChain: async (targetChainId?: number) => {
        const id = targetChainId ?? DEFAULT_NETWORK.chainId;
        if (!getNetwork(id)) return false;
        // Best-effort: track intent locally so reads/writes target the right
        // network. TO VALIDATE ON DEVICE: whether the embedded wallet provider
        // needs an explicit `wallet_switchEthereumChain` call here.
        setChainId(id);
        return true;
      },
    }),
    [account, chainId, network, isConnecting, connectError, publicClient, walletClient, login, logout],
  );
}
