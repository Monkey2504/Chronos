/**
 * Chronos flagship viz: how the user's money flows back to them over time. An
 * area curve of the cumulative released amount across all active streams, from
 * now to the last scheduled release — the whole point of Chronos made legible
 * at a glance. Cadran register: phosphorescent green flow on the airy ink panel.
 */
import React, { useEffect, useMemo } from "react";
import { StyleSheet, Text, View, AccessibilityInfo } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop, Line, Circle } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { cadran, cadranFonts, dash } from "@/src/lib/theme";
import { formatAmount, formatCountdown, formatLongDate } from "@/src/lib/format";
import { streamVested, streamClaimable, type Stream } from "@/src/hooks/use-streams";
import { Icon } from "@/src/components/Icon";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const tnum = { fontVariant: ["tabular-nums" as const] };

const W = 320;
const H = 124;
const PAD_X = 4;
const PAD_TOP = 12;
const PAD_BOTTOM = 4;

export function StreamFlowChart({ streams, now }: { streams: Stream[]; now: number }) {
  const active = useMemo(() => streams.filter((s) => !s.closed), [streams]);
  const [reduceMotion, setReduceMotion] = React.useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => setReduceMotion(!!v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v) => setReduceMotion(!!v));
    return () => sub?.remove?.();
  }, []);

  const model = useMemo(() => {
    if (active.length === 0) return null;
    const end = Math.max(...active.map((s) => s.startTime + s.period * s.totalPeriods));
    const start = now;
    const horizon = Math.max(end, start + 86400);
    const maxY = active.reduce((sum, s) => sum + Number(s.totalAmount), 0);
    if (maxY <= 0) return null;

    const N = 48;
    const innerW = W - PAD_X * 2;
    const innerH = H - PAD_TOP - PAD_BOTTOM;
    const pts: { x: number; y: number; vested: number }[] = [];
    for (let i = 0; i <= N; i++) {
      const t = start + ((horizon - start) * i) / N;
      const vested = active.reduce((sum, s) => sum + Number(streamVested(s, Math.floor(t))), 0);
      const x = PAD_X + (innerW * i) / N;
      const y = PAD_TOP + innerH * (1 - vested / maxY);
      pts.push({ x, y, vested });
    }

    const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    const baseY = PAD_TOP + innerH;
    const area = `${line} L${pts[pts.length - 1].x.toFixed(1)} ${baseY} L${pts[0].x.toFixed(1)} ${baseY} Z`;

    // Live aggregates across active streams.
    let released = 0n;
    let claimable = 0n;
    let total = 0n;
    let nextAt = Infinity;
    for (const s of active) {
      released += streamVested(s, now);
      claimable += streamClaimable(s, now);
      total += s.totalAmount;
      const elapsed = now <= s.startTime ? 0 : Math.floor((now - s.startTime) / s.period);
      if (elapsed < s.totalPeriods) nextAt = Math.min(nextAt, s.startTime + (elapsed + 1) * s.period);
    }
    const locked = total > released ? total - released : 0n;
    const pct = total > 0n ? Number((released * 1000n) / total) / 10 : 0;

    return {
      line, area, baseY, first: pts[0], maxY, horizon,
      released, locked, claimable, total, pct,
      secondsToNext: nextAt === Infinity ? 0 : Math.max(0, nextAt - now),
    };
  }, [active, now]);

  // Draw-on reveal of the curve (skipped under reduced motion).
  const draw = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    draw.value = reduceMotion ? 1 : withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [reduceMotion, model?.maxY]); // eslint-disable-line react-hooks/exhaustive-deps
  const PATH_LEN = 480;
  const lineProps = useAnimatedProps(() => ({
    strokeDashoffset: PATH_LEN * (1 - draw.value),
  }));

  if (!model) return null;

  return (
    <View
      style={styles.card}
      accessibilityRole="summary"
      accessibilityLabel={`Ton flux : ${formatAmount(model.claimable)} euros à récupérer maintenant, ${formatAmount(model.locked)} euros encore à venir, sur un total de ${formatAmount(model.total)} euros.`}
    >
      <View style={styles.head}>
        <Text style={styles.eyebrow}>TON RYTHME · JOUR APRÈS JOUR</Text>
        <Text style={styles.title}>La courbe de ce qui coule vers toi</Text>
      </View>

      {/* Legend — net claimable now vs still-to-come (mirrors the hero stats) */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: cadran.accent }]} />
          <Text style={styles.legendLabel}>à récupérer</Text>
          <Text style={styles.legendValue}>{formatAmount(model.claimable)} €</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, styles.dotHollow]} />
          <Text style={styles.legendLabel}>encore à venir</Text>
          <Text style={[styles.legendValue, styles.legendValueSoft]}>{formatAmount(model.locked)} €</Text>
        </View>
      </View>

      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="flow" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={cadran.accent} stopOpacity={0.22} />
              <Stop offset="1" stopColor={cadran.accent} stopOpacity={0.02} />
            </LinearGradient>
          </Defs>
          
          {/* Horizontal Grid Lines */}
          <Line x1={PAD_X} y1={H * 0.35} x2={W - PAD_X} y2={H * 0.35} stroke={dash.lineSoft} strokeWidth={0.8} strokeDasharray="4 4" />
          <Line x1={PAD_X} y1={H * 0.65} x2={W - PAD_X} y2={H * 0.65} stroke={dash.lineSoft} strokeWidth={0.8} strokeDasharray="4 4" />
          
          <Line x1={PAD_X} y1={model.baseY} x2={W - PAD_X} y2={model.baseY} stroke={dash.line} strokeWidth={1} />
          <Path d={model.area} fill="url(#flow)" />
          
          {/* Glowing neon path */}
          <AnimatedPath
            d={model.line}
            stroke={cadran.accent}
            strokeWidth={5}
            strokeOpacity={0.18}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={PATH_LEN}
            animatedProps={lineProps}
          />
          {/* Main path */}
          <AnimatedPath
            d={model.line}
            stroke={cadran.accent}
            strokeWidth={2.4}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={PATH_LEN}
            animatedProps={lineProps}
          />
          <Circle cx={model.first.x} cy={model.first.y} r={4.5} fill={dash.surface} stroke={cadran.accent} strokeWidth={2.2} />
        </Svg>
        <View style={styles.axis}>
          <Text style={styles.axisLabel}>aujourd'hui</Text>
          <Text style={styles.axisLabel}>{formatLongDate(model.horizon)}</Text>
        </View>
      </View>

      {/* Rhythm footer — next release or "all in" */}
      <View style={styles.footer}>
        {model.claimable > 0n ? (
          <>
            <View style={styles.footIcon}>
              <Icon name="arrow-down-circle" size={15} color={cadran.accent} />
            </View>
            <Text style={styles.footText}>
              <Text style={styles.footStrong}>{formatAmount(model.claimable)} €</Text> à récupérer maintenant
            </Text>
          </>
        ) : model.secondsToNext > 0 ? (
          <>
            <View style={styles.footIcon}>
              <Icon name="clock" size={15} color={cadran.accent} />
            </View>
            <Text style={styles.footText}>
              Prochaine goutte dans <Text style={styles.footStrong}>{formatCountdown(model.secondsToNext)}</Text>
            </Text>
          </>
        ) : (
          <>
            <View style={styles.footIcon}>
              <Icon name="check-circle" size={15} color={cadran.accent} />
            </View>
            <Text style={styles.footText}>Tous tes flux sont arrivés à terme</Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: dash.surface, borderRadius: 8, borderWidth: 1, borderColor: dash.line,
    padding: 22, marginTop: 16,
  },
  head: { marginBottom: 16 },
  eyebrow: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.accent, textTransform: "uppercase", letterSpacing: 2.2 },
  title: { fontFamily: cadranFonts.serif, fontSize: 24, color: cadran.text, marginTop: 6 },

  legend: { flexDirection: "row", gap: 24, marginBottom: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 999 },
  dotHollow: { backgroundColor: "transparent", borderWidth: 1.5, borderColor: cadran.textFaint },
  legendLabel: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textSoft, letterSpacing: 0.3 },
  legendValue: { fontFamily: cadranFonts.bodySemibold, fontSize: 12, color: cadran.text, ...tnum },
  legendValueSoft: { color: cadran.textSoft },

  axis: { flexDirection: "row", justifyContent: "space-between", marginTop: 8, paddingHorizontal: 2 },
  axisLabel: { fontFamily: cadranFonts.mono, fontSize: 10, color: cadran.textFaint, letterSpacing: 0.3, ...tnum },

  footer: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: dash.lineSoft },
  footIcon: {
    width: 30, height: 30, borderRadius: 2, borderWidth: 1, borderColor: cadran.accentBorder,
    backgroundColor: dash.accentVeil, alignItems: "center", justifyContent: "center",
  },
  footText: { flex: 1, fontFamily: cadranFonts.body, fontSize: 13, color: cadran.textSoft, ...tnum },
  footStrong: { fontFamily: cadranFonts.bodySemibold, color: cadran.text },
});
