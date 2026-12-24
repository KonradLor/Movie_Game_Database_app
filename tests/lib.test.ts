import assert from "node:assert/strict";
import { test } from "node:test";
import { fold, parseFriendCode, sameWork, verbKey } from "../src/lib/activity";
import { canonicalTag, GENRES, genreLabel, genreLabels } from "../src/lib/genres";
import { isPosterUpload, isPosterUrl, posterSrc } from "../src/lib/poster";
import { canViewItem, DEFAULT_VISIBILITY, apiVisibility, parseVisibility, publicName } from "../src/lib/visibility";

test("NFR-07: kas mato įrašą", () => {
  const item = (visibility: "EVERYONE" | "PUBLIC" | "PRIVATE" | "UNLISTED") => ({ userId: "a", visibility });
  // [matomumas, savininkas, draugas, svetimas, lankytojas]
  const table = [
    ["EVERYONE", true, true, true, true],
    ["PUBLIC", true, true, false, false],
    ["PRIVATE", true, false, false, false],
    ["UNLISTED", true, false, false, false],
  ] as const;
  for (const [v, owner, friend, stranger, visitor] of table) {
    assert.equal(canViewItem(item(v), "a", false), owner, `${v} savininkas`);
    assert.equal(canViewItem(item(v), "b", true), friend, `${v} draugas`);
    assert.equal(canViewItem(item(v), "b", false), stranger, `${v} svetimas`);
    assert.equal(canViewItem(item(v), null, false), visitor, `${v} lankytojas`);
  }
  assert.equal(DEFAULT_VISIBILITY, "PUBLIC");
  assert.equal(parseVisibility("betkas", "PRIVATE"), "PRIVATE");
});

test("viešas vardas niekada nėra el. paštas", () => {
  assert.equal(publicName("vardas@example.com"), null);
  assert.equal(publicName(null), null);
  assert.equal(publicName("Eglė"), "Eglė");
});

test("paieška be lietuviškų raidžių", () => {
  assert.ok(fold("Žaislų istorija").includes(fold("zaislu")));
  assert.ok(fold("BUNKERIS").includes(fold("bunkeri")));
});

test("žanrai: vienareikšmiai ir verčiami", () => {
  for (const col of [0, 1, 2]) {
    const names = GENRES.map((g) => g[col].toLowerCase());
    const dup = names.filter((n, i) => names.indexOf(n) !== i);
    assert.deepEqual(dup, [], `stulpelis ${col}`);
  }
  assert.equal(genreLabel(canonicalTag("Komödie"), "lt"), genreLabel("Comedy", "lt"));
  assert.equal(genreLabels(["Drama", "drama"], "lt").length, 1);
  assert.equal(genreLabel("su draugais", "en"), "su draugais");
});

test("plakatai: dydis ir leidžiami adresai", () => {
  assert.equal(posterSrc("https://image.tmdb.org/t/p/w500/a.jpg"), "https://image.tmdb.org/t/p/w342/a.jpg");
  assert.equal(isPosterUrl("javascript:alert(1)"), false);
  assert.equal(isPosterUrl("https://example.com/a.jpg"), true);
  assert.equal(isPosterUpload("data:image/svg+xml;base64,PHN2Zz4="), false);
  assert.equal(isPosterUpload("data:text/html;base64,PGI+"), false);
});

test("veiklos veiksmažodis pagal būseną", () => {
  assert.equal(verbKey("GAME", "PLAYING"), "playingNow");
  assert.equal(verbKey("MOVIE", "WATCHED", 4), "rated");
  assert.equal(verbKey("MOVIE", "WATCHED", null), "watched");
  assert.equal(verbKey("GAME", "WATCHLIST"), "wantsToPlay");
});

test("draugo kodas priimamas ir su grotelėmis", () => {
  assert.equal(parseFriendCode("#25"), 25);
  assert.equal(parseFriendCode(" 25 "), 25);
  for (const bad of ["", "#", "abc", "2x", null]) assert.equal(parseFriendCode(bad), null);
});

test("tas pats kūrinys: šaltinio id svarbesnis už pavadinimą", () => {
  assert.equal(sameWork({ title: "Dune", tmdbId: 841 }, { title: "Dune", tmdbId: 438631 }), false);
  assert.equal(sameWork({ title: "Kopa", tmdbId: 841 }, { title: "Dune", tmdbId: 841 }), true);
  assert.equal(sameWork({ title: "dune" }, { title: "Dune", tmdbId: 841 }), true);
});

test("API matomumas: senas ar nežinomas lygis neišplečia matomumo", () => {
  assert.equal(apiVisibility("UNLISTED"), "PRIVATE");
  assert.equal(apiVisibility("bet kas"), "PRIVATE");
  assert.equal(apiVisibility("EVERYONE"), "EVERYONE");
  assert.equal(apiVisibility(undefined), undefined);
});
