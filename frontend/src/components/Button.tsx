import React from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { cadran, cadranFonts, dash } from "@/src/lib/theme";

const web = (o: any) => (Platform.OS === "web" ? o : null);

type Variant = "primary" | "secondary" | "ghost" | "danger";

/**
 * Dashboard button — "Le Cadran" register. Flat phosphorescent-green primary,
 * hairline secondary, 2px radii, IBM-Plex-adjacent bold labels. Shared by both
 * products (the landing keeps its own buttons in LandingCadran).
 */
export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
  style,
  textColor,
  testID,
}: {
  title: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: Variant;
  style?: ViewStyle;
  textColor?: string;
  testID?: string;
}) {
  const isDisabled = disabled || loading;
  const spinnerColor =
    textColor ?? (variant === "primary" ? cadran.accentText : variant === "danger" ? cadran.amber : cadran.text);
  return (
    <Pressable
      testID={testID}
      onPress={isDisabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      style={({ pressed, hovered }: any) => [
        styles.base,
        variant === "primary" && styles.primary,
        variant === "secondary" && styles.secondary,
        variant === "ghost" && styles.ghost,
        variant === "danger" && styles.danger,
        hovered && !isDisabled && variant === "primary" && styles.primaryHover,
        hovered && !isDisabled && variant === "secondary" && styles.secondaryHover,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <View style={styles.row}>
          <ActivityIndicator size="small" color={spinnerColor} />
          <Text style={[textStyleFor(variant, textColor), { marginLeft: 10 }]}>{title}</Text>
        </View>
      ) : (
        <Text style={textStyleFor(variant, textColor)}>{title}</Text>
      )}
    </Pressable>
  );
}

function textStyleFor(variant: Variant, textColor?: string) {
  return [
    styles.text,
    variant === "secondary" && styles.textSecondary,
    variant === "ghost" && styles.textGhost,
    variant === "danger" && styles.textDanger,
    textColor ? { color: textColor } : null,
  ];
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: 28,
    paddingVertical: 15,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    ...web({ transition: "background-color 160ms ease, border-color 160ms ease" }),
  },
  primary: { backgroundColor: cadran.accent },
  primaryHover: { backgroundColor: cadran.accentHover },
  secondary: { backgroundColor: "transparent", borderWidth: 1, borderColor: dash.lineStrong },
  secondaryHover: { borderColor: cadran.text },
  ghost: { backgroundColor: "transparent", minHeight: 44, paddingVertical: 11 },
  danger: { backgroundColor: "transparent", borderWidth: 1, borderColor: "rgba(217,160,91,0.35)" },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.85 },
  row: { flexDirection: "row", alignItems: "center" },
  text: {
    fontFamily: cadranFonts.bodyBold,
    fontSize: 15,
    color: cadran.accentText,
    letterSpacing: 0.2,
  },
  textSecondary: { color: cadran.text, fontFamily: cadranFonts.bodyMedium },
  textGhost: { color: cadran.textSoft, fontFamily: cadranFonts.bodyMedium, fontSize: 14 },
  textDanger: { color: cadran.amber, fontFamily: cadranFonts.bodyMedium },
});
