import React, { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { createPublicClient, http } from "viem";
import { base } from "viem/chains";
import { cadran, cadranFonts } from "@/src/lib/theme";

/**
 * GasMeter — a tiny, bare number at the bottom of the page.
 *
 * Reads the public ETH balance of the gas-reservoir wallet (the one whose key
 * sponsors users' gas, server-side) and shows ≈ how many more fresh users can
 * still be sponsored (balance / drip amount). Just digits — no label, no jargon:
 * meaningful to the owner, invisible-feeling to everyone else. Fails silent.
 */
const FUNDER = (process.env.EXPO_PUBLIC_FUNDER_ADDRESS ||
  "0x7a9321B97506c4BAf932900A2013738B0c7f7EB9") as `0x${string}`;

// Must match /api/gas-drip's GAS_DRIP_WEI default (0.000002 ETH per fresh user).
const DRIP_WEI = BigInt(process.env.EXPO_PUBLIC_GAS_DRIP_WEI || "2000000000000");

const client = createPublicClient({
  chain: base,
  transport: http(process.env.EXPO_PUBLIC_RPC_URL_MAINNET || "https://mainnet.base.org"),
});

export function GasMeter() {
  const [n, setN] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const read = async () => {
      try {
        const bal = await client.getBalance({ address: FUNDER });
        if (alive) setN(Number(bal / DRIP_WEI));
      } catch {
        /* network/RPC hiccup → keep last value, never break the page */
      }
    };
    read();
    const id = setInterval(read, 60000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  if (n == null) return null;
  return (
    <Text style={styles.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {n.toLocaleString("fr-FR")}
    </Text>
  );
}

const styles = StyleSheet.create({
  meter: {
    fontFamily: cadranFonts.mono,
    fontSize: 10,
    color: cadran.textFaint,
    textAlign: "center",
    letterSpacing: 1.5,
    marginTop: 14,
    opacity: 0.7,
  },
});
