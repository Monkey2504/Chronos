/**
 * Create a Chronos stream: lock a lump sum that releases one tranche per
 * day / per week, so the user can pace their spending (e.g. a salary).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { cadran, cadranFonts, dash } from "@/src/lib/theme";
import { CADENCES, formatAmount, formatAmountInput, parseAmount, USDC_DECIMALS } from "@/src/lib/format";

const QUICK_ADD = [10, 50, 100];

const tnum = { fontVariant: ["tabular-nums" as const] };
const web = (o: any) => (Platform.OS === "web" ? o : null);
import { CHRONOS_ABI, ERC20_ABI } from "@/src/lib/contracts";
import { useWallet } from "@/src/lib/wallet";
import { STREAMS } from "@/constants/testIds";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Confetti } from "./Confetti";

const getRemainingDaysOfMonth = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const remaining = totalDays - today.getDate() + 1;
  return remaining >= 2 ? remaining : totalDays;
};

type Step = "form" | "approving" | "creating" | "done" | "error";

export function CreateStreamModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { account, walletClient, publicClient, network, fund, canFund } = useWallet();
  const [amount, setAmount] = useState("");
  const [amountFocused, setAmountFocused] = useState(false);
  const amountRef = useRef<TextInput>(null);
  const [label, setLabel] = useState("");
  const [cadenceKey, setCadenceKey] = useState<(typeof CADENCES)[number]["key"]>("daily");
  const [periods, setPeriods] = useState(7);
  const [recipientMode, setRecipientMode] = useState<"self" | "other">("self");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [step, setStep] = useState<Step>("form");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [walletBalance, setWalletBalance] = useState<bigint>(0n);
  const [faucetLoading, setFaucetLoading] = useState(false);
  const [fundLoading, setFundLoading] = useState(false);

  const cadence = CADENCES.find((c) => c.key === cadenceKey)!;

  // Plafond pré-audit — argent réel uniquement, facile à changer / retirer.
  const PRE_AUDIT_MAX_EUR = 200;
  const maxAmount = network.isTestnet ? null : BigInt(PRE_AUDIT_MAX_EUR) * 10n ** BigInt(USDC_DECIMALS);

  const refreshBalance = async () => {
    if (!account) return;
    try {
      const b = (await publicClient.readContract({
        address: network.usdc, abi: ERC20_ABI, functionName: "balanceOf", args: [account],
      })) as bigint;
      setWalletBalance(b);
    } catch { /* silencieux */ }
  };

  // Testnet uniquement — crédite 1 000 € de test puis recharge le solde.
  const requestTestFunds = async () => {
    if (!account || !walletClient || !network.isTestnet) return;
    setErrorMsg(null);
    try {
      setFaucetLoading(true);
      const hash = await walletClient.writeContract({
        address: network.usdc, abi: ERC20_ABI, functionName: "mint",
        args: [account, 1000n * 10n ** BigInt(USDC_DECIMALS)], chain: null, account,
      });
      await publicClient.waitForTransactionReceipt({ hash });
      await refreshBalance();
    } catch {
      setErrorMsg("Impossible de créditer ton compte de test. Réessaie.");
    } finally {
      setFaucetLoading(false);
    }
  };

  // Poll balance for fiat on-ramp settlement
  const pollBalance = async (initialBalance: bigint, maxTries = 10, intervalMs = 2500) => {
    if (!account) return;
    for (let i = 0; i < maxTries; i++) {
      try {
        const b = (await publicClient.readContract({
          address: network.usdc, abi: ERC20_ABI, functionName: "balanceOf", args: [account],
        })) as bigint;
        if (b > initialBalance) {
          setWalletBalance(b);
          return;
        }
      } catch { /* ignore */ }
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
    await refreshBalance();
  };

  // Onramp carte (€ → USDC) — ouvre le flux Privy puis recharge le solde.
  // Inerte tant que `canFund` est false (provider/flag d'onramp non activés).
  const addMoneyByCard = async () => {
    if (!fund) return;
    setErrorMsg(null);
    const startBal = walletBalance;
    try {
      setFundLoading(true);
      const prefillEur = parsed > 0n ? Number(parsed) / 10 ** USDC_DECIMALS : undefined;
      await fund(prefillEur);
      await pollBalance(startBal, 10, 2500);
    } catch {
      setErrorMsg("Le paiement par carte n'a pas abouti. Réessaie.");
    } finally {
      setFundLoading(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    setStep("form");
    setAmount("");
    setLabel("");
    setCadenceKey("daily");
    setPeriods(getRemainingDaysOfMonth());
    setRecipientMode("self");
    setRecipientAddress("");
    setErrorMsg(null);
    if (account) {
      publicClient
        .readContract({ address: network.usdc, abi: ERC20_ABI, functionName: "balanceOf", args: [account] })
        .then((b) => setWalletBalance(b as bigint))
        .catch(() => {});
    }
  }, [visible, account, publicClient, network]);

  const parsed = useMemo(() => parseAmount(amount), [amount]);
  const perPeriod = useMemo(() => (periods > 0 ? parsed / BigInt(periods) : 0n), [parsed, periods]);
  const noFunds = walletBalance === 0n;
  const overCap = maxAmount != null && parsed > maxAmount;
  const hasEnough = parsed > 0n && parsed <= walletBalance && !overCap;

  // Quick-add chips — bump the total by a round euro step, never past the cap.
  const addQuick = (euros: number) => {
    if (isProcessing) return;
    const stepUnits = BigInt(euros) * 10n ** BigInt(USDC_DECIMALS);
    let next = parsed + stepUnits;
    if (maxAmount != null && next > maxAmount) next = maxAmount;
    const whole = next / 10n ** BigInt(USDC_DECIMALS);
    const cents = (next % 10n ** BigInt(USDC_DECIMALS)) / 10n ** BigInt(USDC_DECIMALS - 2);
    const raw = cents === 0n ? whole.toString() : `${whole},${cents.toString().padStart(2, "0")}`;
    setAmount(formatAmountInput(raw));
  };

  const submit = async () => {
    if (!account || !walletClient) return;
    if (parsed <= 0n) return setErrorMsg("Indique un montant valide");
    if (overCap) return setErrorMsg(`Pendant la phase d'essai, le montant par flux est limité à ${PRE_AUDIT_MAX_EUR} €.`);
    if (parsed > walletBalance) return setErrorMsg("Solde insuffisant");
    if (periods < 2) return setErrorMsg("Au moins 2 versements");
    const targetRecipient = (recipientMode === "self" ? account : recipientAddress.trim()) as `0x${string}`;
    if (!targetRecipient || !/^0x[a-fA-F0-9]{40}$/.test(targetRecipient)) {
      return setErrorMsg("Indique une adresse de destinataire valide (0x...)");
    }
    setErrorMsg(null);
    try {
      const allowance = (await publicClient.readContract({
        address: network.usdc,
        abi: ERC20_ABI,
        functionName: "allowance",
        args: [account, network.chronos],
      })) as bigint;

      if (allowance < parsed) {
        // Approbation unique « infinie » (MAX_UINT256) : autorise NOTRE contrat
        // immuable et non-custodial à appeler transferFrom. Comme on n'approuve
        // QUE si l'allowance est insuffisante, ce geste n'a lieu qu'une seule
        // fois dans la vie du compte ; tous les flux suivants ne font qu'1 tx.
        const MAX_UINT256 = 2n ** 256n - 1n;
        setStep("approving");
        const approveHash = await walletClient.writeContract({
          address: network.usdc,
          abi: ERC20_ABI,
          functionName: "approve",
          args: [network.chronos, MAX_UINT256],
          chain: null,
          account,
        });
        await publicClient.waitForTransactionReceipt({ hash: approveHash });
      }

      setStep("creating");
      const startTime = BigInt(Math.floor(Date.now() / 1000));
      const createHash = await walletClient.writeContract({
        address: network.chronos,
        abi: CHRONOS_ABI,
        functionName: "createStream",
        args: [
          network.usdc,
          targetRecipient,
          parsed,
          startTime,
          BigInt(cadence.periodSeconds),
          BigInt(periods),
          (label.trim() || "Lissage Chronos").slice(0, 64),
        ],
        chain: null,
        account,
      });
      await publicClient.waitForTransactionReceipt({ hash: createHash });

      setStep("done");
      onCreated();
      setTimeout(onClose, 900);
    } catch (e: any) {
      const msg = e?.shortMessage || e?.message || "";
      setErrorMsg(/rejected|denied|user rejected/i.test(msg) ? "Action annulée" : msg.split("\n")[0] || "Impossible de créer le flux");
      setStep("error");
    }
  };

  const isProcessing = step === "approving" || step === "creating";

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet} testID={STREAMS.createModal}>
          <View style={styles.handle} />
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>Nouveau flux</Text>
            <Text style={styles.subtitle}>
              Dépose une somme, libérée petit à petit.
            </Text>

            <Text style={styles.fieldLabel}>Combien au total ?</Text>
            <Pressable
              onPress={() => amountRef.current?.focus()}
              style={[styles.amountStage, amountFocused && styles.amountStageFocus, overCap && styles.amountStageOver]}
            >
              <TextInput
                ref={amountRef}
                testID={STREAMS.amountInput}
                value={amount}
                onChangeText={(t) => setAmount(formatAmountInput(t))}
                onFocus={() => setAmountFocused(true)}
                onBlur={() => setAmountFocused(false)}
                placeholder="0"
                placeholderTextColor={cadran.textFaint}
                keyboardType="decimal-pad"
                editable={!isProcessing}
                style={styles.amountInput}
              />
              <Text style={[styles.amountUnit, parsed > 0n && styles.amountUnitActive]}>€</Text>
            </Pressable>

            <View style={styles.quickRow}>
              {QUICK_ADD.map((q) => (
                <Pressable
                  key={q}
                  disabled={isProcessing}
                  onPress={() => addQuick(q)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ajouter ${q} euros`}
                  style={({ pressed, hovered }: any) => [
                    styles.quickChip,
                    hovered && !isProcessing && styles.quickChipHover,
                    pressed && !isProcessing && { opacity: 0.7 },
                  ]}
                >
                  <Text style={styles.quickChipText}>+{q}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.hintRow}>
              <Text style={styles.balanceHint}>
                Disponible{" "}
                <Text style={styles.balanceHintValue}>
                  {(Number(walletBalance) / 10 ** USDC_DECIMALS).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €
                </Text>
              </Text>
              {maxAmount != null && (
                <View style={styles.capPill}>
                  <Icon name="shield" size={11} color={cadran.accent} />
                  <Text style={styles.capPillText}>Plafond essai {PRE_AUDIT_MAX_EUR} €</Text>
                </View>
              )}
            </View>

            {/* Destinataire */}
            <Text style={styles.fieldLabel}>Pour qui ?</Text>
            <View style={styles.cadenceRow}>
              <Pressable
                disabled={isProcessing}
                onPress={() => setRecipientMode("self")}
                accessibilityRole="radio"
                accessibilityState={{ selected: recipientMode === "self", disabled: isProcessing }}
                accessibilityLabel="Pour moi"
                style={({ pressed }) => [
                  styles.cadence,
                  recipientMode === "self" && styles.cadenceActive,
                  pressed && !isProcessing && { opacity: 0.8 }
                ]}
              >
                <Text style={[styles.cadenceText, recipientMode === "self" && styles.cadenceTextActive]}>Pour moi</Text>
              </Pressable>
              <Pressable
                disabled={isProcessing}
                onPress={() => setRecipientMode("other")}
                accessibilityRole="radio"
                accessibilityState={{ selected: recipientMode === "other", disabled: isProcessing }}
                accessibilityLabel="Pour quelqu'un d'autre"
                style={({ pressed }) => [
                  styles.cadence,
                  recipientMode === "other" && styles.cadenceActive,
                  pressed && !isProcessing && { opacity: 0.8 }
                ]}
              >
                <Text style={[styles.cadenceText, recipientMode === "other" && styles.cadenceTextActive]}>Pour quelqu'un d'autre</Text>
              </Pressable>
            </View>

            {recipientMode === "other" && (
              <TextInput
                value={recipientAddress}
                onChangeText={setRecipientAddress}
                placeholder="Adresse du destinataire (0x...)"
                placeholderTextColor={cadran.textFaint}
                editable={!isProcessing}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.textInput, { marginTop: 12 }]}
              />
            )}

            {/* Libellé */}
            <Text style={styles.fieldLabel}>Pour quoi ? (Optionnel)</Text>
            <TextInput
              value={label}
              onChangeText={(t) => setLabel(t.slice(0, 64))}
              placeholder="Argent de poche, budget courses…"
              placeholderTextColor={cadran.textFaint}
              editable={!isProcessing}
              style={styles.textInput}
            />

            <Text style={styles.fieldLabel}>Rythme</Text>
            <View style={styles.cadenceRow}>
              {CADENCES.map((c) => (
                <Pressable
                  key={c.key}
                  disabled={isProcessing}
                  onPress={() => {
                    setCadenceKey(c.key);
                    if (c.key === "daily") {
                      setPeriods(getRemainingDaysOfMonth());
                    } else if (c.key === "weekly") {
                      setPeriods(4);
                    } else if (c.key === "monthly") {
                      setPeriods(3);
                    }
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: cadenceKey === c.key, disabled: isProcessing }}
                  accessibilityLabel={c.label}
                  style={({ pressed }) => [styles.cadence, cadenceKey === c.key && styles.cadenceActive, pressed && !isProcessing && { opacity: 0.8 }]}
                >
                  <Text style={[styles.cadenceText, cadenceKey === c.key && styles.cadenceTextActive]}>{c.label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Sur combien de {cadence.unit}s ?</Text>
            <View style={styles.stepperRow}>
              <Pressable
                disabled={isProcessing || periods <= 2}
                onPress={() => setPeriods((p) => Math.max(2, p - 1))}
                accessibilityRole="button"
                accessibilityLabel="Un versement de moins"
                accessibilityState={{ disabled: isProcessing || periods <= 2 }}
                style={({ pressed }) => [styles.stepBtn, (periods <= 2) && styles.stepBtnDisabled, pressed && periods > 2 && { opacity: 0.7 }]}
              >
                <Icon name="minus" size={22} color={cadran.text} />
              </Pressable>
              <View style={styles.stepValue}>
                <Text style={styles.stepValueText}>{periods}</Text>
                <Text style={styles.stepValueUnit}>{cadence.unit}s</Text>
              </View>
              <Pressable
                disabled={isProcessing || periods >= 365}
                onPress={() => setPeriods((p) => Math.min(365, p + 1))}
                accessibilityRole="button"
                accessibilityLabel="Un versement de plus"
                accessibilityState={{ disabled: isProcessing || periods >= 365 }}
                style={({ pressed }) => [styles.stepBtn, (periods >= 365) && styles.stepBtnDisabled, pressed && periods < 365 && { opacity: 0.7 }]}
              >
                <Icon name="plus" size={22} color={cadran.text} />
              </Pressable>
            </View>

            {cadenceKey === "daily" && (
              <View style={styles.suggestedContainer}>
                <Icon name="calendar" size={13} color={cadran.accent} style={{ marginRight: 6 }} />
                <Text style={styles.suggestedText}>
                  Lissage automatique sur les {getRemainingDaysOfMonth()} jours restants de {new Date().toLocaleDateString("fr-FR", { month: "long" })}.
                </Text>
              </View>
            )}

            {/* Confirmation en langage humain — le RÉSULTAT, pas la mécanique. */}
            {step === "form" && parsed > 0n && (
              <View style={styles.confirmCard} accessibilityRole="summary">
                <View style={styles.confirmIcon}>
                  <Icon name="trending-up" size={20} color={cadran.accent} />
                </View>
                <Text style={styles.confirmText}>
                  <Text style={styles.confirmStrong}>{formatAmount(perPeriod)} € chaque {cadence.unit}</Text>,
                  pendant {periods} {cadence.unit}s. Personne ne peut le détourner, pas même nous.
                </Text>
              </View>
            )}

            {isProcessing && <Text style={styles.stepText}>On lance ton flux…</Text>}
            {step === "done" && (
              <View style={styles.stepDoneRow}>
                <Icon name="check-circle" size={20} color={cadran.accent} />
                <Text style={styles.stepDone}>Flux lancé !</Text>
              </View>
            )}
            {errorMsg && (
              <View style={styles.errorRow} accessibilityRole="alert">
                <Icon name="alert-circle" size={16} color={cadran.amber} />
                <Text style={styles.error}>{errorMsg}</Text>
              </View>
            )}

            {/* Solde 0 € → plus de bouton mort : encart honnête + chemin gratuit. */}
            {noFunds && step === "form" ? (
              <View style={styles.fundCard}>
                <Text style={styles.fundTitle}>Ton espace est prêt.</Text>
                <Text style={styles.fundBody}>
                  {network.isTestnet
                    ? "Crédite-toi en argent de test pour essayer."
                    : canFund
                    ? "Ajoute de l'argent par carte pour commencer."
                    : "Paiement par carte bientôt disponible."}
                </Text>
                {network.isTestnet ? (
                  <Button
                    title={faucetLoading ? "Réception en cours…" : "Recevoir 1 000 € de test"}
                    onPress={requestTestFunds}
                    loading={faucetLoading}
                    style={{ marginTop: 14 }}
                  />
                ) : (
                  canFund && (
                    <Button
                      title={fundLoading ? "Ouverture…" : "Ajouter de l'argent par carte"}
                      onPress={addMoneyByCard}
                      loading={fundLoading}
                      style={{ marginTop: 14 }}
                    />
                  )
                )}
              </View>
            ) : (
              <Button
                title={step === "done" ? "Créé" : isProcessing ? "On lance…" : "Lancer le flux"}
                onPress={submit}
                loading={isProcessing}
                disabled={!hasEnough && step === "form"}
                style={{ marginTop: 24 }}
                testID={STREAMS.create}
              />
            )}
            <Button title="Annuler" variant="ghost" onPress={onClose} disabled={isProcessing} />
          </ScrollView>
        </View>
        {step === "done" && <Confetti />}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: dash.overlay,
    justifyContent: "flex-end",
    ...web({
      justifyContent: "center",
      alignItems: "center",
    }),
  },
  sheet: {
    backgroundColor: dash.surfaceRaised,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 48,
    maxHeight: "92%",
    borderWidth: 1,
    borderColor: dash.lineStrong,
    ...web({
      alignSelf: "center",
      width: "100%",
      maxWidth: 540,
      borderRadius: 12,
      marginBottom: "auto",
      marginTop: "auto",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 16 },
      shadowOpacity: 0.5,
      shadowRadius: 24,
      elevation: 20,
    }),
  },
  handle: { alignSelf: "center", width: 40, height: 3, borderRadius: 2, backgroundColor: dash.lineStrong, marginBottom: 18 },
  title: { fontFamily: cadranFonts.serif, fontSize: 32, color: cadran.text },
  subtitle: { fontFamily: cadranFonts.body, fontSize: 14, color: cadran.textSoft, marginTop: 8, marginBottom: 24, lineHeight: 21 },
  fieldLabel: {
    fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textTertiary,
    textTransform: "uppercase", letterSpacing: 1.4, marginTop: 24, marginBottom: 10,
  },
  amountStage: {
    flexDirection: "row", alignItems: "baseline",
    backgroundColor: dash.surfaceSunken, borderWidth: 1, borderColor: dash.lineStrong,
    borderRadius: 4, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12,
  },
  amountStageFocus: { borderColor: cadran.accentBorderStrong, backgroundColor: dash.field },
  amountStageOver: { borderColor: cadran.amber },
  amountInput: {
    fontFamily: cadranFonts.serif, fontSize: 52, lineHeight: 56, color: cadran.text, letterSpacing: 0.5,
    padding: 0, minWidth: 64, outlineStyle: "none" as any, width: "auto" as any, ...tnum,
  },
  amountUnit: { fontFamily: cadranFonts.serif, fontSize: 30, color: cadran.textFaint, marginLeft: 10 },
  amountUnitActive: { color: cadran.accent },
  quickRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  quickChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999,
    backgroundColor: dash.field, borderWidth: 1, borderColor: dash.line,
  },
  quickChipHover: { borderColor: cadran.accentBorderMid },
  quickChipText: { fontFamily: cadranFonts.mono, fontSize: 12.5, color: cadran.textSoft, letterSpacing: 0.3, ...tnum },
  hintRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  balanceHint: { fontFamily: cadranFonts.mono, fontSize: 11.5, color: cadran.textFaint, letterSpacing: 0.2, ...tnum },
  balanceHintValue: { color: cadran.textSoft },
  capPill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999,
    backgroundColor: dash.accentVeil, borderWidth: 1, borderColor: cadran.accentBorder,
  },
  capPillText: { fontFamily: cadranFonts.mono, fontSize: 10.5, color: cadran.accent, letterSpacing: 0.2, ...tnum },
  fundCard: {
    backgroundColor: dash.surfaceSunken, borderWidth: 1, borderColor: cadran.accentBorder,
    borderRadius: 3, padding: 18, marginTop: 24,
  },
  fundTitle: { fontFamily: cadranFonts.serif, fontSize: 22, color: cadran.text },
  fundBody: { fontFamily: cadranFonts.body, fontSize: 14, color: cadran.textSoft, marginTop: 8, lineHeight: 21 },
  textInput: {
    backgroundColor: dash.field, borderRadius: 3, paddingHorizontal: 16, paddingVertical: 14,
    fontFamily: cadranFonts.body, fontSize: 15, color: cadran.text, borderWidth: 1, borderColor: dash.line,
    outlineStyle: "none" as any,
  },
  cadenceRow: { flexDirection: "row", gap: 10 },
  cadence: { flex: 1, padding: 14, borderRadius: 3, backgroundColor: dash.field, borderWidth: 1, borderColor: dash.line, alignItems: "center" },
  cadenceActive: { backgroundColor: dash.accentVeil, borderColor: cadran.accentBorderStrong },
  cadenceText: { fontFamily: cadranFonts.bodySemibold, fontSize: 15, color: cadran.text },
  cadenceTextActive: { color: cadran.accent },
  stepperRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  stepBtn: { width: 52, height: 52, borderRadius: 3, backgroundColor: dash.field, borderWidth: 1, borderColor: dash.line, alignItems: "center", justifyContent: "center" },
  stepBtnDisabled: { opacity: 0.4 },
  stepValue: { flex: 1, alignItems: "center" },
  stepValueText: { fontFamily: cadranFonts.serif, fontSize: 36, color: cadran.text, ...tnum },
  stepValueUnit: { fontFamily: cadranFonts.mono, fontSize: 11, color: cadran.textFaint, textTransform: "uppercase", letterSpacing: 1 },
  confirmCard: {
    flexDirection: "row", alignItems: "flex-start", gap: 12,
    backgroundColor: dash.accentVeil, borderWidth: 1, borderColor: cadran.accentBorder,
    borderRadius: 3, padding: 14, marginTop: 24,
  },
  confirmIcon: {
    width: 34, height: 34, borderRadius: 2, backgroundColor: dash.surfaceSunken,
    borderWidth: 1, borderColor: cadran.accentBorder, alignItems: "center", justifyContent: "center",
  },
  confirmText: { flex: 1, fontFamily: cadranFonts.body, fontSize: 13.5, color: cadran.text, lineHeight: 20 },
  confirmStrong: { fontFamily: cadranFonts.bodySemibold, color: cadran.accent },
  stepText: { fontFamily: cadranFonts.mono, fontSize: 12, color: cadran.textSoft, marginTop: 16, textAlign: "center", letterSpacing: 0.3 },
  stepDoneRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 16 },
  stepDone: { fontFamily: cadranFonts.bodySemibold, fontSize: 15, color: cadran.accent },
  errorRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 16 },
  error: { fontFamily: cadranFonts.bodyMedium, fontSize: 13, color: cadran.amber },
  suggestedContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: dash.surfaceSunken,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: dash.line,
  },
  suggestedText: {
    fontFamily: cadranFonts.mono,
    fontSize: 11,
    color: cadran.textSoft,
    letterSpacing: 0.2,
  },
});
