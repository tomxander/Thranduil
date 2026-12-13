import assert from "node:assert/strict";
import { test } from "node:test";

import { addVeil, rule, shapeRule, veilCss, veilKey, veilRule } from "../hide/veil.js";

const NOT = ":not(#office-veiled):not(#office-veiled):not(#office-veiled)";

test("rule: Search's specificity trick, display none", () => {
  assert.equal(rule("#a"), `:is(#a)${NOT} { display: none !important; }`);
});

test("veilCss of an empty list is empty", () => {
  assert.equal(veilCss([]), "");
});

test("veilCss joins one rule per veil, leaving out the spared one", () => {
  const css = veilCss([{ selector: "#a" }, { selector: ".b" }], ".b");
  assert.equal(css, rule("#a"));
});

test("veilKey: FNV-1a of selector and print, base 36, as Search", () => {
  // FNV-1a 32-bit of "#a\n" is 0x46dbaee5... computed independently below.
  let h = 2166136261;
  for (const b of new TextEncoder().encode("#a\n")) h = Math.imul(h ^ b, 16777619) >>> 0;
  assert.equal(veilKey({ selector: "#a" }), "v" + h.toString(36));
  assert.notEqual(veilKey({ selector: "#a", print: "x" }), veilKey({ selector: "#a" }));
});

test("a veil with a print is guarded and aimed at its mark", () => {
  const v = { selector: "div:nth-of-type(2)", print: "Buy now", family: "div.card" };
  const key = veilKey(v);
  const css = veilRule(v);
  const guard = css.split("\n")[0];
  assert.match(guard, /^\/\*office-guard \{.*\}\*\/$/);
  assert.deepEqual(JSON.parse(guard.slice("/*office-guard ".length, -2).replaceAll("\\/", "/")),
    { k: key, s: v.selector, p: v.print, f: v.family });
  assert.equal(css.split("\n")[1], rule(`[data-office-veiled~="${key}"]`));
});

test("a print with */ can't end the guard comment early", () => {
  assert.doesNotMatch(veilRule({ selector: "#a", print: "a */ b" }).split("\n")[0].slice(2, -2), /\*\//);
});

test("an empty print is no print", () => {
  assert.equal(veilRule({ selector: "#a", print: "" }), rule("#a"));
});

test("shapeRule moves and resizes", () => {
  assert.equal(shapeRule("#a", { dx: 10, dy: -4 }),
    `:is(#a)${NOT} { translate: 10px -4px !important; }`);
  assert.equal(shapeRule("#a", { width: 300.4 }),
    `:is(#a)${NOT} { box-sizing: border-box !important; width: 300px !important; ` +
    "max-width: none !important; min-width: 0 !important; flex: none !important; }");
});

test("addVeil ignores a selector already hidden, and reshapes a shaped one", () => {
  const list = [{ selector: "#a", label: "A" }];
  assert.equal(addVeil(list, { selector: "#a", label: "A again" }), null);
  const shaped = addVeil([{ selector: "#b", label: "B", shape: { dx: 1 } }],
    { selector: "#b", label: "B", shape: { width: 5 } });
  assert.deepEqual(shaped[0].shape, { width: 5, dx: 1 });
  assert.equal(shaped[0].label, "Moved and resized · B");
  assert.equal(addVeil(list, { selector: "#c", label: "C" }).length, 2);
});
