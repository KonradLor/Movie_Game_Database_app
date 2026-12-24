import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

// NFR-06: visa sąsaja trimis kalbomis. Lyginamos dvi aibės abiem kryptimis:
// kode naudojami raktai ir messages/*.json raktai.

const LOCALES = ["lt", "en", "de"];
type Tree = { [k: string]: string | Tree };
const load = (l: string) => JSON.parse(readFileSync(`messages/${l}.json`, "utf8")) as Tree;
const flat = (t: Tree, p = ""): [string, string][] =>
  Object.entries(t).flatMap(([k, v]) => (typeof v === "string" ? [[p + k, v] as [string, string]] : flat(v, `${p}${k}.`)));
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });

// Pirmas kvietimo argumentas nuo atidarančio skliausto.
function firstArg(src: string, open: number): string {
  let depth = 0;
  let quote = "";
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c) && --depth === 0) return src.slice(open + 1, i);
    else if (c === "," && depth === 1) return src.slice(open + 1, i);
  }
  return "";
}

const TEMPLATE = /`((?:[^`\\]|\\.)*)`/g;
const literals = new Map<string, string>(); // raktas -> failas
const patterns: RegExp[] = []; // `type.${x}` ir pan.
for (const f of files("src")) {
  const src = readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, "");
  const vars: { at: number; name: string; ns: string }[] = [];
  for (const m of src.matchAll(/(?:const|let)\s+(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\((?:"([\w.]+)")?\)/g))
    vars.push({ at: m.index, name: m[1], ns: m[2] ? `${m[2]}.` : "" });
  const calls = [...src.matchAll(/\b(\w+)(?:\.rich)?\(/g)].flatMap((m) => {
    if (m[1] === "pageTitleKey") return [{ ns: "", open: m.index + m[0].length - 1 }];
    const v = vars.filter((x) => x.name === m[1] && x.at < m.index).at(-1);
    return v ? [{ ns: v.ns, open: m.index + m[0].length - 1 }] : [];
  });
  // (await getTranslations("ns"))("key")
  for (const m of src.matchAll(/\(await getTranslations\("(\w+)"\)\)\("(\w+)"\)/g)) literals.set(`${m[1]}.${m[2]}`, f);
  for (const { ns, open } of calls) {
    const arg = firstArg(src, open).replace(/[!=]==?\s*"[^"]*"/g, "");
    for (const s of arg.matchAll(TEMPLATE)) {
      // ${x ? "a" : "b"} -> (a|b); bet kas kita -> \w+
      const parts = `${ns}${s[1]}`.split(/(\$\{[^{}]*\})/).map((x) => {
        if (!x.startsWith("${")) return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const options = [...x.matchAll(/[?:]\s*"(\w+)"/g)].map((o) => o[1]);
        return options.length ? `(${options.join("|")})` : "\\w+";
      });
      patterns.push(new RegExp(`^${parts.join("")}$`));
    }
    for (const s of arg.replace(TEMPLATE, "").matchAll(/"([^"]+)"/g)) literals.set(ns + s[1], f);
  }
}

// Raktai, kurių nuskaitymas iš kodo nemato, su priežastimi.
const INDIRECT: Record<string, string> = {
  "lang.lt": "t(locale) LanguageSwitcher.tsx",
  "lang.en": "t(locale) LanguageSwitcher.tsx",
  "lang.de": "t(locale) LanguageSwitcher.tsx",
  "theme.default": "t(name) ThemePicker.tsx",
  "theme.neon": "t(name) ThemePicker.tsx",
  "theme.sunset": "t(name) ThemePicker.tsx",
  "theme.emerald": "t(name) ThemePicker.tsx",
  "theme.rose": "t(name) ThemePicker.tsx",
  "feedback.error": "t(error) FeedbackForm.tsx",
  "feedback.tooFast": "t(error) FeedbackForm.tsx",
  "feedback.empty": "t(error) FeedbackForm.tsx",
};

test("visose kalbose tie patys raktai ir netuščios reikšmės", () => {
  const base = flat(load("lt"));
  for (const l of LOCALES) {
    const cur = flat(load(l));
    assert.deepEqual(cur.map(([k]) => k).sort(), base.map(([k]) => k).sort(), `${l}.json`);
    assert.deepEqual(cur.filter(([, v]) => !v.trim()), [], `${l}.json tuščios reikšmės`);
  }
});

test("visose kalbose tie patys kintamieji", () => {
  const vars = (s: string) => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1]))].filter((v) => /^[a-z]/.test(v)).sort();
  const base = new Map(flat(load("lt")));
  for (const l of LOCALES)
    for (const [k, v] of flat(load(l))) {
      const names = (s: string) => vars(s.replace(/(one|few|many|other|zero|=\d+)\s*\{[^{}]*\}/g, ""));
      assert.deepEqual(names(v), names(base.get(k) ?? ""), `${l}: ${k}`);
    }
});

test("kiekvienas kode naudojamas raktas yra messages", () => {
  assert.ok(literals.size > 200, `nuskaityta tik ${literals.size} raktų – skaitytuvas sugedo`);
  const keys = new Set(flat(load("lt")).map(([k]) => k));
  const missing = [...literals].filter(([k]) => !keys.has(k)).map(([k, f]) => `${k} (${f})`);
  assert.deepEqual(missing, []);
  const dead = patterns.filter((p) => ![...keys].some((k) => p.test(k))).map(String);
  assert.deepEqual(dead, [], "šablonai be nė vieno rakto");
});

test("šablonai turi pastovią vardų srities dalį (kitaip tiktų bet kuriam raktui)", () => {
  assert.deepEqual(patterns.map((p) => p.source).filter((p) => p.startsWith("^\\w+")), []);
});

test("messages neturi nenaudojamų raktų", () => {
  const unused = flat(load("lt"))
    .map(([k]) => k)
    .filter((k) => !literals.has(k) && !patterns.some((p) => p.test(k)) && !(k in INDIRECT));
  assert.deepEqual(unused, []);
});
