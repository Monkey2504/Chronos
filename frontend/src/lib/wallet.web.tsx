/**
 * Wallet context — WEB.
 *
 * Consumer onboarding on the website: **« Continuer avec Google »** via Privy's
 * web SDK (`@privy-io/react-auth`). On login, Privy creates/loads an *embedded*
 * Ethereum wallet — no MetaMask, no seed phrase. Same `useWallet()` shape as the
 * native build (`wallet.native.tsx`, which uses `@privy-io/expo`).
 *
 * SAFETY: if `EXPO_PUBLIC_PRIVY_APP_ID` is absent (e.g. first deploy before the
 * env var is set), we mount a harmless fallback so the landing/demo still work —
 * the site never crashes for want of an App ID. The moment the App ID is set in
 * the host (Vercel) env, the real Google login activates on the next build.
 */
import React, { useEffect, useMemo, useState } from "react";
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  type Address,
  type PublicClient,
  type WalletClient,
} from "viem";
import { base, sepolia } from "viem/chains";
import { PrivyProvider, usePrivy, useWallets, useFundWallet } from "@privy-io/react-auth";
import {
  DEFAULT_NETWORK,
  SUPPORTED_NETWORKS,
  getNetwork,
  type NetworkConfig,
} from "@/src/lib/contracts";
import { requestGasDrip } from "@/src/lib/gas";

// Privy App ID — identifiant PUBLIC (exposé côté client par conception, comme une
// clé publishable). Surchargé par EXPO_PUBLIC_PRIVY_APP_ID si défini.
const PRIVY_APP_ID = process.env.EXPO_PUBLIC_PRIVY_APP_ID || "cmqatyqpq02tl0ci97e8r5tqj";
const HAS_PRIVY = !!PRIVY_APP_ID;

// Onramp carte (€ → USDC) via le flux de financement intégré à Privy.
// Reste INERTE tant que le proprio n'a pas (1) activé un provider d'onramp dans
// le dashboard Privy ET (2) mis EXPO_PUBLIC_ONRAMP_ENABLED="1" côté Vercel.
// Tant que c'est off, l'app affiche l'encart « carte bientôt » d'aujourd'hui —
// aucun changement visible, aucun risque.
const ONRAMP_ENABLED = process.env.EXPO_PUBLIC_ONRAMP_ENABLED === "1";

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
  /** Identité humaine (Privy) — email/prénom de connexion. Optionnel : null si
   *  inconnu (fallback, native non câblé). N'expose JAMAIS l'adresse 0x ici. */
  identity?: { email: string | null; name: string | null; initials: string } | null;
  /** Indique si la connexion (Privy) est réellement disponible. Quand false, le
   *  bouton de connexion doit être atténué plutôt que cliquable dans le vide. */
  canConnect?: boolean;
  /** Onramp carte disponible ? (provider Privy activé + flag + compte présent).
   *  Quand false, l'UI garde l'encart « carte bientôt » au lieu d'un bouton mort. */
  canFund?: boolean;
  /** Ouvre le financement par carte (€ → USDC sur Base) dans le wallet invisible.
   *  `amountEur` pré-remplit le montant ; sinon l'utilisateur choisit. No-op si
   *  l'onramp n'est pas activé. */
  fund?: (amountEur?: number) => Promise<void>;
};

/** Dérive un libellé humain (prénom, email, ou initiales) à partir d'un email. */
function deriveIdentity(email: string | null, name: string | null) {
  const base = name || email || "";
  const local = base.includes("@") ? base.split("@")[0] : base;
  const cleaned = local.replace(/[._-]+/g, " ").trim();
  const initials =
    cleaned
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "•";
  return { email, name, initials };
}

// Read-only viem clients per supported network, memoised at module scope.
const publicClients: Record<number, PublicClient> = Object.fromEntries(
  SUPPORTED_NETWORKS.map((n) => [
    n.chainId,
    createPublicClient({ transport: http(n.rpcUrl) }) as PublicClient,
  ]),
);

// ---------------------------------------------------------------------------
// Real implementation — Privy present
// ---------------------------------------------------------------------------
function PrivyWalletProvider({ children }: { children: React.ReactNode }) {
  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        loginMethods: ["google", "email"],
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
        defaultChain: sepolia,
        supportedChains: [base, sepolia],
        appearance: { theme: "dark", accentColor: "#C8A24A" },
      }}
    >
      {children}
    </PrivyProvider>
  );
}

function usePrivyWallet(): WalletCtx {
  const { ready, login, logout, user } = usePrivy();
  const { wallets } = useWallets();
  const { fundWallet } = useFundWallet();

  const embedded = wallets.find((w) => w.walletClientType === "privy") ?? wallets[0];
  const account = (embedded?.address as Address) ?? null;

  // Identité humaine — email Google/email Privy, jamais l'adresse 0x.
  const email = (user?.email?.address || user?.google?.email || null) as string | null;
  const name = (user?.google?.name || null) as string | null;
  const identity = account ? deriveIdentity(email, name) : null;

  const [chainId, setChainId] = useState<number>(DEFAULT_NETWORK.chainId);
  const network = getNetwork(chainId) || DEFAULT_NETWORK;
  const publicClient = publicClients[network.chainId] ?? publicClients[DEFAULT_NETWORK.chainId];

  const [walletClient, setWalletClient] = useState<WalletClient | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  // Build a viem WalletClient over the embedded wallet's EIP-1193 provider.
  useEffect(() => {
    let cancelled = false;
    if (!embedded) {
      setWalletClient(null);
      return;
    }
    (async () => {
      try {
        const provider = await embedded.getEthereumProvider();
        if (cancelled) return;
        const wc = createWalletClient({
          account: embedded.address as Address,
          transport: custom(provider),
        });
        setWalletClient(wc as WalletClient);
      } catch (e: any) {
        if (!cancelled) {
          setWalletClient(null);
          setConnectError("On n'a pas réussi à ouvrir ton espace. Réessaie.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [embedded]);

  // Sponsored gas ("auto-recharge"): once the embedded wallet exists, ask the
  // backend to drip a little Base ETH so the user can sign without ever holding
  // crypto. Fire-and-forget, fail-silent, de-duped per address inside the util.
  // Only meaningful on Base mainnet (where the funder wallet has ETH); on the
  // test network this is a harmless no-op/skip. NEVER blocks the UI.
  useEffect(() => {
    if (!account) return;
    if (network.chainId !== base.id) return;
    // Deliberately not awaited — must not gate rendering or any tx flow.
    void requestGasDrip(account);
  }, [account, network.chainId]);

  const isConnecting = !ready;

  return useMemo<WalletCtx>(
    () => ({
      account,
      chainId: account ? chainId : null,
      network,
      unsupportedChain: false,
      isConnecting,
      connectError,
      publicClient,
      walletClient,
      identity,
      canConnect: true,
      // Onramp dispo seulement si le flag est ON, qu'on a un compte, et qu'on est
      // sur Base mainnet (l'argent réel). Sinon l'app garde l'encart « bientôt ».
      canFund: ONRAMP_ENABLED && !!account && network.chainId === base.id,
      fund: async (amountEur?: number) => {
        if (!account) return;
        // Variante typée : avec montant → on force l'actif USDC ; sans montant →
        // on laisse Privy/le provider décider (l'utilisateur saisit dans l'UI).
        const options =
          amountEur && amountEur > 0
            ? { chain: base, asset: "USDC" as const, amount: String(amountEur) }
            : { chain: base };
        await fundWallet({ address: account, options });
      },
      connect: () => {
        setConnectError(null);
        login();
      },
      disconnect: () => {
        logout().catch(() => {});
      },
      ensureChain: async (targetChainId?: number) => {
        const id = targetChainId ?? DEFAULT_NETWORK.chainId;
        if (!getNetwork(id)) return false;
        if (embedded && embedded.switchChain) {
          try {
            await embedded.switchChain(id);
          } catch (e: any) {
            console.warn("[wallet] switchChain error:", e);
            return false;
          }
        }
        setChainId(id);
        return true;
      },
    }),
    [account, chainId, network, isConnecting, connectError, publicClient, walletClient, identity, login, logout, fundWallet],
  );
}

// ---------------------------------------------------------------------------
// Fallback — no App ID yet. Keep the site alive; login explains itself.
// ---------------------------------------------------------------------------
function FallbackProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function useFallbackWallet(): WalletCtx {
  const [connectError, setConnectError] = useState<string | null>(null);
  const network = DEFAULT_NETWORK;
  const publicClient = publicClients[network.chainId];
  return useMemo<WalletCtx>(
    () => ({
      account: null,
      chainId: null,
      network,
      unsupportedChain: false,
      isConnecting: false,
      connectError,
      publicClient,
      walletClient: null,
      identity: null,
      // Pas d'App ID → la connexion n'est pas encore disponible : on atténue le
      // bouton plutôt que de laisser cliquer dans le vide.
      canConnect: false,
      connect: () => setConnectError("La connexion Google sera activée très bientôt."),
      disconnect: () => {},
      ensureChain: async () => false,
    }),
    [connectError, network, publicClient],
  );
}

export const WalletProvider = HAS_PRIVY ? PrivyWalletProvider : FallbackProvider;
export const useWallet = HAS_PRIVY ? usePrivyWallet : useFallbackWallet;
