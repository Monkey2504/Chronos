/**
 * Public landing — "Le Cadran".
 *
 * A faithful reproduction of the owner's original single-page dark landing for
 * "Cerbère & Chronos": a time-locked savings instrument with two regimes —
 * Cerbère (a sealed vault released at an exact date) and Chronos (a continuous
 * release in equal slices). One unified dual-brand page, shown for BOTH products
 * regardless of EXPO_PUBLIC_PRODUCT (matches the source).
 *
 * Direction (from the source, do not embellish): near-black ink #0C0D10, a SINGLE
 * phosphorescent green accent #7FE9C3, amber #D9A05B reserved for sealed/locked
 * states only. Instrument Serif for titles & big numbers, Hanken Grotesk for
 * body/UI, IBM Plex Mono for data & uppercase labels. Hairline borders, generous
 * whitespace, 2px/3–4px radii.
 *
 * Animations (Reanimated, frozen under reduce-motion):
 *   - spin   : the dial hand, 360° / 24s linear.
 *   - riseIn : staggered hero entrance (opacity 0→1, translateY 20→0).
 *   - segGlow: the 7 Chronos day-segments lighting up in cascade, 9s loop.
 *
 * Prop contract: { isConnecting, connectError, onConnect, onDemo }.
 *
 * Performance: each live counter is an ISOLATED leaf component with its own tick,
 * so its 1s re-render never restarts the dial spin or the segGlow cascade.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop } from "react-native-svg";
import { cadran, cadranFonts } from "@/src/lib/theme";
import { useTick } from "@/src/hooks/use-tick";
import { SUPPORTED_NETWORKS, DEFAULT_NETWORK } from "@/src/lib/contracts";
import { WALLET } from "@/constants/testIds";
import { GasMeter } from "@/src/components/GasMeter";

const AnimatedG = Animated.createAnimatedComponent(G);

/* Max content width — sections stay full-bleed (backgrounds, hairlines, hero
 * dial), but their inner content is capped & centered so nothing is ever cut
 * off, however wide the viewport. Below ~1200px this is a no-op, so the beloved
 * "normal width" rendering (≤ ~1280px) is untouched. */
const CONTENT_MAX = 1180;

/* ----------------------------------------------------------------- *
 * Real Base addresses (from the BASE network config in contracts.ts) *
 * ----------------------------------------------------------------- */
const BASE = SUPPORTED_NETWORKS.find((n) => n.chainId === 8453)!;
const CHRONOS_ADDR = BASE.chronos;
const BASESCAN = `https://basescan.org/address/${CHRONOS_ADDR}`;
function shorten(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

/* ----------------------------------------------------------------- *
 * Reduced-motion hook — freeze every loop when the OS asks for calm. *
 * ----------------------------------------------------------------- */
function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => alive && setReduce(!!v));
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v) => setReduce(!!v));
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return reduce;
}

/* ----------------------------------------------------------------- *
 * Responsive section padding — 56px desktop, scaled down on mobile.  *
 * ----------------------------------------------------------------- */
function useSectionPad(width: number) {
  return width < 720 ? 22 : width < 980 ? 40 : 56;
}

/* ================================================================= *
 * AMBIENT GLOW — soft radial gradient glow backgrounds              *
 * ================================================================= */
function AmbientGlow({ size, color = "#7FE9C3", opacity = 0.08, id = "glowGrad" }: { size: number; color?: string; opacity?: number; id?: string }) {
  return (
    <View style={{ position: "absolute", pointerEvents: "none", zIndex: 0 }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={color} stopOpacity={opacity} />
            <Stop offset="100%" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/* ================================================================= *
 * riseIn — staggered hero entrance (opacity 0→1, translateY 20→0).  *
 * ================================================================= */
function RiseIn({
  delay,
  reduce,
  children,
  style,
}: {
  delay: number;
  reduce: boolean;
  children: React.ReactNode;
  style?: any;
}) {
  const t = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) {
      t.value = 1;
      return;
    }
    t.value = withDelay(
      delay,
      withTiming(1, { duration: 900, easing: Easing.bezier(0.2, 0.7, 0.2, 1) }),
    );
  }, [reduce]);
  const aStyle = useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [{ translateY: interpolate(t.value, [0, 1], [20, 0]) }],
  }));
  return <Animated.View style={[style, aStyle]}>{children}</Animated.View>;
}

/* ================================================================= *
 * THE HERO DIAL — giant background SVG, rotating hand (spin 24s).    *
 * Memo'd so it mounts once and never re-renders with the counters.  *
 * ================================================================= */
const HeroDial = React.memo(function HeroDial({ reduce, dim }: { reduce: boolean; dim: number }) {
  const spin = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    spin.value = withRepeat(withTiming(1, { duration: 120000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(spin);
  }, [reduce]);

  const handProps = useAnimatedProps(() => ({
    transform: `rotate(${spin.value * 360} 200 200)`,
  }));

  return (
    <Svg width={dim} height={dim} viewBox="0 0 400 400" pointerEvents="none">
      <Defs>
        <RadialGradient id="heroGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#7FE9C3" stopOpacity="0.12" />
          <Stop offset="100%" stopColor="#7FE9C3" stopOpacity="0" />
        </RadialGradient>
      </Defs>

      {/* radial green glow, inset ~8% */}
      <Circle cx={200} cy={200} r={184} fill="url(#heroGlow)" />

      {/* concentric circles */}
      <Circle cx={200} cy={200} r={196} fill="none" stroke="rgba(236,234,227,0.09)" strokeWidth={0.5} />
      <Circle
        cx={200}
        cy={200}
        r={170}
        fill="none"
        stroke="rgba(127,233,195,0.14)"
        strokeWidth={0.5}
        strokeDasharray="0.5 9"
      />
      <Circle cx={200} cy={200} r={150} fill="none" stroke="rgba(236,234,227,0.06)" strokeWidth={0.5} />

      {/* accent arc */}
      <Path
        d="M200,50 A150,150 0 1 1 70.1,275"
        fill="none"
        stroke="#7FE9C3"
        strokeWidth={1.5}
        strokeLinecap="round"
      />

      {/* lume marker at the arc end */}
      <Circle cx={70.1} cy={275} r={10} fill="rgba(127,233,195,0.16)" />
      <Circle cx={70.1} cy={275} r={4} fill="#7FE9C3" />

      {/* rotating hand */}
      <AnimatedG animatedProps={handProps}>
        <Line x1={200} y1={200} x2={200} y2={30} stroke="rgba(127,233,195,0.45)" strokeWidth={1} />
        <Circle cx={200} cy={30} r={3} fill="#7FE9C3" />
      </AnimatedG>

      {/* center dot */}
      <Circle cx={200} cy={200} r={4} fill="#ECEAE3" />
    </Svg>
  );
});

/* ================================================================= *
 * SMALL PRODUCT DIALS — 92px, in the "two complications" cards.     *
 * ================================================================= */
function CerbereDial() {
  return (
    <Svg width={92} height={92} viewBox="0 0 120 120">
      <Circle cx={60} cy={60} r={56} fill="none" stroke="rgba(236,234,227,0.10)" strokeWidth={1} />
      <Circle
        cx={60}
        cy={60}
        r={46}
        fill="none"
        stroke="rgba(127,233,195,0.16)"
        strokeWidth={1}
        strokeDasharray="1 7.6"
      />
      <Path d="M60,16 A44,44 0 1 1 24,85.3" fill="none" stroke="#7FE9C3" strokeWidth={1.6} />
      <Line x1={60} y1={60} x2={24} y2={85.3} stroke="#7FE9C3" strokeWidth={1.6} strokeLinecap="round" />
      <Circle cx={24} cy={85.3} r={9} fill="rgba(127,233,195,0.10)" />
      <Circle cx={24} cy={85.3} r={3.6} fill="#7FE9C3" />
      <Circle cx={60} cy={60} r={3.6} fill="#ECEAE3" />
    </Svg>
  );
}

function ChronosDial() {
  return (
    <Svg width={92} height={92} viewBox="0 0 120 120">
      <Circle cx={60} cy={60} r={56} fill="none" stroke="rgba(236,234,227,0.10)" strokeWidth={1} />
      <Circle cx={60} cy={60} r={46} fill="none" stroke="rgba(236,234,227,0.10)" strokeWidth={1} />
      <Path d="M60,16 A44,44 0 1 1 38,98.1" fill="none" stroke="#7FE9C3" strokeWidth={3} />
      <Circle cx={60} cy={60} r={3.6} fill="#ECEAE3" />
    </Svg>
  );
}

/* ================================================================= *
 * LIVE COUNTERS — isolated leaves, each with its own tick.          *
 * ================================================================= */
function pad(n: number) {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

// TODO(on-chain): replace with the real on-chain unlock timestamp for the
// signed-in coffer. Placeholder = now + (11d 14h 23m 42s), frozen at mount.
function usePlaceholderTarget(): number {
  const ref = useRef<number>(
    Math.floor(Date.now() / 1000) + 11 * 86400 + 14 * 3600 + 23 * 60 + 42,
  );
  return ref.current;
}

// TODO(on-chain): compute from the real stream. Placeholder = 1243.2 + elapsed*0.04.
function useVested(): string {
  const now = useTick(1000);
  const startRef = useRef<number>(Math.floor(Date.now() / 1000));
  const elapsed = now - startRef.current;
  const vested = 1243.2 + elapsed * 0.04;
  return useMemo(
    () => vested.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [Math.floor(vested * 100)],
  );
}

/** Inline live "vested €" for the Chronos card note. */
function VestedCardNote() {
  const v = useVested();
  return (
    <Text style={styles.cardNote}>
      déjà rendu, en direct : <Text style={styles.cardNoteStrong}>{v} €</Text> sur 3 000 €
    </Text>
  );
}

/** Inline live "vested €" for the app-panel Chronos row. */
function VestedAppRow() {
  const v = useVested();
  return <Text style={styles.appRowMono}>{v} € rendus sur 3 000 €</Text>;
}

/** Inline live vested ticker for the Chronos hero on the landing page. */
function HeroVestedTicker({ size, mobile }: { size: number; mobile?: boolean }) {
  const v = useVested();
  return (
    <View style={styles.cdBlock}>
      <Text style={styles.cdLabel}>CE QUI TE REVIENT, EN DIRECT</Text>
      <Text
        style={[styles.cdNumber, { fontSize: size, lineHeight: size * 0.95 }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
      >
        {v} €
      </Text>
      <Text style={styles.cdUnits} numberOfLines={1}>
        revenu lissé, seconde après seconde
      </Text>
    </View>
  );
}

/* ================================================================= *
 * BUTTONS                                                           *
 * ================================================================= */
function PrimaryButton({
  label,
  onPress,
  loading,
  big,
  testID,
  disabled,
}: {
  label: string;
  onPress?: () => void;
  loading?: boolean;
  big?: boolean;
  testID?: string;
  disabled?: boolean;
}) {
  const inert = loading || disabled;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={inert}
      onPress={onPress}
      style={({ hovered }: any) => [
        styles.primaryBtn,
        big && styles.primaryBtnBig,
        hovered && !inert && styles.primaryBtnHover,
        disabled && styles.primaryBtnDisabled,
      ]}
    >
      <Text style={styles.primaryLabel}>{loading ? "Connexion…" : label}</Text>
    </Pressable>
  );
}

function SecondaryButton({
  label,
  onPress,
  big,
  testID,
}: {
  label: string;
  onPress?: () => void;
  big?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ hovered }: any) => [
        styles.secondaryBtn,
        big && styles.secondaryBtnBig,
        hovered && styles.secondaryBtnHover,
      ]}
    >
      <Text style={styles.secondaryLabel}>{label}</Text>
    </Pressable>
  );
}

function NavLink({ label }: { label: string }) {
  return (
    <Pressable accessibilityRole="link">
      {({ hovered }: any) => (
        <Text style={[styles.navLink, hovered && styles.navLinkHover]}>{label}</Text>
      )}
    </Pressable>
  );
}

/* ================================================================= *
 * THE LANDING                                                       *
 * ================================================================= */
export function Landing({
  isConnecting,
  connectError,
  onConnect,
  onDemo,
  canConnect = true,
}: {
  isConnecting: boolean;
  connectError: string | null;
  onConnect: () => void;
  onDemo?: () => void;
  /** Optionnel : si false (connexion pas encore disponible), on atténue le
   *  bouton de connexion plutôt que de laisser cliquer dans le vide. */
  canConnect?: boolean;
}) {
  const reduce = useReduceMotion();
  const { width } = useWindowDimensions();
  const pad = useSectionPad(width);
  const narrow = width < 860;
  // Mobile pass: stronger break for copy-shortening + layout simplification.
  // Desktop (≥ 720px) is untouched by anything gated on `mobile`.
  const mobile = width < 720;

  const dialDim = Math.min(720, width * 0.92);
  // On mobile, cap the hero countdown harder so it never overflows the dial.
  const counterSize = mobile
    ? Math.max(48, Math.min(72, width * 0.155))
    : Math.max(56, Math.min(132, width * 0.09));
  const h1Size = Math.max(40, Math.min(76, width * 0.046));

  const openCode = () => Linking.openURL(BASESCAN).catch(() => {});

  return (
    <ScrollView
      style={styles.scrollRoot}
      contentContainerStyle={styles.page}
      showsVerticalScrollIndicator={false}
    >
      {/* ============================== HEADER ============================== */}
      <View style={[styles.header, { paddingHorizontal: pad }]}>
        <View style={styles.headerInner}>
          <View style={styles.brandLeft}>
            <Text style={styles.wordmark}>
              Chronos
            </Text>
            <Text style={styles.brandLabel}>LISSAGE DE REVENU · BASE</Text>
          </View>
          <View style={styles.nav}>
            {!narrow && <NavLink label="Lissage de trésorerie" />}
            {!narrow && <NavLink label="Garanties" />}
            <Pressable
              accessibilityRole="button"
              onPress={onConnect}
              style={({ hovered }: any) => [styles.headerCta, hovered && styles.headerCtaHover]}
            >
              <Text style={styles.headerCtaLabel}>Ouvrir l'app</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* =============================== HÉRO =============================== */}
      <View style={[styles.hero, { paddingHorizontal: pad }]}>
        {/* ambient glow under the dial */}
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: -dialDim * 0.46, left: "50%", transform: [{ translateX: -dialDim }], zIndex: 0 }}
        >
          <AmbientGlow size={dialDim * 2} opacity={0.14} id="heroAmbientGlow" />
        </View>

        {/* giant dial, behind content, raised */}
        <View
          pointerEvents="none"
          style={[styles.heroDialWrap, { width: dialDim, height: dialDim, marginLeft: -dialDim / 2, marginTop: -dialDim * 0.46 }]}
        >
          <HeroDial reduce={reduce} dim={dialDim} />
        </View>

        <View style={styles.heroContent}>
          <RiseIn delay={100} reduce={reduce}>
            <Text style={styles.eyebrow}>NI REPORTABLE · NI ANNULABLE · NI NÉGOCIABLE</Text>
          </RiseIn>

          <RiseIn delay={200} reduce={reduce} style={styles.heroItem}>
            <HeroVestedTicker size={counterSize} mobile={mobile} />
          </RiseIn>

          <RiseIn delay={300} reduce={reduce} style={styles.heroItem}>
            <Text style={[styles.h1, { fontSize: h1Size, lineHeight: h1Size * 1.0 }]}>
              Ton argent se libère{" "}
              <Text style={styles.h1Accent}>en continu.</Text>
            </Text>
          </RiseIn>

          {/* Sous-titre-bénéfice immédiat (règle des 5 s) — le « quoi » concret,
              avec le mot « de côté », juste sous le H1 poétique. */}
          <RiseIn delay={360} reduce={reduce} style={styles.heroItem}>
            <Text style={styles.heroBenefit}>
              Mets une somme de côté, elle te revient en flux programmé, jour après jour ou semaine après semaine.
            </Text>
          </RiseIn>

          <RiseIn delay={400} reduce={reduce} style={styles.heroItem}>
            <Text style={styles.heroPara}>
              {mobile
                ? "Tu déposes la somme. Elle se déverrouille progressivement. Fini les fins de mois à sec."
                : "Tu déposes une somme. Elle se débloque progressivement et de manière linéaire. Fini les fins de mois difficiles : ton argent est libéré à un rythme régulier."}
            </Text>
          </RiseIn>

          <RiseIn delay={500} reduce={reduce} style={[styles.heroItem, styles.heroActions]}>
            <PrimaryButton
              label="Lancer un flux"
              onPress={onConnect}
              loading={isConnecting}
              disabled={!canConnect}
              testID={WALLET.connectInjected}
            />
            <SecondaryButton label="Voir une démo" onPress={onDemo} testID="open-demo" />
          </RiseIn>

          {connectError ? (
            <RiseIn delay={520} reduce={reduce} style={styles.heroItem}>
              <Text style={styles.err}>{connectError}</Text>
            </RiseIn>
          ) : null}

          <RiseIn delay={500} reduce={reduce} style={styles.heroItem}>
            <Text style={styles.heroNote}>versement par défaut : 57,69 € / semaine ou 8,24 € / jour</Text>
          </RiseIn>
        </View>
      </View>

      {/* ===================== LES DEUX USAGES DE CHRONOS ===================== */}
      <View style={[styles.section, { paddingHorizontal: pad }, mobile && styles.sectionMobile, { position: "relative", overflow: "hidden" }]}>
        {/* Ambient soft glow behind cards */}
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: "15%", left: "50%", transform: [{ translateX: -width * 0.4 }], zIndex: 0 }}
        >
          <AmbientGlow size={width * 0.8} opacity={0.05} id="cardsAmbientGlow" />
        </View>

        <View style={[styles.contentInner, { zIndex: 1 }]}>
        <View style={[styles.sectionHead, narrow && styles.sectionHeadStack]}>
          <Text style={styles.h2}>Deux façons de lisser son budget</Text>
          <Text style={styles.headMono}>UN SEUL CONTRAT · DEUX USAGES</Text>
        </View>

        <View style={[styles.grid2, narrow && styles.grid1, mobile && styles.grid1Mobile]}>
          {/* ---- Lissage de salaire card ---- */}
          <Pressable
            onPress={onConnect}
            accessibilityRole="button"
            accessibilityLabel="Ouvrir Chronos — se connecter"
            style={narrow ? styles.cardCellStack : styles.cardCell}
          >
            {({ hovered }: any) => (
              <View style={[styles.card, mobile && styles.cardMobile, hovered && styles.cardHover]}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardName}>Lissage de salaire</Text>
                  <View style={styles.badgeAccent}>
                    <Text style={styles.badgeAccentText}>Pour soi-même</Text>
                  </View>
                </View>
                <View style={[styles.cardDialRow, mobile && styles.cardDialRowStack]}>
                  <ChronosDial />
                  <Text style={[styles.cardPara, mobile && styles.cardParaStack]}>
                    {mobile
                      ? "Lisse ton revenu pour éviter les fins de mois difficiles."
                      : "Lisse ton revenu pour éviter les fins de mois à sec. Reçois ton salaire, dépose-le dans le contrat et laisse-le se libérer par jour ou par semaine pour lisser ton train de vie."}
                  </Text>
                </View>
                <View style={styles.specTable}>
                  <View style={styles.specRow}>
                    <Text style={styles.specKey}>tu déposes</Text>
                    <Text style={styles.specVal}>3 000 € — le 1er du mois</Text>
                  </View>
                  <View style={[styles.specRow, styles.specRowDiv]}>
                    <Text style={styles.specKey}>cadence</Text>
                    <Text style={[styles.specVal, styles.specValAccent]}>Journalière — automatique</Text>
                  </View>
                  <View style={[styles.specRow, styles.specRowDiv]}>
                    <Text style={styles.specKey}>libération</Text>
                    <Text style={[styles.specVal, styles.specValAmber]}>100 € / jour de revenu</Text>
                  </View>
                </View>
                {!mobile && (
                  <Text style={styles.cardNote}>Zéro stress avant la paie suivante.</Text>
                )}
              </View>
            )}
          </Pressable>

          {/* ---- Argent de poche card ---- */}
          <Pressable
            onPress={onConnect}
            accessibilityRole="button"
            accessibilityLabel="Ouvrir Chronos pour un tiers — se connecter"
            style={narrow ? styles.cardCellStack : styles.cardCell}
          >
            {({ hovered }: any) => (
              <View style={[styles.card, mobile && styles.cardMobile, hovered && styles.cardHover]}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardName}>Argent de poche</Text>
                  <View style={styles.badgeAccent}>
                    <Text style={styles.badgeAccentText}>Bénéficiaire</Text>
                  </View>
                </View>
                <View style={[styles.cardDialRow, mobile && styles.cardDialRowStack]}>
                  <ChronosDial />
                  <Text style={[styles.cardPara, mobile && styles.cardParaStack]}>
                    {mobile
                      ? "Verse une somme qui se libère progressivement chez un enfant."
                      : "Alimente le compte d'un proche de manière progressive. Une fois lancé, le flux est garanti au destinataire, sans retour en arrière possible."}
                  </Text>
                </View>
                <View style={styles.segGrid}>
                  {["LUN", "MAR", "MER", "JEU", "VEN", "SAM", "DIM"].map((d, i) => (
                    <DaySegment key={d} day={d} reduce={reduce} index={i} />
                  ))}
                </View>
                <VestedCardNote />
              </View>
            )}
          </Pressable>
        </View>
        </View>
      </View>

      {/* ============================ GARANTIES ============================ */}
      <View style={[styles.garanties, { paddingHorizontal: pad }]}>
        <View style={styles.garantiesInner}>
        <View style={[styles.gridFilet, narrow && styles.gridFiletStack]}>
          <GuaranteeCell
            n="§ 01"
            title="Aucune fonction d'admin"
            body={
              mobile
                ? "Ni propriétaire, ni clé de secours, ni bouton pause."
                : "Le contrat n'a ni propriétaire, ni clé de secours, ni bouton pause. Nous avons les mêmes droits que toi : aucun."
            }
          />
          <GuaranteeCell
            n="§ 02"
            title="Code gravé, public"
            body={
              mobile ? (
                <>
                  Immuable, lisible par tous sur <Text style={styles.cellStrong}>Basescan</Text>.
                </>
              ) : (
                <>
                  Immuable une fois déployé : pas de mise à jour, pas de migration surprise. Chaque
                  ligne est lisible sur <Text style={styles.cellStrong}>Basescan</Text>.
                </>
              )
            }
          />
          <GuaranteeCell
            n="§ 03"
            title="L'heure fait loi"
            body={
              mobile
                ? "Avant l'échéance, le retrait échoue. Après, il ne dépend que de toi."
                : "Avant l'échéance, le retrait échoue — pour tout le monde, dans tous les cas. Après, il ne dépend que de toi."
            }
          />
        </View>
        <View style={[styles.garFooter, narrow && styles.garFooterStack]}>
          <Text style={styles.garContract}>
            CHRONOSSTREAM — {shorten(CHRONOS_ADDR)} · USDC NATIF SUR BASE
          </Text>
          <Pressable accessibilityRole="link" onPress={openCode}>
            {({ hovered }: any) => (
              <Text style={[styles.garLink, hovered && styles.garLinkHover]}>
                lire le code sur basescan ↗
              </Text>
            )}
          </Pressable>
        </View>
        </View>
      </View>

      {/* ============================== L'APP ============================== */}
      <View style={styles.appSection}>
        <View style={[styles.appSectionInner, narrow && styles.appSectionStack]}>
        <View style={[styles.appLeft, { paddingHorizontal: pad }, narrow && styles.appLeftNarrow]}>
          <Text style={styles.h2}>La lecture du cadran</Text>
          <Text style={styles.appPara}>
            {mobile
              ? "Tes échéances, leurs dates, un compte à rebours qui tient parole."
              : "Pas de cours, pas de courbes qui font peur, pas de jargon. Juste tes échéances, leurs dates, et un compte à rebours qui tient parole."}
          </Text>
          <View style={styles.appActions}>
            <PrimaryButton label="Ouvrir l'app" onPress={onConnect} loading={isConnecting} />
            <SecondaryButton label="Voir la démo" onPress={onDemo} />
          </View>
        </View>

        <View style={[styles.appPanel, narrow && styles.appPanelNarrow]}>
          {/* (a) Chronos active stream */}
          <View style={[styles.dlRow, mobile && styles.dlRowStack]}>
            <View style={[mobile && styles.dlHead]}>
              <View style={styles.chipAccent}>
                <Text style={styles.chipAccentText}>1ᵉʳ / JOUR</Text>
              </View>
              {mobile && <Text style={styles.dlSealed}>EN COURS</Text>}
            </View>
            <View style={[styles.dlBody, mobile && styles.dlBodyStack]}>
              <Text style={styles.dlTitle}>Argent de poche Léo — 10 € / jour</Text>
              <Text style={styles.appRowAccentMono}>8,24 € rendus sur 100 €</Text>
            </View>
            {!mobile && <Text style={styles.dlSealed}>EN COURS</Text>}
          </View>

          {/* (b) Chronos */}
          <View style={[styles.dlRow, mobile && styles.dlRowStack]}>
            <View style={[mobile && styles.dlHead]}>
              <View style={styles.chipAmber}>
                <Text style={styles.chipAmberText}>1ᵉʳ / SEM</Text>
              </View>
              {mobile && (
                <Pressable
                  accessibilityRole="button"
                  onPress={onConnect}
                  style={({ hovered }: any) => [
                    styles.dlBtn,
                    styles.dlBtnStack,
                    hovered && styles.dlBtnHover,
                  ]}
                >
                  <Text style={styles.dlBtnText}>RÉCUPÉRER 38 €</Text>
                </Pressable>
              )}
            </View>
            <View style={[styles.dlBody, mobile && styles.dlBodyStack]}>
              <Text style={styles.dlTitle}>Salaire lissé — 57,69 € / semaine</Text>
              <VestedAppRow />
            </View>
            {!mobile && (
              <Pressable
                accessibilityRole="button"
                onPress={onConnect}
                style={({ hovered }: any) => [styles.dlBtn, hovered && styles.dlBtnHover]}
              >
                <Text style={styles.dlBtnText}>RÉCUPÉRER 38 €</Text>
              </Pressable>
            )}
          </View>

          {/* (c) done */}
          <View style={[styles.dlRow, styles.dlRowDone, mobile && styles.dlRowStack]}>
            <View style={[mobile && styles.dlHead]}>
              <View style={styles.chipGrey}>
                <Text style={styles.chipGreyText}>02 / MAI 26</Text>
              </View>
              {mobile && <Text style={styles.dlCheck}>✓</Text>}
            </View>
            <View style={[styles.dlBody, mobile && styles.dlBodyStack]}>
              <Text style={styles.dlTitle}>Abonnement annuel — 50 €</Text>
              <Text style={styles.appRowMonoFaint}>terminé le 02.05.2026, 09:14</Text>
            </View>
            {!mobile && <Text style={styles.dlCheck}>✓</Text>}
          </View>

          <Text style={styles.appPanelNote}>LES COMPTEURS CI-DESSUS TOURNENT EN DIRECT</Text>
        </View>
        </View>
      </View>

      {/* ============================== FOOTER ============================== */}
      <View style={[styles.footer, { paddingHorizontal: pad }]}>
        <View style={styles.footerInner}>
        <View style={[styles.footTop, narrow && styles.footTopStack]}>
          <Text style={[styles.footWordmark, { fontSize: Math.max(44, Math.min(84, width * 0.055)) }]}>
            Chronos
          </Text>
          <Text style={styles.footMono}>MIT © MMXXVI — SANS ADMIN · SANS BACKDOOR · SANS EXCUSE</Text>
        </View>
        <View style={[styles.footBottom, narrow && styles.footBottomStack]}>
          <Text style={styles.footFine}>
            Pas un produit d'épargne réglementé. Pas de rendement. Juste une promesse tenue par du
            code.
          </Text>
          <Text style={styles.footFine}>base mainnet · base sepolia (test)</Text>
        </View>
        {!DEFAULT_NETWORK.isTestnet && (
          <View style={styles.riskLine}>
            <Text style={styles.riskNote}>
              Contrats non audités — argent réel sur Base. Utilise de petits montants, à tes risques.
            </Text>
          </View>
        )}
        </View>

        <GasMeter />
      </View>
    </ScrollView>
  );
}

/* The hero countdown — isolated leaf, sized by the responsive scale. */
function HeroCountdownInner({ size, mobile }: { size: number; mobile?: boolean }) {
  const now = useTick(1000);
  const target = usePlaceholderTarget();
  const remaining = Math.max(0, target - now);
  const days = Math.floor(remaining / 86400);
  const hours = Math.floor((remaining % 86400) / 3600);
  const mins = Math.floor((remaining % 3600) / 60);
  const secs = Math.floor(remaining % 60);
  const sep = <Text style={styles.cdSep}>{"  :  "}</Text>;
  return (
    <View style={styles.cdBlock}>
      <Text style={styles.cdLabel}>AVANT OUVERTURE DU COFFRE</Text>
      <Text
        style={[styles.cdNumber, { fontSize: size, lineHeight: size * 0.95 }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
      >
        {String(days)}
        {sep}
        {pad(hours)}
        {sep}
        {pad(mins)}
        {sep}
        {pad(secs)}
      </Text>
      <Text style={styles.cdUnits} numberOfLines={1}>
        {mobile ? "j · h · min · s" : "jours · h · min · s"}
      </Text>
    </View>
  );
}

/* A single Chronos day-segment, lighting up in cascade via segGlow. */
function DaySegment({ day, reduce, index }: { day: string; reduce: boolean; index: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) {
      t.value = 0.5;
      return;
    }
    // 9s loop, per-segment delay 0 → 6.6s step 1.1s.
    t.value = withDelay(
      index * 1100,
      withRepeat(withTiming(1, { duration: 9000, easing: Easing.linear }), -1, false),
    );
    return () => cancelAnimation(t);
  }, [reduce]);

  // Light up for a slice of the loop, then fade — a travelling pulse.
  const aStyle = useAnimatedStyle(() => {
    const lit = interpolate(t.value, [0, 0.05, 0.18, 0.4], [0, 1, 1, 0], "clamp");
    return {
      backgroundColor: `rgba(127,233,195,${0.1 * lit})`,
      borderColor: `rgba(${236 + (127 - 236) * lit},${234 + (233 - 234) * lit},${
        227 + (195 - 227) * lit
      },${0.1 + 0.32 * lit})`,
    };
  });

  return (
    <Animated.View style={[styles.seg, aStyle]}>
      <Text style={styles.segDay}>{day}</Text>
      <Text style={styles.segAmt}>57€</Text>
    </Animated.View>
  );
}

/* A single Garanties cell. */
function GuaranteeCell({
  n,
  title,
  body,
}: {
  n: string;
  title: string;
  body: React.ReactNode;
}) {
  return (
    <View style={styles.cell}>
      <Text style={styles.cellNum}>{n}</Text>
      <Text style={styles.cellTitle}>{title}</Text>
      <Text style={styles.cellBody}>{body}</Text>
    </View>
  );
}

/* ----------------------------------------------------------------- */

const web = (o: any) => (Platform.OS === "web" ? o : null);

const styles = StyleSheet.create({
  scrollRoot: { flex: 1, backgroundColor: cadran.bg },
  page: { backgroundColor: cadran.bg, width: "100%" },

  /* ---- header ---- */
  header: {
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: cadran.border,
  },
  headerInner: {
    width: "100%",
    maxWidth: CONTENT_MAX,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  brandLeft: { gap: 4 },
  wordmark: { fontFamily: cadranFonts.serif, fontSize: 24, color: cadran.text },
  amp: { color: cadran.accent },
  brandLabel: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    letterSpacing: 2.2,
    color: cadran.textSoft,
    textTransform: "uppercase",
  },
  nav: { flexDirection: "row", alignItems: "center", gap: 28 },
  navLink: { fontFamily: cadranFonts.body, fontSize: 14, color: cadran.textSoft },
  navLinkHover: { color: cadran.text },
  headerCta: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: cadran.accentBorderStrong,
    ...web({ transition: "background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease" }),
  },
  headerCtaHover: {
    backgroundColor: cadran.accentVeil,
    borderColor: cadran.accent,
    ...web({ boxShadow: "0 0 15px rgba(127, 233, 195, 0.2)" }),
  },
  headerCtaLabel: { fontFamily: cadranFonts.bodyMedium, fontSize: 14, color: cadran.accent },

  /* ---- hero ---- */
  hero: {
    position: "relative",
    overflow: "hidden",
    paddingTop: 84,
    paddingBottom: 96,
    borderBottomWidth: 1,
    borderBottomColor: cadran.border,
    alignItems: "center",
  },
  heroDialWrap: { position: "absolute", top: 0, left: "50%" },
  heroContent: { alignItems: "center", maxWidth: 720, width: "100%", gap: 22 },
  heroItem: { alignItems: "center", width: "100%" },

  eyebrow: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    letterSpacing: 2.6,
    color: cadran.accent,
    textAlign: "center",
    textTransform: "uppercase",
  },

  cdBlock: { alignItems: "center" },
  cdLabel: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    letterSpacing: 3,
    color: cadran.textSoft,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  cdNumber: {
    fontFamily: cadranFonts.serif,
    color: cadran.accent,
    letterSpacing: 1,
    textAlign: "center",
    ...web({ textShadow: "0 0 60px rgba(127,233,195,0.25)", fontVariantNumeric: "tabular-nums" }),
  },
  cdSep: { color: "rgba(127,233,195,0.45)", fontFamily: cadranFonts.serif },
  cdUnits: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    letterSpacing: 1.5,
    color: cadran.textSoft,
    marginTop: 8,
  },

  h1: {
    fontFamily: cadranFonts.serif,
    color: cadran.text,
    textAlign: "center",
    fontWeight: "400",
  },
  h1Accent: { fontFamily: cadranFonts.serifItalic, fontStyle: "italic", color: cadran.accent },

  heroBenefit: {
    fontFamily: cadranFonts.bodyMedium,
    fontSize: 19,
    lineHeight: 28,
    color: cadran.text,
    textAlign: "center",
    maxWidth: 560,
  },
  heroPara: {
    fontFamily: cadranFonts.body,
    fontSize: 17,
    lineHeight: 26,
    color: cadran.textSoft,
    textAlign: "center",
    maxWidth: 540,
  },
  heroActions: { flexDirection: "row", flexWrap: "wrap", gap: 14, justifyContent: "center" },
  heroNote: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    letterSpacing: 0.5,
    color: cadran.textFaint,
    textAlign: "center",
  },
  err: { fontFamily: cadranFonts.bodyMedium, fontSize: 13, color: cadran.amber, textAlign: "center" },

  /* ---- buttons ---- */
  primaryBtn: {
    backgroundColor: cadran.accent,
    paddingHorizontal: 30,
    paddingVertical: 16,
    borderRadius: 2,
    alignItems: "center",
    justifyContent: "center",
    ...web({ transition: "background-color 180ms ease, transform 180ms ease, box-shadow 180ms ease" }),
  },
  primaryBtnBig: {},
  primaryBtnHover: {
    backgroundColor: cadran.accentHover,
    ...web({
      transform: "translateY(-2px)",
      boxShadow: "0 6px 20px rgba(127, 233, 195, 0.35)",
    }),
  },
  primaryBtnDisabled: { opacity: 0.45, ...web({ cursor: "not-allowed" }) },
  primaryLabel: { fontFamily: cadranFonts.bodyBold, fontSize: 15, color: cadran.accentText },

  secondaryBtn: {
    paddingHorizontal: 30,
    paddingVertical: 16,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: cadran.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    ...web({ transition: "border-color 180ms ease, transform 180ms ease, box-shadow 180ms ease" }),
  },
  secondaryBtnBig: {},
  secondaryBtnHover: {
    borderColor: cadran.text,
    ...web({
      transform: "translateY(-2px)",
      boxShadow: "0 6px 20px rgba(236, 234, 227, 0.08)",
    }),
  },
  secondaryLabel: { fontFamily: cadranFonts.bodyMedium, fontSize: 15, color: cadran.text },

  /* ---- generic section ---- */
  section: {
    paddingTop: 80,
    paddingBottom: 88,
    borderBottomWidth: 1,
    borderBottomColor: cadran.border,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: 40,
    gap: 16,
  },
  contentInner: { width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" },
  sectionMobile: { paddingTop: 56, paddingBottom: 60 },
  sectionHeadStack: { flexDirection: "column", alignItems: "flex-start" },
  h2: { fontFamily: cadranFonts.serif, fontSize: 44, color: cadran.text, flexShrink: 1 },
  headMono: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    letterSpacing: 2,
    color: cadran.textFaint,
    textTransform: "uppercase",
  },

  /* ---- 2-col grid ---- */
  grid2: { flexDirection: "row", gap: 24 },
  grid1: { flexDirection: "column" },
  grid1Mobile: { gap: 18 },
  // Each card's Pressable is the flex child of the row — make it share the row
  // equally and allow shrink, so two cards always fit side by side (the inner
  // `card` keeps its own flex:1 to fill this cell).
  cardCell: { flex: 1, minWidth: 0 },
  cardCellStack: { alignSelf: "stretch" },

  card: {
    flex: 1,
    borderWidth: 1,
    borderColor: cadran.borderSoft,
    backgroundColor: "rgba(19, 21, 25, 0.72)",
    borderRadius: 4,
    padding: 36,
    gap: 26,
    ...web({
      cursor: "pointer",
      transition: "border-color 220ms ease, background-color 220ms ease, transform 220ms ease, box-shadow 220ms ease",
      backdropFilter: "blur(16px)",
    }),
  },
  cardMobile: { padding: 24, gap: 22 },
  cardHover: {
    borderColor: cadran.accent,
    backgroundColor: "rgba(23, 26, 31, 0.85)",
    ...web({
      transform: "translateY(-6px)",
      boxShadow: "0 12px 36px rgba(127, 233, 195, 0.12), 0 0 80px rgba(127, 233, 195, 0.05)",
    }),
  },
  cardTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  cardName: { fontFamily: cadranFonts.serif, fontSize: 30, color: cadran.text },
  badgeAccent: {
    borderWidth: 1,
    borderColor: cadran.accentBorderMid,
    borderRadius: 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeAccentText: {
    fontFamily: cadranFonts.mono,
    fontSize: 10,
    letterSpacing: 1,
    color: cadran.accent,
    textTransform: "uppercase",
  },
  cardDialRow: { flexDirection: "row", alignItems: "center", gap: 20 },
  cardDialRowStack: { flexDirection: "column", alignItems: "flex-start", gap: 16 },
  cardPara: { flex: 1, fontFamily: cadranFonts.body, fontSize: 16, lineHeight: 24, color: cadran.textSoft },
  cardParaStack: { flex: 0, alignSelf: "stretch" },

  specTable: { borderWidth: 1, borderColor: cadran.border, borderRadius: 3 },
  specRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  specRowDiv: { borderTopWidth: 1, borderTopColor: cadran.borderFaint },
  specKey: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    letterSpacing: 0.5,
    color: cadran.textSoft,
    textTransform: "uppercase",
  },
  specVal: { fontFamily: cadranFonts.bodyMedium, fontSize: 14, color: cadran.text, textAlign: "right" },
  specValAccent: { color: cadran.accent },
  specValAmber: { color: cadran.amber },

  cardNote: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textSoft, letterSpacing: 0.3 },
  cardNoteStrong: { color: cadran.text },

  /* ---- chronos day-segments ---- */
  segGrid: { flexDirection: "row", gap: 5 },
  seg: {
    flex: 1,
    borderWidth: 1,
    borderColor: cadran.border,
    borderRadius: 2,
    paddingVertical: 11,
    paddingHorizontal: 3,
    alignItems: "center",
    gap: 4,
  },
  segDay: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textSoft, letterSpacing: 0.8 },
  segAmt: { fontFamily: cadranFonts.serif, fontSize: 16, color: cadran.accent },

  /* ---- garanties ---- */
  garanties: {
    backgroundColor: cadran.bgDeep,
    paddingTop: 84,
    paddingBottom: 84,
    borderBottomWidth: 1,
    borderBottomColor: cadran.border,
  },
  garantiesInner: {
    width: "100%",
    maxWidth: CONTENT_MAX,
    alignSelf: "center",
    gap: 28,
  },
  gridFilet: {
    flexDirection: "row",
    gap: 1,
    backgroundColor: cadran.border,
    borderWidth: 1,
    borderColor: cadran.border,
    borderRadius: 4,
    overflow: "hidden",
  },
  gridFiletStack: { flexDirection: "column" },
  cell: { flex: 1, backgroundColor: cadran.bgDeep, paddingHorizontal: 30, paddingVertical: 34, gap: 14 },
  cellNum: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    letterSpacing: 1.5,
    color: cadran.accent,
    textTransform: "uppercase",
  },
  cellTitle: { fontFamily: cadranFonts.serif, fontSize: 24, color: cadran.text },
  cellBody: { fontFamily: cadranFonts.body, fontSize: 15, lineHeight: 23, color: cadran.textSoft },
  cellStrong: { color: cadran.text, fontFamily: cadranFonts.bodyMedium },

  garFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" },
  garFooterStack: { flexDirection: "column", alignItems: "flex-start" },
  garContract: { fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 0.5, color: cadran.textSoft, flexShrink: 1 },
  garLink: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    color: cadran.accent,
    letterSpacing: 0.5,
    ...web({ textDecorationLine: "underline" }),
    textDecorationLine: "underline",
  },
  garLinkHover: { color: cadran.accentHover },

  /* ---- l'app ---- */
  appSection: {
    borderBottomWidth: 1,
    borderBottomColor: cadran.border,
  },
  appSectionInner: {
    width: "100%",
    maxWidth: CONTENT_MAX,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
  },
  appSectionStack: { flexDirection: "column", alignItems: "stretch" },
  appLeft: { flex: 1, paddingVertical: 80, gap: 22 },
  appLeftNarrow: { paddingVertical: 56 },
  appPara: { fontFamily: cadranFonts.body, fontSize: 17, lineHeight: 26, color: cadran.textSoft, maxWidth: 460 },
  appActions: { flexDirection: "row", flexWrap: "wrap", gap: 14 },

  appPanel: {
    flex: 1.1,
    backgroundColor: cadran.app,
    borderLeftWidth: 1,
    borderLeftColor: cadran.border,
    padding: 52,
    gap: 12,
    alignSelf: "stretch",
    justifyContent: "center",
  },
  appPanelNarrow: { borderLeftWidth: 0, borderTopWidth: 1, borderTopColor: cadran.border, padding: 28 },

  dlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderWidth: 1,
    borderColor: cadran.border,
    borderRadius: 3,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  dlRowDone: { opacity: 0.6, backgroundColor: cadran.disabled },
  // Mobile: stack the row so the body never gets crushed into a tiny column.
  dlRowStack: { flexDirection: "column", alignItems: "flex-start", gap: 12, paddingVertical: 18 },
  dlHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    alignSelf: "stretch",
    gap: 12,
  },
  dlBtnStack: { alignSelf: "flex-start", paddingHorizontal: 16, paddingVertical: 11 },
  chipAccent: {
    backgroundColor: cadran.accentVeil,
    borderRadius: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    minWidth: 64,
  },
  chipAccentText: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.accent, letterSpacing: 0.5, textAlign: "center" },
  chipAmber: {
    backgroundColor: "rgba(217,160,91,0.12)",
    borderRadius: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    minWidth: 64,
  },
  chipAmberText: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.amber, letterSpacing: 0.5, textAlign: "center" },
  chipGrey: {
    backgroundColor: "rgba(236,234,227,0.06)",
    borderRadius: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    minWidth: 64,
  },
  chipGreyText: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textSoft, letterSpacing: 0.5, textAlign: "center" },

  dlBody: { flex: 1, gap: 5 },
  dlBodyStack: { flex: 0, alignSelf: "stretch" },
  dlTitle: { fontFamily: cadranFonts.bodyMedium, fontSize: 14, color: cadran.text },
  appRowMono: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textSoft, letterSpacing: 0.3 },
  appRowMonoFaint: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textSoft, letterSpacing: 0.3 },
  appRowAccentMono: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.accent, letterSpacing: 0.5 },
  dlSealed: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.amber, letterSpacing: 1 },
  dlCheck: { fontFamily: cadranFonts.body, fontSize: 16, color: cadran.accent },
  dlBtn: {
    borderWidth: 1,
    borderColor: cadran.accentBorderStrong,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...web({ transition: "background-color 160ms ease" }),
  },
  dlBtnHover: { backgroundColor: cadran.accentVeil },
  dlBtnText: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.accent, letterSpacing: 0.5 },
  appPanelNote: {
    fontFamily: cadranFonts.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    color: cadran.textSoft,
    textAlign: "center",
    textTransform: "uppercase",
    marginTop: 8,
  },

  /* ---- footer ---- */
  footer: { paddingVertical: 56 },
  footerInner: {
    width: "100%",
    maxWidth: CONTENT_MAX,
    alignSelf: "center",
    gap: 28,
  },
  footTop: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 20, flexWrap: "wrap" },
  footTopStack: { flexDirection: "column", alignItems: "flex-start" },
  footWordmark: { fontFamily: cadranFonts.serif, color: cadran.text },
  footMono: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    letterSpacing: 1.6,
    color: cadran.textSoft,
    textTransform: "uppercase",
  },
  footBottom: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 20,
    borderTopWidth: 1,
    borderTopColor: cadran.border,
    paddingTop: 18,
    flexWrap: "wrap",
  },
  footBottomStack: { flexDirection: "column" },
  footFine: { fontFamily: cadranFonts.mono, fontSize: 11, lineHeight: 18, color: cadran.textSoft, maxWidth: 460 },

  /* ---- discreet "non audité" reminder (mainnet only) — une hairline sobre ---- */
  riskLine: { borderTopWidth: 1, borderTopColor: cadran.border, paddingTop: 16 },
  riskNote: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    lineHeight: 18,
    letterSpacing: 0.3,
    color: cadran.textSoft,
  },
});
