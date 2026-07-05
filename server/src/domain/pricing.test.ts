import { test } from "node:test";
import assert from "node:assert/strict";
import { priceOperation, DEFAULT_MARKUP } from "./pricing.ts";

test("#14 — facture 3× le coût réel", () => {
  const f = priceOperation(100);
  assert.equal(f.multiplier, DEFAULT_MARKUP);
  assert.equal(f.feeCents, 300); // 100 c de coût → 3 € facturés
  assert.equal(f.marginCents, 200); // marge = 2× le coût
});

test("#14 — facteur paramétrable", () => {
  assert.equal(priceOperation(150, 2).feeCents, 300);
});

test("coût nul → frais nuls, marge nulle", () => {
  const f = priceOperation(0);
  assert.equal(f.feeCents, 0);
  assert.equal(f.marginCents, 0);
});

test("refuse un coût négatif ou un facteur < 1", () => {
  assert.throws(() => priceOperation(-1));
  assert.throws(() => priceOperation(100, 0.5));
});
