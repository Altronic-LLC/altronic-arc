import type { CSSProperties } from "react";

// The work center kiosk's look — the handoff mockup's palette (design sheet
// §3–4), always dark, in Manrope. Shared by the Schedule and Performance
// views of ShopFloorKioskView.

export const KIOSK_COLORS = {
  bg: "#0B0B0C",
  panel: "#161617",
  line: "#2B2B2D",
  lineStrong: "#6B6B70",
  tile: "#232325",
  text: "#F5F5F5",
  text2: "#DADADD",
  muted: "#A3A3A6",
  running: "#1F5C32",
  runningBtn: "#2E7D3E",
  next: "#F5B400",
  late: "#B3261E",
  mspt: "#5E5E63",
  waiting: "#1C3F6E",
  /** Started in SAP, nobody on it at a board — a dimmed running green. */
  sapStarted: "#2F4A3A",
  message: "#FFD166",
  /**
   * HOT (order priority 1) — violet, so it never reads as another red Late
   * chip, the yellow Next up or the green of running (contract §4, 12-02).
   */
  hot: "#7B2FD0",
  hotText: "#FFFFFF",
};

export const KIOSK_FONT = "'Manrope', 'Segoe UI', system-ui, sans-serif";

/** The small spaced capitals over each part of the board. */
export const KIOSK_LABEL: CSSProperties = { fontSize: 20, fontWeight: 600, letterSpacing: "0.14em", color: KIOSK_COLORS.muted };
