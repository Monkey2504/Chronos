/**
 * RiskBanner — l'avertissement « non audité » du tableau de bord.
 *
 * En mode argent réel (Base mainnet, `isTestnet === false`), une bannière sobre
 * mais claire, persistante : contrats non audités, petits montants, à tes
 * risques. En mode test, un simple rappel « réseau de test » (aucun argent réel).
 *
 * Traitement volontairement DISTINCT de l'ambre (réservé aux états scellés) :
 * une hairline neutre sur fond très légèrement levé, un glyphe d'alerte discret,
 * texte mono lisible. On ne hurle pas — on est clair.
 */
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { cadran, cadranFonts } from "@/src/lib/theme";
import { Icon } from "./Icon";

export function RiskBanner({ isTestnet, demo }: { isTestnet: boolean; demo?: boolean }) {
  // Démo — variante calme : on rappelle que rien n'est réel, sans alarmer.
  if (demo) {
    return (
      <View style={[styles.banner, styles.bannerTest]} accessibilityRole="alert">
        <Icon name="info" size={15} color={cadran.amber} />
        <Text style={styles.text}>
          <Text style={[styles.lead, { color: cadran.amber }]}>Démo — argent fictif.</Text> Rien n'est réel.
        </Text>
      </View>
    );
  }

  if (isTestnet) {
    return (
      <View style={[styles.banner, styles.bannerTest]} accessibilityRole="alert">
        <Icon name="info" size={15} color={cadran.textSoft} />
        <Text style={styles.text}>
          Réseau de test — aucun argent réel.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Icon name="alert-triangle" size={15} color={cadran.amber} />
      <Text style={styles.text}>
        <Text style={[styles.lead, { color: cadran.amber }]}>Contrats non audités.</Text> Petits montants, à tes risques. Fonds non assurés.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "rgba(217, 160, 91, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(217, 160, 91, 0.20)",
    borderRadius: 6,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  bannerTest: {
    backgroundColor: "rgba(236,234,227,0.02)",
    borderColor: cadran.border,
  },
  text: {
    flex: 1,
    fontFamily: cadranFonts.mono,
    fontSize: 12,
    lineHeight: 18,
    color: cadran.textSoft,
    letterSpacing: 0.2,
  },
  lead: { fontFamily: cadranFonts.monoMedium, color: cadran.text },
});
