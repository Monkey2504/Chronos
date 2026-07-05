/**
 * Lightweight confetti burst — pure reanimated, no native dep, works on web.
 * Mount it to fire (e.g. {celebrate && <Confetti />}); unmount + remount to replay.
 */
import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

// Cadran register — phosphorescent green through-line, warm amber, ivory.
const COLORS = ["#7FE9C3", "#9CF0D4", "#D9A05B", "#ECEAE3", "#5FCBA8", "#E6C57C"];

function Piece({ index, width }: { index: number; width: number }) {
  const p = useSharedValue(0);
  const startX = React.useMemo(() => width / 2 + (Math.random() - 0.5) * width * 0.92, [width]);
  const drift = React.useMemo(() => (Math.random() - 0.5) * 180, []);
  const fall = React.useMemo(() => 380 + Math.random() * 380, []);
  const rot = React.useMemo(() => (Math.random() - 0.5) * 14, []);
  const delay = React.useMemo(() => Math.random() * 200, []);
  const size = React.useMemo(() => 7 + Math.random() * 7, []);
  const dur = React.useMemo(() => 1500 + Math.random() * 900, []);
  const color = COLORS[index % COLORS.length];

  React.useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: dur, easing: Easing.out(Easing.quad) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: p.value < 0.85 ? 1 : Math.max(0, (1 - p.value) / 0.15),
    transform: [
      { translateX: startX + drift * p.value },
      { translateY: -24 + fall * p.value },
      { rotate: `${rot * p.value}rad` },
    ],
  }));

  return (
    <Animated.View
      style={[
        { position: "absolute", top: 0, left: 0, width: size, height: size * 1.5, borderRadius: 2, backgroundColor: color },
        style,
      ]}
    />
  );
}

export function Confetti({ count = 38 }: { count?: number }) {
  const { width } = useWindowDimensions();
  const pieces = React.useMemo(() => Array.from({ length: count }), [count]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((_, i) => (
        <Piece key={i} index={i} width={width} />
      ))}
    </View>
  );
}
