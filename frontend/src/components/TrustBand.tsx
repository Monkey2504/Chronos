/**
 * TrustBand — "la confiance est une décision de design".
 *
 * Calm security markers in HUMAN language (zéro jargon smart-contract), in the
 * Cadran "Garanties" register: a hairline-divided plate, IBM Plex Mono section
 * markers, Instrument Serif titles. Reassurance, not decoration.
 */
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { cadran, cadranFonts, dash } from "@/src/lib/theme";
import { IS_CHRONOS } from "@/src/lib/product";
import { Icon, type IconName } from "./Icon";

type Marker = { icon: IconName; n: string; label: string; detail: string };

const MARKERS: Marker[] = [
  {
    icon: "shield",
    n: "§ 01",
    label: "Toi seul",
    detail: IS_CHRONOS
      ? "Personne ne peut détourner un flux, pas même nous."
      : "Personne ne peut ouvrir ton coffre avant la date, pas même nous.",
  },
  {
    icon: "lock",
    n: "§ 02",
    label: "Verrou inviolable",
    detail: IS_CHRONOS
      ? "Une fois lancé, rien ne peut l'arrêter ni le modifier."
      : "Une fois scellé, c'est gravé. Rien ne force l'ouverture.",
  },
  {
    icon: "eye",
    n: "§ 03",
    label: "Tout est vérifiable",
    detail: "Chaque opération est publique et traçable.",
  },
];

/** Compact = mono chips. Full = three explained rows on a hairline plate. */
export function TrustBand({ variant = "full" }: { variant?: "full" | "compact" }) {
  if (variant === "compact") {
    return (
      <View style={styles.compactWrap} accessibilityRole="summary">
        {MARKERS.map((m) => (
          <View key={m.label} style={styles.chip}>
            <Icon name={m.icon} size={12} color={cadran.accent} />
            <Text style={styles.chipText}>{m.label}</Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.card} accessibilityRole="summary">
      <Text style={styles.heading}>POURQUOI NOUS FAIRE CONFIANCE</Text>
      {MARKERS.map((m, i) => (
        <View key={m.label} style={[styles.row, i > 0 && styles.rowDiv]}>
          <View style={styles.iconWrap}>
            <Icon name={m.icon} size={15} color={cadran.accent} />
          </View>
          <View style={styles.rowText}>
            <View style={styles.rowHead}>
              <Text style={styles.rowNum}>{m.n}</Text>
              <Text style={styles.rowLabel}>{m.label}</Text>
            </View>
            <Text style={styles.rowDetail}>{m.detail}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  compactWrap: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: dash.accentVeil, borderWidth: 1, borderColor: cadran.accentBorder,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 2,
  },
  chipText: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.accent, letterSpacing: 0.4 },

  card: {
    backgroundColor: dash.surface, borderRadius: 4, borderWidth: 1, borderColor: dash.line,
    paddingHorizontal: 22, paddingTop: 22, paddingBottom: 8,
  },
  heading: {
    fontFamily: cadranFonts.mono, fontSize: 10, color: cadran.textFaint,
    textTransform: "uppercase", letterSpacing: 2, marginBottom: 18,
  },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingBottom: 18 },
  rowDiv: { borderTopWidth: 1, borderTopColor: dash.lineSoft, paddingTop: 18 },
  iconWrap: {
    width: 34, height: 34, borderRadius: 2, borderWidth: 1, borderColor: cadran.accentBorder,
    backgroundColor: dash.accentVeil, alignItems: "center", justifyContent: "center",
  },
  rowText: { flex: 1 },
  rowHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowNum: { fontFamily: cadranFonts.mono, fontSize: 10, color: cadran.accent, letterSpacing: 0.5 },
  rowLabel: { fontFamily: cadranFonts.bodySemibold, fontSize: 14, color: cadran.text },
  rowDetail: { fontFamily: cadranFonts.body, fontSize: 13, color: cadran.textSoft, marginTop: 5, lineHeight: 20 },
});
