/**
 * Brand marks. Shared DNA: a circle = time. Cerbère adds a keyhole (the vault);
 * Chronos turns the ring into a segmented dial that fills up (the schedule).
 *
 * `glow` adds a soft luminous halo behind the mark so the brand reads as a
 * light source on the dark-luxe landing (gold for Cerbère, copper for Chronos).
 */
import React from "react";
import Svg, { Circle, Defs, Line, Path, RadialGradient, Stop } from "react-native-svg";
import { colors, cadran } from "@/src/lib/theme";

/**
 * Cadran-register dial marks — green-on-ink, matching the landing's
 * CerbereDial / ChronosDial idiom. Used in the dashboard (ProductSwitch) so the
 * cross-world card reads in the same instrument world as the landing.
 */
export function CerbereDialMark({ size = 48, color = cadran.accent }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={60} r={56} stroke="rgba(236,234,227,0.12)" strokeWidth={1} />
      <Circle cx={60} cy={60} r={46} stroke="rgba(127,233,195,0.18)" strokeWidth={1} strokeDasharray="1 7.6" />
      <Path d="M60,16 A44,44 0 1 1 24,85.3" stroke={color} strokeWidth={1.8} fill="none" />
      <Line x1={60} y1={60} x2={24} y2={85.3} stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx={24} cy={85.3} r={9} fill="rgba(127,233,195,0.12)" />
      <Circle cx={24} cy={85.3} r={3.6} fill={color} />
      <Circle cx={60} cy={60} r={3.6} fill="#ECEAE3" />
    </Svg>
  );
}

export function ChronosDialMark({ size = 48, color = cadran.accent }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={60} r={56} stroke="rgba(236,234,227,0.12)" strokeWidth={1} />
      <Circle cx={60} cy={60} r={46} stroke="rgba(236,234,227,0.10)" strokeWidth={1} />
      <Path d="M60,16 A44,44 0 1 1 38,98.1" stroke={color} strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <Circle cx={60} cy={60} r={3.6} fill="#ECEAE3" />
    </Svg>
  );
}

export function CerbereMark({
  size = 28,
  color = colors.cerbere,
  glow,
}: {
  size?: number;
  color?: string;
  glow?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      {glow && (
        <Defs>
          <RadialGradient id="cerbGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={glow} stopOpacity={0.9} />
            <Stop offset="100%" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
      )}
      {glow && <Circle cx={16} cy={16} r={16} fill="url(#cerbGlow)" />}
      {/* rosso thread — the Florentine red contour */}
      <Circle cx={16} cy={16} r={15} stroke="#B11226" strokeWidth={1.6} />
      {/* outer seal ring */}
      <Circle cx={16} cy={16} r={13} stroke={color} strokeWidth={2.2} />
      {/* inner engraved ring — gives the "sealed coin" weight */}
      <Circle cx={16} cy={16} r={9.4} stroke={color} strokeWidth={1} opacity={0.45} />
      {/* keyhole: round bow + tapered stem, centred */}
      <Circle cx={16} cy={13.6} r={2.6} fill={color} />
      <Path d="M14.9 15.2 L13.95 20.4 H18.05 L17.1 15.2 Z" fill={color} />
    </Svg>
  );
}

export function ChronosMark({
  size = 28,
  color = colors.chronos,
  faint = colors.border,
  progress = 0.6,
  glow,
}: {
  size?: number;
  color?: string;
  faint?: string;
  progress?: number;
  glow?: string;
}) {
  const cx = 16, cy = 16, r = 13;
  // Progress arc sweeping clockwise from 12 o'clock — reads as a dial filling up.
  const p = Math.min(0.999, Math.max(0.001, progress));
  const a1 = -Math.PI / 2;
  const a2 = a1 + p * 2 * Math.PI;
  const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
  const x2 = cx + r * Math.cos(a2), y2 = cy + r * Math.sin(a2);
  const largeArc = p > 0.5 ? 1 : 0;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      {glow && (
        <Defs>
          <RadialGradient id="chronGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={glow} stopOpacity={0.9} />
            <Stop offset="100%" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
      )}
      {glow && <Circle cx={16} cy={16} r={16} fill="url(#chronGlow)" />}
      {/* full track */}
      <Circle cx={cx} cy={cy} r={r} stroke={faint} strokeWidth={2.4} />
      {/* filled portion */}
      <Path
        d={`M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`}
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
      {/* clock hand pointing at "now" */}
      <Line x1={cx} y1={cy} x2={cx + 6.5 * Math.cos(a2)} y2={cy + 6.5 * Math.sin(a2)} stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      <Circle cx={cx} cy={cy} r={2.2} fill={color} />
    </Svg>
  );
}

/**
 * BrandMark — the unified medallion ("Le Coffre & la Marée"): brass mechanical
 * dial on the left, marine tide + falling drop on the right, joined by a central
 * seam. `onDark` lightens the token edge/heart for placement on the ébène side.
 */
export function BrandMark({ size = 86, onDark = false }: { size?: number; onDark?: boolean }) {
  const edge = onDark ? "#F0E9DB" : "#1A1B1E";
  const heart = onDark ? "#F0E9DB" : "#1A130D";
  const teal = onDark ? "#4FA597" : "#2C6F66";
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      {/* token */}
      <Circle cx={50} cy={50} r={47} fill="#F2EEE6" stroke={edge} strokeOpacity={0.8} strokeWidth={1.4} />
      {/* LEFT — brass mechanical dial */}
      <Path d="M50,11 A39,39 0 0 0 50,89" stroke="#C8A24A" strokeWidth={1.6} strokeDasharray="0.6 5.2" strokeLinecap="round" />
      <Path d="M50,18 A32,32 0 0 0 50,82" stroke="#C8A24A" strokeWidth={1.4} />
      <Path d="M50,28 A22,22 0 0 0 50,72" stroke="#C8A24A" strokeOpacity={0.55} strokeWidth={1.2} />
      {/* RIGHT — marine tide waves */}
      <Path d="M50,18 A32,32 0 0 1 50,82" stroke={teal} strokeWidth={1.4} />
      <Path d="M50,28 A22,22 0 0 1 50,72" stroke={teal} strokeOpacity={0.7} strokeWidth={1.2} />
      <Path d="M50,37 A13,13 0 0 1 50,63" stroke={teal} strokeOpacity={0.45} strokeWidth={1.1} />
      {/* central seam */}
      <Line x1={50} y1={9} x2={50} y2={91} stroke={edge} strokeOpacity={0.22} strokeWidth={1} />
      {/* drop (right) */}
      <Path d="M62,44 C64,47 66,50 66,52.5 A4,4 0 0 1 58,52.5 C58,50 60,47 62,44 Z" fill={teal} />
      {/* gold bolt (left) */}
      <Circle cx={38} cy={50} r={3.2} fill="#C8A24A" />
      {/* heart */}
      <Circle cx={50} cy={50} r={6} fill={heart} />
    </Svg>
  );
}
