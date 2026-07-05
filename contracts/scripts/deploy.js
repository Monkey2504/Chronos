const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

// Canonical USDC addresses on each mainnet (used instead of MockUSDC).
const REAL_USDC = {
  8453: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // Base mainnet USDC
};

// Known testnet chains. ONLY these may deploy the public-mint MockUSDC.
// Anything not in this set is treated as a mainnet deployment.
const TESTNET_CHAIN_IDS = new Set([
  11155111, // Ethereum Sepolia (retained testnet)
  84532, // Base Sepolia
  31337, // Hardhat / local
  1337, // local node
]);

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = hre.network.name;
  const chainId = Number((await hre.ethers.provider.getNetwork()).chainId);
  const isTestnet = TESTNET_CHAIN_IDS.has(chainId);
  const isMainnet = !isTestnet;

  console.log(`Network: ${network} (chainId ${chainId})`);
  console.log("Deployer:", deployer.address);
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Balance:", hre.ethers.formatEther(balance), "ETH");

  // GUARD-RAIL (C-1 / Q-5): never deploy the public-mint MockUSDC on a mainnet,
  // and never deploy to a mainnet whose canonical USDC we don't know. Inferring
  // "mainnet" from REAL_USDC presence was unsafe: an unlisted mainnet chain
  // would silently fall through to MockUSDC (public mint = catastrophe).
  if (isMainnet && !REAL_USDC[chainId]) {
    throw new Error(
      `Pas d'USDC canonique connu pour chainId ${chainId} — déploiement mainnet refusé`,
    );
  }

  // 1. Resolve the token: real USDC on mainnet, freshly deployed MockUSDC on testnet.
  let usdcAddress;
  if (isMainnet) {
    usdcAddress = REAL_USDC[chainId];
    console.log("\n→ Using canonical USDC:", usdcAddress);
  } else {
    console.log("\n→ Deploying MockUSDC (testnet only)...");
    const MockUSDC = await hre.ethers.getContractFactory("MockUSDC");
    const usdc = await MockUSDC.deploy();
    await usdc.waitForDeployment();
    usdcAddress = await usdc.getAddress();
    console.log("✓ MockUSDC:", usdcAddress);
    // No deploy-time mint — the app's in-UI faucet mints on demand. Saves gas.
  }

  // 2. Deploy CerbereSafe (lump-sum time-lock).
  console.log("\n→ Deploying CerbereSafe...");
  const Cerbere = await hre.ethers.getContractFactory("CerbereSafe");
  const safe = await Cerbere.deploy();
  await safe.waitForDeployment();
  const safeAddress = await safe.getAddress();
  console.log("✓ CerbereSafe:", safeAddress);

  // 3. Deploy ChronosStreamV2 (scheduled release with recipient).
  console.log("\n→ Deploying ChronosStreamV2...");
  const Chronos = await hre.ethers.getContractFactory("ChronosStreamV2");
  const stream = await Chronos.deploy();
  await stream.waitForDeployment();
  const streamAddress = await stream.getAddress();
  console.log("✓ ChronosStreamV2:", streamAddress);

  // 4. Persist addresses for the frontend.
  const outDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(outDir, { recursive: true });
  const out = {
    network,
    chainId: String(chainId),
    isMainnet,
    usdc: usdcAddress,
    cerbereSafe: safeAddress,
    chronosStream: streamAddress,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync(
    path.join(outDir, `${network}.json`),
    JSON.stringify(out, null, 2),
  );
  console.log(`\n✓ Deployment saved to deployments/${network}.json`);

  console.log("\nFrontend env vars:");
  const suffix = isMainnet ? "MAINNET" : "TESTNET";
  console.log(`  EXPO_PUBLIC_CERBERE_ADDRESS_${suffix}=${safeAddress}`);
  console.log(`  EXPO_PUBLIC_CHRONOS_ADDRESS_${suffix}=${streamAddress}`);
  if (!isMainnet) console.log(`  EXPO_PUBLIC_USDC_ADDRESS_TESTNET=${usdcAddress}`);

  console.log("\nVerify:");
  if (!isMainnet) console.log(`  npx hardhat verify --network ${network} ${usdcAddress}`);
  console.log(`  npx hardhat verify --network ${network} ${safeAddress}`);
  console.log(`  npx hardhat verify --network ${network} ${streamAddress}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
