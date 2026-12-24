import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { THEMES, THEME_PREVIEW } from "../src/lib/theme";

// NFR-01: WCAG 2.1 AA visose 5 temose. Spalvos skaitomos iš globals.css, ne kartojamos čia.
const css = readFileSync("src/app/globals.css", "utf8");
type Tokens = Record<string, string>;
const tokens = (block: string): Tokens =>
  Object.fromEntries([...block.matchAll(/--color-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2].toLowerCase()]));
const base = tokens(css.match(/@theme[^{]*\{([^}]*)\}/)![1]);
const themes = Object.fromEntries(
  THEMES.map((name) => {
    if (name === "default") return [name, base];
    const m = css.match(new RegExp(`\\[data-theme="?${name}"?\\]\\s*\\{([^}]*)\\}`));
    assert.ok(m, `globals.css neturi temos ${name}`);
    return [name, { ...base, ...tokens(m[1]) }];
  })
) as Record<(typeof THEMES)[number], Tokens>;

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("santykio formulė atitinka žinomas WCAG reikšmes", () => {
  assert.equal(ratio("#000000", "#ffffff").toFixed(2), "21.00");
  assert.equal(ratio("#777777", "#ffffff").toFixed(2), "4.48");
});

test("tekstas ≥ 4,5:1 ant kiekvieno fono kiekvienoje temoje", () => {
  const bad: string[] = [];
  let min = 21;
  for (const [name, t] of Object.entries(themes)) {
    const pairs = [
      ...["fg", "fg-2", "fg-3", "accent", "danger", "star", "live", "ok"].flatMap((f) => ["bg", "surface", "surface-2"].map((b) => [f, b])),
      ["on-accent", "accent"],
      ["on-accent", "accent-2"],
      ["on-accent", "danger"],
    ];
    for (const [f, b] of pairs) {
      assert.ok(t[f] && t[b], `${name}: nėra ${f} arba ${b}`);
      const r = ratio(t[f], t[b]);
      min = Math.min(min, r);
      if (r < 4.5) bad.push(`${name}: ${f} ant ${b} = ${r.toFixed(2)}`);
    }
  }
  assert.deepEqual(bad, []);
  console.log(`mažiausias santykis ${min.toFixed(2)}`);
});

test("temos peržiūros kortelės sutampa su globals.css", () => {
  for (const name of THEMES) {
    const t = themes[name];
    assert.deepEqual(THEME_PREVIEW[name], {
      bg: t.bg, surface: t.surface, surface2: t["surface-2"], line: t.line, a: t.accent, b: t["accent-2"],
    }, name);
  }
});
