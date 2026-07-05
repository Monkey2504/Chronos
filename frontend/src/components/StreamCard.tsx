/** A Chronos stream: live vesting progress, claimable amount, and the claim action. */
import React, { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { cadran, cadranFonts, dash } from "@/src/lib/theme";
import { formatAmount, formatCountdown, formatSchedule, formatLongDate } from "@/src/lib/format";
import { useTick } from "@/src/hooks/use-tick";
import { Icon } from "@/src/components/Icon";
import { CHRONOS_ABI } from "@/src/lib/contracts";
import { useWallet } from "@/src/lib/wallet";
import { streamClaimable, streamVested, type Stream } from "@/src/hooks/use-streams";
import { STREAMS } from "@/constants/testIds";

const web = (o: any) => (Platform.OS === "web" ? o : null);
const tnum = { fontVariant: ["tabular-nums" as const] };

export function StreamCard({ stream, onChanged }: { stream: Stream; onChanged: () => void }) {
  const { account, walletClient, publicClient, network } = useWallet();
  const now = useTick(1000);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justClaimed, setJustClaimed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hoveredCard, setHoveredCard] = useState(false);
  const reduceMotion = React.useRef(false);

  // Success flash overlay after a claim.
  const flash = useSharedValue(0);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => (reduceMotion.current = !!v)).catch(() => {});
  }, []);
  const flashStyle = useAnimatedStyle(() => ({
    opacity: flash.value,
    transform: [{ scale: 0.96 + flash.value * 0.04 }],
  }));

  const vested = streamVested(stream, now);
  const claimable = streamClaimable(stream, now);
  const perPeriod = stream.totalAmount / BigInt(stream.totalPeriods);
  const progress = Number(stream.totalAmount > 0n ? (vested * 1000n) / stream.totalAmount : 0n) / 1000;
  const isSelfStream = stream.recipient.toLowerCase() === (stream.creator || account || "").toLowerCase();

  const elapsedPeriods = now <= stream.startTime ? 0 : Math.floor((now - stream.startTime) / stream.period);
  const fullyVested = elapsedPeriods >= stream.totalPeriods;
  const nextReleaseAt = stream.startTime + (elapsedPeriods + 1) * stream.period;
  const secondsToNext = Math.max(0, nextReleaseAt - now);

  const claim = async () => {
    if (!account || !walletClient) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const creatorAddress = stream.creator || account;
      const hash = await walletClient.writeContract({
        address: network.chronos,
        abi: CHRONOS_ABI,
        functionName: "release",
        args: [creatorAddress as `0x${string}`, BigInt(stream.id)],
        chain: null,
        account,
      });
      await publicClient.waitForTransactionReceipt({ hash });
      // Satisfying success beat before the card re-renders with new figures.
      setJustClaimed(true);
      if (reduceMotion.current) {
        flash.value = 1;
      } else {
        flash.value = withSequence(
          withSpring(1, { damping: 13, stiffness: 180 }),
          withTiming(1, { duration: 700 }),
          withTiming(0, { duration: 260, easing: Easing.in(Easing.cubic) }),
        );
      }
      setTimeout(() => { setJustClaimed(false); onChanged(); }, reduceMotion.current ? 600 : 1100);
    } catch (e: any) {
      const msg = e?.shortMessage || e?.message || "";
      setErrorMsg(/rejected|denied/i.test(msg) ? "Action annulée" : msg.split("\n")[0] || "Échec");
    } finally {
      setBusy(false);
    }
  };

  const getClaimHistory = () => {
    const demo = typeof window !== "undefined" && /[?&]demo=1/.test(window.location.search);
    if (stream.id === 0 && demo) {
      return [
        { amount: BigInt(150 * 1e6), date: stream.startTime + 2 * stream.period },
        { amount: BigInt(150 * 1e6), date: stream.startTime + 6 * stream.period },
      ];
    }
    if (stream.withdrawnAmount > 0n) {
      return [
        { amount: stream.withdrawnAmount, date: stream.createdAt + (now - stream.createdAt) / 2 },
      ];
    }
    return [];
  };
  const claims = getClaimHistory();

  return (
    <Pressable
      onPress={() => setExpanded((v) => !v)}
      onHoverIn={() => setHoveredCard(true)}
      onHoverOut={() => setHoveredCard(false)}
      style={[
        styles.card,
        stream.closed && styles.cardClosed,
        hoveredCard && !stream.closed && styles.cardHover,
        hoveredCard && !stream.closed && { transform: [{ translateY: -3 }] },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={styles.label} numberOfLines={1}>{stream.label || "Mon flux"}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {stream.closed ? (
            <Text style={styles.tagDone}>TERMINÉ</Text>
          ) : claimable > 0n ? (
            <Text style={styles.tagReady}>{isSelfStream || stream.role === "beneficiary" ? "À TOI" : "DÉBLOCABLE"}</Text>
          ) : (
            <Text style={styles.tagFlow}>EN COURS</Text>
          )}
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={16} color={cadran.textFaint} />
        </View>
      </View>

      <Text style={styles.schedule}>{formatSchedule(perPeriod, stream.period, stream.totalPeriods)}</Text>

      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${Math.max(3, Math.min(100, progress * 100))}%` }]} />
      </View>
      <View style={styles.progressRow}>
        <Text style={styles.progressText}>
          {formatAmount(vested)} € rendus sur {formatAmount(stream.totalAmount)} €
        </Text>
        <Text style={styles.pct}>{Math.round(progress * 100)} %</Text>
      </View>

      {stream.closed ? (
        <Text style={styles.closed}>
          {isSelfStream || stream.role === "beneficiary"
            ? `Flux terminé · ${formatAmount(stream.withdrawnAmount)} € récupérés`
            : `Flux terminé · ${formatAmount(stream.withdrawnAmount)} € versés`}
        </Text>
      ) : (
        <>
          {claimable > 0n ? (
            <Pressable
              style={({ pressed, hovered }: any) => [styles.claimBtn, hovered && styles.claimBtnHover, pressed && { opacity: 0.85 }, busy && { opacity: 0.6 }]}
              onPress={claim}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={isSelfStream || stream.role === "beneficiary" ? `Récupérer ${formatAmount(claimable)} euros` : `Débloquer ${formatAmount(claimable)} euros`}
              accessibilityState={{ disabled: busy, busy }}
              testID={STREAMS.claim(stream.id)}
            >
              {busy ? (
                <ActivityIndicator size="small" color={cadran.accentText} />
              ) : (
                <Text style={styles.claimText}>
                  {isSelfStream || stream.role === "beneficiary"
                    ? `Récupérer ${formatAmount(claimable)} €`
                    : `Débloquer ${formatAmount(claimable)} €`}
                </Text>
              )}
            </Pressable>
          ) : fullyVested ? (
            <View style={styles.hintRow}>
              <Icon name="check-circle" size={15} color={cadran.accent} />
              <Text style={styles.doneHint}>Tout est débloqué</Text>
            </View>
          ) : (
            <View style={styles.hintRow}>
              <Icon name="clock" size={15} color={cadran.textSoft} />
              <Text style={styles.nextHint}>Prochaine goutte dans {formatCountdown(secondsToNext)}</Text>
            </View>
          )}
        </>
      )}

      {errorMsg && <Text style={styles.error}>{errorMsg}</Text>}

      {justClaimed && (
        <Animated.View style={[styles.flash, flashStyle]} pointerEvents="none" accessibilityLiveRegion="polite">
          <View style={styles.flashIcon}>
            <Icon name="check" size={24} color={cadran.accentText} />
          </View>
          <Text style={styles.flashText}>Récupéré !</Text>
        </Animated.View>
      )}

      {expanded && (
        <View style={styles.expandedDetails}>
          <View style={styles.detailDivider} />
          
          <View style={styles.detailGrid}>
            <View style={styles.detailCol}>
              <Text style={styles.detailLabel}>Lancé le</Text>
              <Text style={styles.detailValue}>{formatLongDate(stream.createdAt)}</Text>
            </View>
            <View style={styles.detailCol}>
              <Text style={styles.detailLabel}>Fin estimée</Text>
              <Text style={styles.detailValue}>
                {formatLongDate(stream.startTime + stream.period * stream.totalPeriods)}
              </Text>
            </View>
          </View>

          {!isSelfStream && (
            <View style={[styles.detailGrid, { marginTop: 8 }]}>
              <View style={styles.detailCol}>
                <Text style={styles.detailLabel}>
                  {stream.role === "beneficiary" ? "Envoyé par" : "Destinataire"}
                </Text>
                <Text style={styles.detailValue}>
                  {stream.role === "beneficiary"
                    ? (stream.creator ? `${stream.creator.slice(0, 8)}…${stream.creator.slice(-6)}` : "Inconnu")
                    : `${stream.recipient.slice(0, 8)}…${stream.recipient.slice(-6)}`}
                </Text>
              </View>
            </View>
          )}

          <Text style={styles.historyTitle}>Historique de lissage</Text>
          {claims.length === 0 ? (
            <Text style={styles.noHistoryText}>Aucun retrait effectué pour le moment.</Text>
          ) : (
            <View style={styles.timeline}>
              {claims.map((c, idx) => (
                <View key={idx} style={styles.timelineRow}>
                  <View style={styles.timelineNodeCol}>
                    <View style={styles.timelineDot} />
                    {idx < claims.length - 1 && <View style={styles.timelineLine} />}
                  </View>
                  <View style={styles.timelineContentCol}>
                    <Text style={styles.historyText}>
                      Retrait de <Text style={styles.historyHighlight}>{formatAmount(c.amount)} €</Text>
                    </Text>
                    <Text style={styles.historyDate}>{formatLongDate(c.date)}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: dash.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: dash.line,
    padding: 20,
    marginTop: 14,
    overflow: "hidden",
  },
  cardClosed: { backgroundColor: dash.surfaceSunken, opacity: 0.7 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  label: { flex: 1, fontFamily: cadranFonts.bodyMedium, fontSize: 14, color: cadran.text },
  tagReady: { fontFamily: cadranFonts.mono, fontSize: 10, letterSpacing: 1.2, color: cadran.accent },
  tagFlow: { fontFamily: cadranFonts.mono, fontSize: 10, letterSpacing: 1.2, color: cadran.textTertiary },
  tagDone: { fontFamily: cadranFonts.mono, fontSize: 10, letterSpacing: 1.2, color: cadran.textFaint },

  schedule: { fontFamily: cadranFonts.serif, fontSize: 26, color: cadran.text, letterSpacing: 0.3, marginBottom: 16, ...tnum },
  barTrack: { height: 4, backgroundColor: dash.surfaceSunken, borderRadius: 2, overflow: "hidden", borderWidth: 1, borderColor: dash.lineSoft },
  barFill: { height: "100%", backgroundColor: cadran.accent, borderRadius: 2 },
  progressRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  progressText: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textSoft, letterSpacing: 0.2, ...tnum },
  pct: { fontFamily: cadranFonts.mono, fontSize: 12, color: cadran.accent, ...tnum },

  claimBtn: {
    marginTop: 16, minHeight: 48, backgroundColor: cadran.accent, borderRadius: 6,
    paddingVertical: 14, alignItems: "center", justifyContent: "center",
    ...web({ transition: "background-color 160ms ease" }),
  },
  claimBtnHover: { backgroundColor: cadran.accentHover },
  claimText: { fontFamily: cadranFonts.bodyBold, fontSize: 15, color: cadran.accentText, ...tnum },
  hintRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16 },
  nextHint: { fontFamily: cadranFonts.mono, fontSize: 12, color: cadran.textSoft, letterSpacing: 0.3, ...tnum },
  doneHint: { fontFamily: cadranFonts.bodyMedium, fontSize: 14, color: cadran.accent },
  closed: { marginTop: 10, fontFamily: cadranFonts.mono, fontSize: 12, color: cadran.textTertiary, letterSpacing: 0.3, ...tnum },
  error: { marginTop: 10, fontFamily: cadranFonts.bodyMedium, fontSize: 13, color: cadran.amber, textAlign: "center" },
  flash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: dash.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  flashIcon: {
    width: 52, height: 52, borderRadius: 2,
    backgroundColor: cadran.accent, alignItems: "center", justifyContent: "center",
  },
  flashText: { fontFamily: cadranFonts.serif, fontSize: 22, color: cadran.text, letterSpacing: 0.3 },
  cardHover: {
    borderColor: cadran.accentBorderMid,
    shadowColor: cadran.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  expandedDetails: {
    marginTop: 18,
  },
  detailDivider: {
    height: 1,
    backgroundColor: dash.lineSoft,
    marginBottom: 16,
  },
  detailGrid: {
    flexDirection: "row",
    gap: 24,
    marginBottom: 18,
  },
  detailCol: {
    flex: 1,
  },
  detailLabel: {
    fontFamily: cadranFonts.mono,
    fontSize: 10,
    color: cadran.textFaint,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 4,
  },
  detailValue: {
    fontFamily: cadranFonts.bodyMedium,
    fontSize: 14,
    color: cadran.text,
  },
  historyTitle: {
    fontFamily: cadranFonts.mono,
    fontSize: 10,
    color: cadran.textFaint,
    textTransform: "uppercase",
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  noHistoryText: {
    fontFamily: cadranFonts.body,
    fontSize: 13,
    color: cadran.textTertiary,
    fontStyle: "italic",
  },
  timeline: {
    marginTop: 8,
    paddingLeft: 4,
  },
  timelineRow: {
    flexDirection: "row",
    gap: 12,
    minHeight: 48,
  },
  timelineNodeCol: {
    alignItems: "center",
    width: 12,
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: cadran.accent,
    marginTop: 4,
    borderWidth: 1.5,
    borderColor: dash.surface,
  },
  timelineLine: {
    width: 1,
    flex: 1,
    backgroundColor: dash.lineSoft,
    marginTop: 2,
    marginBottom: -4,
  },
  timelineContentCol: {
    flex: 1,
    paddingBottom: 14,
  },
  historyText: {
    fontFamily: cadranFonts.body,
    fontSize: 13,
    color: cadran.textSoft,
  },
  historyHighlight: {
    fontFamily: cadranFonts.bodySemibold,
    color: cadran.accent,
  },
  historyDate: {
    fontFamily: cadranFonts.mono,
    fontSize: 10.5,
    color: cadran.textFaint,
    marginTop: 2,
  },
});
