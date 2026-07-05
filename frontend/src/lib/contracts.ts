// On-chain interface for the Cerbère & Chronos platform.
// Two immutable contracts share the same wallet/token plumbing:
//  - CerbereSafe : lump-sum time-lock (open all at once at a chosen date)
//  - ChronosStream : scheduled release (drip a sum day-by-day / week-by-week)

// ---------------------------------------------------------------- ABIs

export const CERBERE_ABI = [
  {
    inputs: [
      { internalType: "address", name: "_token", type: "address" },
      { internalType: "uint256", name: "_amount", type: "uint256" },
      { internalType: "uint256", name: "_unlockTimestamp", type: "uint256" },
      { internalType: "string", name: "_label", type: "string" },
    ],
    name: "deposit",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "_depositId", type: "uint256" }],
    name: "withdraw",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256[]", name: "_depositIds", type: "uint256[]" }],
    name: "withdrawBatch",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "uint256", name: "_depositId", type: "uint256" },
      { internalType: "uint256", name: "_newUnlockTimestamp", type: "uint256" },
    ],
    name: "reschedule",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_user", type: "address" }],
    name: "getDeposits",
    outputs: [
      {
        components: [
          { internalType: "address", name: "token", type: "address" },
          { internalType: "uint256", name: "amount", type: "uint256" },
          { internalType: "uint256", name: "unlockTimestamp", type: "uint256" },
          { internalType: "uint256", name: "createdAt", type: "uint256" },
          { internalType: "string", name: "label", type: "string" },
          { internalType: "bool", name: "withdrawn", type: "bool" },
        ],
        internalType: "struct CerbereSafe.Deposit[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_user", type: "address" }],
    name: "getBalances",
    outputs: [
      { internalType: "uint256", name: "locked", type: "uint256" },
      { internalType: "uint256", name: "available", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
] as const;

export const CHRONOS_ABI = [
  {
    inputs: [
      { internalType: "address", name: "_token", type: "address" },
      { internalType: "address", name: "_recipient", type: "address" },
      { internalType: "uint256", name: "_totalAmount", type: "uint256" },
      { internalType: "uint256", name: "_startTime", type: "uint256" },
      { internalType: "uint256", name: "_period", type: "uint256" },
      { internalType: "uint256", name: "_totalPeriods", type: "uint256" },
      { internalType: "string", name: "_label", type: "string" },
    ],
    name: "createStream",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "_creator", type: "address" },
      { internalType: "uint256", name: "_streamId", type: "uint256" },
    ],
    name: "release",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_creator", type: "address" }],
    name: "getStreams",
    outputs: [
      {
        components: [
          { internalType: "address", name: "token", type: "address" },
          { internalType: "address", name: "recipient", type: "address" },
          { internalType: "uint256", name: "totalAmount", type: "uint256" },
          { internalType: "uint256", name: "withdrawnAmount", type: "uint256" },
          { internalType: "uint256", name: "startTime", type: "uint256" },
          { internalType: "uint256", name: "period", type: "uint256" },
          { internalType: "uint256", name: "totalPeriods", type: "uint256" },
          { internalType: "uint256", name: "createdAt", type: "uint256" },
          { internalType: "string", name: "label", type: "string" },
          { internalType: "bool", name: "closed", type: "bool" },
        ],
        internalType: "struct ChronosStreamV2.Stream[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "_creator", type: "address" },
      { internalType: "uint256", name: "_streamId", type: "uint256" },
    ],
    name: "getStream",
    outputs: [
      {
        components: [
          { internalType: "address", name: "token", type: "address" },
          { internalType: "address", name: "recipient", type: "address" },
          { internalType: "uint256", name: "totalAmount", type: "uint256" },
          { internalType: "uint256", name: "withdrawnAmount", type: "uint256" },
          { internalType: "uint256", name: "startTime", type: "uint256" },
          { internalType: "uint256", name: "period", type: "uint256" },
          { internalType: "uint256", name: "totalPeriods", type: "uint256" },
          { internalType: "uint256", name: "createdAt", type: "uint256" },
          { internalType: "string", name: "label", type: "string" },
          { internalType: "bool", name: "closed", type: "bool" },
        ],
        internalType: "struct ChronosStreamV2.Stream",
        name: "",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_recipient", type: "address" }],
    name: "getStreamsForRecipient",
    outputs: [
      {
        components: [
          { internalType: "address", name: "creator", type: "address" },
          { internalType: "uint256", name: "streamId", type: "uint256" },
        ],
        internalType: "struct ChronosStreamV2.StreamRef[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
] as const;

export const ERC20_ABI = [
  {
    inputs: [
      { internalType: "address", name: "owner", type: "address" },
      { internalType: "address", name: "spender", type: "address" },
    ],
    name: "allowance",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "spender", type: "address" },
      { internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "approve",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    // MockUSDC faucet (testnet only). Real USDC has no public mint.
    inputs: [
      { internalType: "address", name: "to", type: "address" },
      { internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "mint",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "decimals",
    outputs: [{ internalType: "uint8", name: "", type: "uint8" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

// ---------------------------------------------------------------- Networks

export type NetworkConfig = {
  chainId: number;
  name: string;
  shortName: string;
  rpcUrl: string;
  explorer: string;
  usdc: `0x${string}`;
  cerbere: `0x${string}`;
  chronos: `0x${string}`;
  isTestnet: boolean;
};

// NOTE: Expo/Metro only inlines STATIC `process.env.EXPO_PUBLIC_*` accesses at
// build time — dynamic lookups (process.env[key]) are NOT replaced. Every env
// var below must therefore be referenced by its literal name.

// Canonical USDC on Base — no faucet, real money.
const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

const BASE: NetworkConfig = {
  chainId: 8453,
  name: "Base",
  shortName: "Base",
  rpcUrl: process.env.EXPO_PUBLIC_RPC_URL_MAINNET || "https://mainnet.base.org",
  explorer: "https://basescan.org",
  usdc: BASE_USDC as `0x${string}`,
  cerbere: (process.env.EXPO_PUBLIC_CERBERE_ADDRESS_MAINNET || "0x5794681dfd470A0aF63f5975A6EdBeE322C90465") as `0x${string}`,
  chronos: (process.env.EXPO_PUBLIC_CHRONOS_ADDRESS_MAINNET || "0xEd91880E286E70177BFa143eb4ed57628cc1704D") as `0x${string}`,
  isTestnet: false,
};

// Testnet = Ethereum Sepolia (11155111). On déploie là où l'ETH de test est le
// plus simple à obtenir. Adresses des contrats déployés (publiques) baked-in,
// surchargées par les env EXPO_PUBLIC_*_TESTNET si présentes.
const ETHEREUM_SEPOLIA: NetworkConfig = {
  chainId: 11155111,
  name: "Ethereum Sepolia",
  shortName: "Testnet",
  rpcUrl: process.env.EXPO_PUBLIC_RPC_URL_TESTNET || "https://ethereum-sepolia-rpc.publicnode.com",
  explorer: "https://sepolia.etherscan.io",
  usdc: (process.env.EXPO_PUBLIC_USDC_ADDRESS_TESTNET || "0xF90A73FbB7739D8950f1EF2EB27be761BE42eE10") as `0x${string}`,
  cerbere: (process.env.EXPO_PUBLIC_CERBERE_ADDRESS_TESTNET || "0x3b80A0260b747D3B04A394EA6f70049B69F750d8") as `0x${string}`,
  chronos: (process.env.EXPO_PUBLIC_CHRONOS_ADDRESS_TESTNET || "0xF58Fc3FF63230a3D2Ac3259963050FD9FF09aBE4") as `0x${string}`,
  isTestnet: true,
};

export const SUPPORTED_NETWORKS: NetworkConfig[] = [BASE, ETHEREUM_SEPOLIA];

// Default to Base mainnet (8453) — REAL money on real USDC. Override with
// EXPO_PUBLIC_DEFAULT_CHAIN_ID=11155111 to fall back to the test network.
export const DEFAULT_CHAIN_ID = Number(process.env.EXPO_PUBLIC_DEFAULT_CHAIN_ID || "8453");

export const DEFAULT_NETWORK =
  SUPPORTED_NETWORKS.find((n) => n.chainId === DEFAULT_CHAIN_ID) || ETHEREUM_SEPOLIA;

// WalletConnect (Reown) project id — a PUBLIC client identifier (shipped in the
// bundle), so a sensible default is baked in; override via env if needed. Restrict
// allowed domains in the Reown dashboard (cloud.reown.com) to your own site.
export const WC_PROJECT_ID =
  process.env.EXPO_PUBLIC_WC_PROJECT_ID || "7a43430f1f5d673d42d80ce9350b35a6";

export function getNetwork(chainId: number | null | undefined): NetworkConfig | null {
  if (chainId == null) return null;
  return SUPPORTED_NETWORKS.find((n) => n.chainId === chainId) || null;
}

/** A network is usable only once its contract + token addresses are set. */
export function isNetworkConfigured(net: NetworkConfig | null): boolean {
  return Boolean(net && net.cerbere && net.chronos && net.usdc);
}
