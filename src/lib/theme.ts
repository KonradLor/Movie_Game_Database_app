// Temu sistema. Vartotojas pasirenka nustatymuose; issaugoma "theme" slapuke, o
// serveris (layout) uzdeda data-theme ant <html>. Spalvos - globals.css.

export const THEMES = ["default", "neon", "sunset", "emerald", "rose"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "default";
export const THEME_COOKIE = "theme";

export function toTheme(v: string | null | undefined): Theme {
  return (THEMES as readonly string[]).includes(v ?? "") ? (v as Theme) : DEFAULT_THEME;
}

// Perziuros korteliu spalvos nustatymuose: kiekviena tema piesiama SAVO spalvomis,
// ne aktyvios temos. Turi sutapti su globals.css (tikrina tests/contrast.test.ts).
export const THEME_PREVIEW: Record<
  Theme,
  { bg: string; surface: string; surface2: string; line: string; a: string; b: string }
> = {
  default: { bg: "#0b0b10", surface: "#15151d", surface2: "#1e1e29", line: "#2c2c3a", a: "#9478ff", b: "#ff6fb1" },
  neon: { bg: "#05070c", surface: "#0d121b", surface2: "#141b27", line: "#22304a", a: "#00e5f5", b: "#ff4fd8" },
  sunset: { bg: "#0e0808", surface: "#1a1211", surface2: "#241917", line: "#3a2a26", a: "#ff8a3d", b: "#ff6680" },
  emerald: { bg: "#050d09", surface: "#0d1813", surface2: "#13221b", line: "#21382c", a: "#2ee6a0", b: "#8cff7a" },
  rose: { bg: "#0d080a", surface: "#1a1117", surface2: "#24171f", line: "#3a2632", a: "#ff7aab", b: "#c98bff" },
};
