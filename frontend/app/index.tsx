import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useWallet } from "@/src/lib/wallet";
import { useStreams, aggregateStreams } from "@/src/hooks/use-streams";
import { demoStr } from "@/src/lib/demo";
import { useTick } from "@/src/hooks/use-tick";
import { ERC20_ABI, DEFAULT_NETWORK, isNetworkConfigured } from "@/src/lib/contracts";
import { PRODUCT_NAME } from "@/src/lib/product";
import { WALLET, STREAMS } from "@/constants/testIds";
import { cadran, cadranFonts, dash } from "@/src/lib/theme";
import { formatAmount, shortAddress } from "@/src/lib/format";
import { Button } from "@/src/components/Button";
import { Icon } from "@/src/components/Icon";
import { StreamCard } from "@/src/components/StreamCard";
import { StreamFlowChart } from "@/src/components/StreamFlowChart";
import { CreateStreamModal } from "@/src/components/CreateStreamModal";
import { Landing } from "@/src/components/LandingCadran";
import { TrustBand } from "@/src/components/TrustBand";
import { GasMeter } from "@/src/components/GasMeter";
import { RiskBanner } from "@/src/components/RiskBanner";

const web = (o: any) => (Platform.OS === "web" ? o : null);

export default function HomeScreen() {
  const {
    account, isConnecting, connectError, connect, disconnect,
    ensureChain, walletClient, publicClient, network, unsupportedChain, identity, canConnect,
  } = useWallet();
  const strHook = useStreams();
  const tick = useTick(1000);

  const [demo, setDemo] = useState(false);
  useEffect(() => {
    if (typeof window !== "undefined" && /[?&]demo=1/.test(window.location.search)) setDemo(true);
  }, []);
  const demoData = useMemo(() => ({ str: demoStr() }), []);
  const str = demo ? demoData.str : strHook;

  const [createStreamOpen, setCreateStreamOpen] = useState(false);
  // Screenshot-only: `?demo=1&modal=create` opens the create sheet for capture.
  // Purely presentational; the sheet's submit still requires a real wallet.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!/[?&]modal=create/.test(window.location.search)) return;
    const t = setTimeout(() => setCreateStreamOpen(true), 300);
    return () => clearTimeout(t);
  }, []);

  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showTechDetails, setShowTechDetails] = useState(false);
  // Retour à l'accueil depuis l'app, SANS se déconnecter (on garde la session).
  const [showLanding, setShowLanding] = useState(false);
  const [faucetLoading, setFaucetLoading] = useState(false);

  // Libellé humain de la pilule compte — prénom/email Privy, jamais l'adresse 0x.
  // Retombe sur un mot neutre (« Ton espace ») si l'identité n'est pas connue.
  const accountLabel = demo
    ? "MODE DÉMO"
    : identity?.name?.split(" ")[0] || identity?.email || "Ton espace";
  const avatarLetter = demo
    ? "D"
    : identity?.name?.slice(0, 1).toUpperCase() || identity?.email?.slice(0, 1).toUpperCase() || "T";
  const profileName = demo
    ? "Visiteur Démo"
    : identity?.name || identity?.email || "Utilisateur Anonyme";
  const profileSub = demo
    ? "Fonds simulés"
    : identity?.email || (account ? `${account.slice(0, 6)}…${account.slice(-4)}` : "Espace connecté");
  const [actionError, setActionError] = useState<string | null>(null);

  const reportError = (e: any, fallback: string) => {
    const msg = e?.shortMessage || e?.message || "";
    if (/rejected|denied|user rejected/i.test(msg)) return; // user cancelled → no noise
    setActionError(msg.split("\n")[0] || fallback);
  };

  const onRefresh = useCallback(async () => {
    await str.refetch();
  }, [str.refetch]);

  const streamAgg = useMemo(() => aggregateStreams(str.streams, tick), [str.streams, tick]);

  // When a connected wallet lands on the wrong chain, switch it back silently —
  // the user never chose a "network", so we never ask them about one.
  useEffect(() => {
    if (!demo && account && unsupportedChain) {
      ensureChain(DEFAULT_NETWORK.chainId).catch(() => {});
    }
  }, [demo, account, unsupportedChain, ensureChain]);

  // -------- Gating --------

  if ((!account && !demo) || showLanding) {
    return (
      <Landing
        isConnecting={isConnecting}
        connectError={connectError}
        // Déjà connecté / en démo → le bouton ramène simplement dans l'app
        // (pas de nouvelle connexion). Sinon, vraie connexion.
        onConnect={() => (account || demo ? setShowLanding(false) : connect())}
        onDemo={() => (account || demo ? setShowLanding(false) : setDemo(true))}
        canConnect={canConnect !== false}
      />
    );
  }

  // Wrong chain → we're already switching it back (effect above). Show a calm
  // "preparing your space" state, no jargon, with a gentle manual retry.
  if (!demo && unsupportedChain) {
    return (
      <SafeAreaView style={styles.screen}>
        <LinearGradient colors={dash.bgGrad} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={styles.centerPad}>
          <View style={styles.setupCard}>
            <ActivityIndicator size="small" color={cadran.accent} />
            <Text style={[styles.setupTitle, { marginTop: 16 }]}>On prépare ton espace…</Text>
            <Text style={styles.setupBody}>Encore un instant.</Text>
            <Button title="Réessayer" onPress={() => ensureChain(DEFAULT_NETWORK.chainId)} style={{ marginTop: 16 }} />
            <Button title="Se déconnecter" variant="ghost" onPress={disconnect} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // Contracts not wired for this network yet → friendly "coming soon", never the
  // env-var names. The deploy detail stays in the console for us.
  if (!demo && !isNetworkConfigured(network)) {
    if (typeof console !== "undefined") {
      console.warn(
        `[config] ${network.name}: missing contract addresses ` +
          `(EXPO_PUBLIC_CHRONOS/USDC_ADDRESS for chain ${network.chainId}).`,
      );
    }
    return (
      <SafeAreaView style={styles.screen}>
        <LinearGradient colors={dash.bgGrad} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={styles.centerPad}>
          <View style={styles.setupCard}>
            <View style={styles.setupIcon}>
              <Icon name="clock" size={28} color={cadran.accent} />
            </View>
            <Text style={styles.setupTitle}>{PRODUCT_NAME} arrive très bientôt</Text>
            <Text style={styles.setupBody}>
              Reviens d'ici peu.
            </Text>
            <Button title="Se déconnecter" variant="ghost" onPress={disconnect} style={{ marginTop: 16 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // -------- Actions --------

  const requestFaucet = async () => {
    if (!account || !walletClient) return;
    setActionError(null);
    try {
      setFaucetLoading(true);
      const hash = await walletClient.writeContract({
        address: network.usdc, abi: ERC20_ABI, functionName: "mint",
        args: [account, 1000n * 10n ** 6n], chain: null, account,
      });
      await publicClient.waitForTransactionReceipt({ hash });
      await str.refetch();
    } catch (e) {
      reportError(e, "Impossible de créditer ton compte de test. Réessaie.");
    } finally {
      setFaucetLoading(false);
      setShowAccountMenu(false);
    }
  };

  const loading = str.loading;

  // -------- Dashboard --------

  return (
    <SafeAreaView style={styles.screen}>
      <LinearGradient
        colors={dash.bgGrad}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {/* MODE DÉMO — teinte ambre persistante sur tout le canvas (liseré + voile),
          pour ne jamais confondre la démo avec le réel. */}
      {demo && (
        <>
          <View style={styles.demoFrame} pointerEvents="none" />
          <LinearGradient
            colors={["rgba(217,160,91,0.10)", "rgba(217,160,91,0.00)"]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.demoVeil}
            pointerEvents="none"
          />
        </>
      )}
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={Platform.OS !== "web" ? <RefreshControl refreshing={loading} onRefresh={onRefresh} tintColor={cadran.textSoft} /> : undefined}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          {/* Bouton « Accueil » explicite — bordure comme les autres contrôles. */}
          <Pressable
            onPress={() => { setShowLanding(true); setShowAccountMenu(false); }}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Revenir à l'accueil"
            style={({ pressed, hovered }: any) => [styles.homeBtn, hovered && styles.homeBtnHover, pressed && { opacity: 0.6 }]}
          >
            <Icon name="arrow-left" size={15} color={cadran.textSoft} />
            <Text style={styles.homeBtnText}>Accueil</Text>
          </Pressable>

          <View style={[styles.headerRight, { position: "relative" }]}>
            <Pressable
              onPress={() => { setShowAccountMenu((v) => !v); setShowTechDetails(false); }}
              testID={WALLET.accountPill}
              style={({ pressed, hovered }: any) => [styles.accountPill, demo && styles.accountPillDemo, hovered && styles.accountPillHover, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel={demo ? "Mode démo — ouvrir le menu du compte" : "Compte — ouvrir le menu"}
            >
              <View style={[styles.accountDot, { backgroundColor: demo ? cadran.amber : network.isTestnet ? cadran.amber : cadran.accent }]} />
              <Text style={[styles.accountText, demo && { color: cadran.amber }]} numberOfLines={1}>{accountLabel}</Text>
            </Pressable>

            {showAccountMenu && (
              <View style={styles.menuCard}>
                <View style={styles.menuHeader}>
                  <View style={styles.menuAvatar}>
                    <Text style={styles.menuAvatarText}>{avatarLetter}</Text>
                  </View>
                  <View style={styles.menuProfileInfo}>
                    <Text style={styles.menuProfileName} numberOfLines={1}>{profileName}</Text>
                    <Text style={styles.menuProfileSub} numberOfLines={1}>{profileSub}</Text>
                  </View>
                </View>
                <View style={styles.menuSeparator} />

                {demo ? (
                  <Pressable
                    onPress={() => { setDemo(false); setShowAccountMenu(false); }}
                    style={({ pressed, hovered }: any) => [styles.menuItem, hovered && styles.menuItemHover, pressed && { opacity: 0.6 }]}
                  >
                    <Icon name="x-circle" size={14} color={cadran.amber} style={{ marginRight: 10 }} />
                    <Text style={styles.menuText}>Quitter la démo</Text>
                  </Pressable>
                ) : (
                  <>
                    {network.isTestnet && (
                      <Pressable
                        onPress={requestFaucet}
                        style={({ pressed, hovered }: any) => [styles.menuItem, hovered && styles.menuItemHover, pressed && { opacity: 0.6 }]}
                        disabled={faucetLoading}
                        testID={WALLET.faucet}
                      >
                        <Icon name="plus-circle" size={14} color={cadran.accent} style={{ marginRight: 10 }} />
                        <Text style={styles.menuText}>{faucetLoading ? "Réception en cours…" : "Recevoir 1 000 € de test"}</Text>
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() => setShowTechDetails((v) => !v)}
                      style={({ pressed, hovered }: any) => [styles.menuItem, hovered && styles.menuItemHover, pressed && { opacity: 0.6 }]}
                      accessibilityRole="button"
                      accessibilityLabel="Détails techniques"
                    >
                      <Icon name="settings" size={14} color={cadran.textSoft} style={{ marginRight: 10 }} />
                      <Text style={styles.menuText}>Détails techniques</Text>
                      <Icon name={showTechDetails ? "chevron-down" : "chevron-right"} size={11} color={cadran.textFaint} style={{ marginLeft: "auto" }} />
                    </Pressable>
                    {showTechDetails && (
                      <View style={styles.techBlock}>
                        <Text style={styles.techRow}>Réseau : {network.shortName}</Text>
                        <Text style={styles.techRow} numberOfLines={1}>Adresse : {shortAddress(account)}</Text>
                      </View>
                    )}
                    <Pressable
                      onPress={disconnect}
                      style={({ pressed, hovered }: any) => [styles.menuItem, hovered && styles.menuItemHover, pressed && { opacity: 0.6 }]}
                      testID={WALLET.disconnect}
                    >
                      <Icon name="log-out" size={14} color={cadran.amber} style={{ marginRight: 10 }} />
                      <Text style={[styles.menuText, { color: cadran.amber }]}>Se déconnecter</Text>
                    </Pressable>
                  </>
                )}
              </View>
            )}

            <Pressable
              onPress={onRefresh}
              hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
              accessibilityRole="button"
              accessibilityLabel="Actualiser"
              style={({ pressed, hovered }: any) => [styles.refreshBtn, hovered && styles.refreshBtnHover, pressed && { opacity: 0.6 }]}
            >
              {loading ? <ActivityIndicator size="small" color={cadran.textSoft} /> : <Icon name="refresh-cw" size={18} color={cadran.textSoft} />}
            </Pressable>
          </View>
        </View>

        {/* Avertissement « non audité » — persistant, en haut, sous le header.
            En démo : variante calme « argent fictif » (jamais masqué — l'écran
            le plus rassurant ne doit pas cacher le repère). */}
        {demo ? <RiskBanner isTestnet demo /> : <RiskBanner isTestnet={network.isTestnet} />}

        {actionError && (
          <Pressable
            onPress={() => setActionError(null)}
            style={styles.errorBanner}
            accessibilityRole="button"
            accessibilityLabel="Fermer le message"
          >
            <Icon name="alert-circle" size={15} color={cadran.amber} />
            <Text style={styles.errorBannerText}>{actionError}</Text>
            <Icon name="x" size={15} color={cadran.textFaint} />
          </Pressable>
        )}

        <ChronosTab
          str={str}
          agg={streamAgg}
          now={tick}
          onCreate={() => (demo ? setActionError("Démo — connecte-toi pour agir.") : setCreateStreamOpen(true))}
          onChanged={str.refetch}
        />

        {/* Confiance — repères de sécurité visibles, langage humain. */}
        <View style={{ marginTop: 48 }}>
          <TrustBand variant="full" />
        </View>

        <Text style={styles.legal}>
          Contrats immuables, sans administrateur. Personne ne peut détourner un flux, pas même nous.
        </Text>

        <GasMeter />
      </ScrollView>

      <CreateStreamModal visible={createStreamOpen} onClose={() => setCreateStreamOpen(false)} onCreated={str.refetch} />
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------- Chronos tab
// The SALARY. Lighter, airier, cadenced. NO grand countdown — money that comes
// back a little each day/week. The hero leads with the day/week rhythm and a
// live "ce qui te revient" counter; the flow chart carries the through-line.

function ChronosTab({
  str, agg, now, onCreate, onChanged,
}: {
  str: ReturnType<typeof useStreams>;
  agg: { locked: bigint; claimableNow: bigint; withdrawn: bigint };
  now: number;
  onCreate: () => void;
  onChanged: () => void;
}) {
  const sentStreams = useMemo(() => {
    return str.streams.filter((s) => s.role === "funder")
      .sort((a, b) => {
        if (a.closed !== b.closed) return a.closed ? 1 : -1;
        return b.createdAt - a.createdAt;
      });
  }, [str.streams]);

  const receivedStreams = useMemo(() => {
    return str.streams.filter((s) => s.role === "beneficiary")
      .sort((a, b) => {
        if (a.closed !== b.closed) return a.closed ? 1 : -1;
        return b.createdAt - a.createdAt;
      });
  }, [str.streams]);

  const receivedOrSelfStreams = useMemo(() => {
    return str.streams.filter(s => {
      const isSelfStream = s.role === "funder" && s.recipient.toLowerCase() === s.creator?.toLowerCase();
      const isReceivedStream = s.role === "beneficiary";
      return isSelfStream || isReceivedStream;
    });
  }, [str.streams]);

  const activeReceivedCount = receivedOrSelfStreams.filter(s => !s.closed).length;
  const total = agg.locked + agg.claimableNow;
  // Today's slot in the LUN→DIM cadence strip (Mon=0 … Sun=6).
  const todayIdx = (new Date().getDay() + 6) % 7;
  const DAYS = ["LUN", "MAR", "MER", "JEU", "VEN", "SAM", "DIM"];
  // Mobile : on compresse le héros pour faire remonter la courbe (le vrai « aha »).
  const { width } = useWindowDimensions();
  const mobile = width < 600;

  return (
    <>
      {/* HERO — the tide. Airy plate, leading with cadence, not a countdown. */}
      <View style={styles.kHero}>
        <View style={styles.kHeroTopRow}>
          <Text style={styles.eyebrowAccent}>LA MARÉE · LIBÉRATION CONTINUE</Text>
        </View>

        <Text style={styles.kHeroLabel}>CE QUI TE REVIENT, EN CONTINU</Text>
        <View style={styles.kHeroAmountRow}>
          <Text style={styles.kHeroAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{formatAmount(total)}</Text>
          <Text style={styles.kHeroUnit}>€</Text>
        </View>

        {/* Cadence strip LUN→DIM — the day rhythm, today lit in accent.
            Mobile : version compacte (plus basse) + micro-label « aujourd'hui »
            sous la pastille active pour la désambiguïser. */}
        <View style={[styles.kSegRow, mobile && styles.kSegRowMobile]}>
          {DAYS.map((d, i) => (
            <View key={d} style={[styles.kSeg, mobile && styles.kSegMobile, i === todayIdx && styles.kSegToday]}>
              <Text style={[styles.kSegDay, i === todayIdx && styles.kSegDayToday]}>{d}</Text>
              <View style={[styles.kSegDot, i <= todayIdx && styles.kSegDotPast, i === todayIdx && styles.kSegDotToday]} />
            </View>
          ))}
        </View>
        {/* Légende « aujourd'hui » — désambiguïse la pastille active de la frise
            (jamais clippée : une ligne pleine largeur sous la frise). */}
        <View style={styles.kTodayCaptionRow}>
          <View style={[styles.kSegDot, styles.kSegDotToday]} />
          <Text style={styles.kTodayCaption}>aujourd'hui — {DAYS[todayIdx]}</Text>
        </View>

        <View style={[styles.kBreakdown, mobile && styles.kBreakdownMobile]}>
          <View style={styles.kStat}>
            <Text style={styles.kStatLabel}>À VENIR</Text>
            <Text style={styles.kStatValue}>{formatAmount(agg.locked)} €</Text>
          </View>
          <View style={styles.kStatDivider} />
          <View style={styles.kStat}>
            <Text style={styles.kStatLabel}>À RÉCUPÉRER</Text>
            <Text style={[styles.kStatValue, agg.claimableNow > 0n && styles.kStatValueAccent]}>{formatAmount(agg.claimableNow)} €</Text>
          </View>
        </View>

        {/* Sur mobile, on retire la ligne de réassurance du héros pour faire
            remonter la courbe ; on la garde sur écran large. */}
        {!mobile && (
          <View style={styles.kReassure}>
            <Icon name="trending-up" size={12} color={cadran.accent} />
            <Text style={styles.kReassureText}>Un peu chaque jour. Au rythme prévu.</Text>
          </View>
        )}
      </View>

      {/* Flagship vesting viz — the heart of Chronos. */}
      {activeReceivedCount > 0 && <StreamFlowChart streams={receivedOrSelfStreams} now={now} />}

      <Button title="Lancer un nouveau flux" onPress={onCreate} style={{ marginTop: 20 }} testID={STREAMS.openCreate} />

      {str.streams.length === 0 && (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <Icon name="trending-up" size={26} color={cadran.accent} />
          </View>
          <Text style={styles.emptyTitle}>Aucun flux encore</Text>
          <Text style={styles.emptyBody}>Dépose une somme, débloquée un peu chaque jour.</Text>
        </View>
      )}

      {receivedStreams.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Flux reçus ({receivedStreams.filter(s => !s.closed).length} en cours)</Text>
          {receivedStreams.map((s) => (
            <StreamCard key={`${s.role}-${s.id}`} stream={s} onChanged={onChanged} />
          ))}
        </>
      )}

      {sentStreams.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Flux créés ({sentStreams.filter(s => !s.closed).length} en cours)</Text>
          {sentStreams.map((s) => (
            <StreamCard key={`${s.role}-${s.id}`} stream={s} onChanged={onChanged} />
          ))}
        </>
      )}
    </>
  );
}

/** Compact "24.12.2026" date for the engraved Cerbère target line. */
function formatDateShort(ts: number): string {
  const d = new Date(ts * 1000);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${d.getFullYear()}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: dash.bg },
  scroll: { padding: 22, paddingBottom: 56, maxWidth: 600, width: "100%", alignSelf: "center" },

  /* ---- mode démo : liseré + voile ambre persistants ---- */
  demoFrame: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 2, borderColor: "rgba(217,160,91,0.40)",
  },
  demoVeil: { position: "absolute", top: 0, left: 0, right: 0, height: 140 },
  centerPad: { flex: 1, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },

  /* ---- setup / coming-soon states ---- */
  setupCard: {
    backgroundColor: dash.surface, padding: 28, borderRadius: 4, maxWidth: 420, width: "100%",
    alignItems: "center", borderWidth: 1, borderColor: dash.line,
  },
  setupIcon: {
    width: 60, height: 60, borderRadius: 4, backgroundColor: dash.accentVeil,
    borderWidth: 1, borderColor: cadran.accentBorder, alignItems: "center", justifyContent: "center", marginBottom: 18,
  },
  setupTitle: { fontFamily: cadranFonts.serif, fontSize: 26, color: cadran.text, textAlign: "center" },
  setupBody: { fontFamily: cadranFonts.body, fontSize: 14, color: cadran.textSoft, marginTop: 8, lineHeight: 21, textAlign: "center" },

  /* ---- header ---- */
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 22, gap: 10 },
  homeBtn: {
    flexShrink: 0, flexDirection: "row", alignItems: "center", gap: 7,
    paddingHorizontal: 12, paddingVertical: 9, borderRadius: 2, borderWidth: 1, borderColor: dash.line,
    ...web({ cursor: "pointer", transition: "border-color 160ms ease" }),
  },
  homeBtnHover: { borderColor: dash.lineStrong },
  homeBtnText: { fontFamily: cadranFonts.bodyMedium, fontSize: 13, color: cadran.text },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  accountPill: {
    flexDirection: "row", alignItems: "center", backgroundColor: dash.surface,
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 2, borderWidth: 1, borderColor: dash.line,
    ...web({ transition: "border-color 160ms ease" }),
  },
  accountPillHover: { borderColor: dash.lineStrong },
  accountPillDemo: { borderColor: "rgba(217,160,91,0.45)", backgroundColor: "rgba(217,160,91,0.06)" },
  accountDot: { width: 7, height: 7, borderRadius: 4, marginRight: 9 },
  accountText: { flexShrink: 1, maxWidth: 220, fontFamily: cadranFonts.mono, fontSize: 12, color: cadran.text, letterSpacing: 0.5 },
  refreshBtn: {
    width: 44, height: 44, alignItems: "center", justifyContent: "center",
    borderRadius: 2, borderWidth: 1, borderColor: dash.line,
    ...web({ transition: "border-color 160ms ease" }),
  },
  refreshBtnHover: { borderColor: dash.lineStrong },

  /* ---- product toggle (Cerbère | Chronos) ---- */
  toggleWrap: { alignItems: "center", marginBottom: 18 },
  toggle: {
    flexDirection: "row", alignSelf: "center", padding: 3, gap: 3,
    borderRadius: 3, borderWidth: 1, borderColor: dash.line, backgroundColor: dash.surfaceSunken,
  },
  toggleSeg: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
    paddingHorizontal: 18, paddingVertical: 8, borderRadius: 2,
    ...web({ cursor: "pointer", transition: "background-color 160ms ease" }),
  },
  toggleSegActive: { backgroundColor: dash.surfaceRaised, borderWidth: 1, borderColor: cadran.accentBorderMid },
  toggleSegHover: { backgroundColor: dash.surface },
  toggleDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: cadran.accent },
  toggleText: { fontFamily: cadranFonts.serif, fontSize: 17, letterSpacing: 0.3, color: cadran.textFaint },
  toggleTextActive: { color: cadran.text },

  menuCard: {
    position: "absolute",
    top: 50,
    right: 54, // floats right below the pill (refreshBtn is 44px + 10px gap = 54px)
    zIndex: 999,
    width: 250,
    backgroundColor: dash.surfaceRaised,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: dash.lineStrong,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 10,
    padding: 6,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 4,
    ...web({ cursor: "pointer", transition: "background-color 120ms ease" }),
  },
  menuItemHover: {
    backgroundColor: dash.surfaceSunken,
  },
  menuText: { fontFamily: cadranFonts.bodyMedium, fontSize: 13.5, color: cadran.text },
  techBlock: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 10, gap: 4, borderBottomWidth: 1, borderBottomColor: dash.lineSoft },
  techRow: { fontFamily: cadranFonts.mono, fontSize: 10.5, color: cadran.textFaint, letterSpacing: 0.3 },
  menuHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 10,
  },
  menuAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: dash.surfaceSunken,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: dash.line,
  },
  menuAvatarText: {
    fontFamily: cadranFonts.mono,
    fontSize: 14,
    color: cadran.accent,
    fontWeight: "bold",
  },
  menuProfileInfo: {
    flex: 1,
    gap: 2,
    justifyContent: "center",
  },
  menuProfileName: {
    fontFamily: cadranFonts.bodySemibold,
    fontSize: 13,
    color: cadran.text,
  },
  menuProfileSub: {
    fontFamily: cadranFonts.mono,
    fontSize: 10,
    color: cadran.textFaint,
    letterSpacing: 0.1,
  },
  menuSeparator: {
    height: 1,
    backgroundColor: dash.lineSoft,
    marginVertical: 4,
  },

  errorBanner: {
    flexDirection: "row", alignItems: "center", backgroundColor: "rgba(217,160,91,0.10)",
    borderWidth: 1, borderColor: "rgba(217,160,91,0.30)", borderRadius: 3,
    paddingVertical: 12, paddingHorizontal: 14, marginBottom: 16, gap: 10,
  },
  errorBannerText: { flex: 1, fontFamily: cadranFonts.bodyMedium, fontSize: 13, color: cadran.text },

  /* ---- shared eyebrow / sections ---- */
  eyebrowAccent: {
    fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 2.2, color: cadran.accent, textTransform: "uppercase",
  },
  sectionTitle: {
    marginTop: 36, marginBottom: 4, fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textFaint,
    textTransform: "uppercase", letterSpacing: 2,
  },
  switchEyebrow: {
    marginTop: 40, marginBottom: 14, fontFamily: cadranFonts.mono, fontSize: 10, letterSpacing: 2.4,
    color: cadran.textFaint, textAlign: "center", textTransform: "uppercase",
  },
  legal: { marginTop: 32, fontFamily: cadranFonts.mono, fontSize: 10, color: cadran.textFaint, textAlign: "center", lineHeight: 17, letterSpacing: 0.2 },

  /* ---- spec table (shared landing idiom) ---- */
  specTable: { borderWidth: 1, borderColor: dash.line, borderRadius: 3, marginTop: 24 },
  specRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  specRowDiv: { borderTopWidth: 1, borderTopColor: dash.lineSoft },
  specKey: { fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 0.5, color: cadran.textTertiary, textTransform: "uppercase" },
  specVal: { fontFamily: cadranFonts.bodyMedium, fontSize: 15, color: cadran.text, textAlign: "right", ...{ fontVariant: ["tabular-nums" as const] } },
  specValAccent: { color: cadran.accent },
  specValAmber: { color: cadran.amber },
  specValFaint: { color: cadran.textFaint },

  /* ================= CERBÈRE HERO — engraved coffer, dense & deep ================= */
  cHero: {
    backgroundColor: dash.surfaceRaised, borderRadius: 4, borderWidth: 1, borderColor: dash.line,
    paddingHorizontal: 24, paddingTop: 22, paddingBottom: 22, overflow: "hidden",
  },
  cHeroTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  cHeroSealedTag: { fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 1.2, color: cadran.amber, textTransform: "uppercase", ...{ fontVariant: ["tabular-nums" as const] } },
  cHeroDial: { alignItems: "center", marginTop: 26, marginBottom: 4 },
  cHeroDialLabel: { fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 3, color: cadran.textFaint, textTransform: "uppercase", marginBottom: 10 },
  cHeroCountdown: {
    fontFamily: cadranFonts.serif, fontSize: 56, lineHeight: 58, color: cadran.accent, letterSpacing: 1, textAlign: "center",
    ...web({ textShadow: "0 0 50px rgba(127,233,195,0.22)", fontVariantNumeric: "tabular-nums" }),
    ...{ fontVariant: ["tabular-nums" as const] },
  },
  cHeroSep: { color: "rgba(127,233,195,0.45)", fontFamily: cadranFonts.serif },
  cHeroUnits: { fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 1.5, color: cadran.textFaint, marginTop: 10 },
  cHeroTarget: { fontFamily: cadranFonts.bodyMedium, fontSize: 13, color: cadran.textSoft, marginTop: 14, textAlign: "center" },
  cHeroTotalRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "center" },
  cHeroTotal: {
    fontFamily: cadranFonts.serif, fontSize: 64, lineHeight: 66, color: cadran.text, letterSpacing: 0.5,
    ...web({ fontVariantNumeric: "tabular-nums" }), ...{ fontVariant: ["tabular-nums" as const] },
  },
  cHeroTotalUnit: { fontFamily: cadranFonts.serif, fontSize: 30, color: cadran.textSoft, marginLeft: 8 },

  /* ================= CHRONOS HERO — the tide, airy & cadenced ================= */
  kHero: {
    backgroundColor: dash.surfaceRaised, borderRadius: 4, borderWidth: 1, borderColor: dash.line,
    paddingHorizontal: 26, paddingTop: 24, paddingBottom: 26,
  },
  kHeroTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kHeroLabel: { fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 2.4, color: cadran.textFaint, textTransform: "uppercase", marginTop: 24 },
  kHeroAmountRow: { flexDirection: "row", alignItems: "baseline", marginTop: 6 },
  kHeroAmount: {
    fontFamily: cadranFonts.serif, fontSize: 68, lineHeight: 70, color: cadran.text, letterSpacing: 0.5,
    ...web({ fontVariantNumeric: "tabular-nums" }), ...{ fontVariant: ["tabular-nums" as const] },
  },
  kHeroUnit: { fontFamily: cadranFonts.serif, fontSize: 30, color: cadran.accent, marginLeft: 8 },

  kSegRow: { flexDirection: "row", gap: 6, marginTop: 24 },
  kSegRowMobile: { marginTop: 18, gap: 4 },
  kSeg: {
    flex: 1, borderWidth: 1, borderColor: dash.lineSoft, borderRadius: 2, paddingVertical: 10,
    alignItems: "center", gap: 8, backgroundColor: dash.surfaceSunken,
  },
  kSegMobile: { paddingVertical: 7, gap: 5 },
  kSegToday: { borderColor: cadran.accentBorderMid, backgroundColor: dash.accentVeil },
  kSegDay: { fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 0.5, color: cadran.monoMid },
  kSegDayToday: { color: cadran.accent },
  kTodayCaptionRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 9 },
  kTodayCaption: { fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 0.4, color: cadran.accent },
  kSegDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: "rgba(236,234,227,0.14)" },
  kSegDotPast: { backgroundColor: "rgba(127,233,195,0.35)" },
  kSegDotToday: { backgroundColor: cadran.accent, width: 6, height: 6, borderRadius: 3 },

  kBreakdown: { flexDirection: "row", alignItems: "stretch", marginTop: 24, borderWidth: 1, borderColor: dash.lineSoft, borderRadius: 3 },
  kBreakdownMobile: { marginTop: 18 },
  kStat: { flex: 1, paddingHorizontal: 16, paddingVertical: 14, gap: 4 },
  kStatDivider: { width: 1, backgroundColor: dash.lineSoft },
  kStatLabel: { fontFamily: cadranFonts.mono, fontSize: 11, letterSpacing: 1.2, color: cadran.textTertiary, textTransform: "uppercase" },
  kStatValue: {
    fontFamily: cadranFonts.bodySemibold, fontSize: 18, color: cadran.text,
    ...{ fontVariant: ["tabular-nums" as const] },
  },
  kStatValueAccent: { color: cadran.accent },
  kReassure: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 20 },
  kReassureText: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textSoft, letterSpacing: 0.3 },

  /* ---- empty state (shared) ---- */
  emptyState: {
    backgroundColor: dash.surface, borderRadius: 4, borderWidth: 1, borderColor: dash.line,
    padding: 32, alignItems: "center", marginTop: 24,
  },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 4, borderWidth: 1, borderColor: dash.line,
    backgroundColor: dash.surfaceSunken, alignItems: "center", justifyContent: "center",
  },
  emptyTitle: { marginTop: 18, fontFamily: cadranFonts.serif, fontSize: 24, color: cadran.text },
  emptyBody: { marginTop: 8, fontFamily: cadranFonts.body, fontSize: 14, color: cadran.textSoft, textAlign: "center", lineHeight: 21 },
});
