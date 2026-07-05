/**
 * The app's single icon family. Feather — thin, geometric, premium — matches the
 * sober/hairline register and themes cleanly via `ui` tokens. Use this instead of
 * emoji for any STRUCTURAL or CONTROL glyph (refresh, close, status, steppers…).
 * Goal/decorative emoji ("objectifs imagés") are content and stay as-is.
 */
import React from "react";
import Feather from "@expo/vector-icons/Feather";
import { ui, iconSize } from "@/src/lib/theme";

export type IconName = React.ComponentProps<typeof Feather>["name"];

export function Icon({
  name,
  size = iconSize.md,
  color = ui.textSoft,
  style,
}: {
  name: IconName;
  size?: number;
  color?: string;
  style?: any;
}) {
  return <Feather name={name} size={size} color={color} style={style} />;
}
