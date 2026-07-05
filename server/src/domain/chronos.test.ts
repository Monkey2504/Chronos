import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dueCents,
  lockedCents,
  nextReleaseAt,
  perPeriodCents,
  validateStream,
  vestedCents,
  vestedPeriods,
  PERIOD_SECONDS,
  type Stream,
} from "./chronos.ts";

// 700 € sur 7 jours = 100 €/jour
const stream = (over: Partial<Stream> = {}): Stream => ({
  totalCents: 70_000,
  startAt: 0,
  cadence: "day",
  totalPeriods: 7,
  paidPeriods: 0,
  ...over,
});

const DAY = PERIOD_SECONDS.day;

test("#8 — tranche par période", () => {
  assert.equal(perPeriodCents(stream()), 10_000); // 100 €
});

test("rien n'est débloqué au départ", () => {
  const s = stream();
  assert.equal(vestedPeriods(s, 0), 0);
  assert.equal(vestedCents(s, 0), 0);
  assert.equal(lockedCents(s, 0), 70_000);
});

test("#9 — au milieu, seule la part échue est atteignable", () => {
  const s = stream();
  const now = 3 * DAY; // 3 tranches échues
  assert.equal(vestedCents(s, now), 30_000);
  assert.equal(lockedCents(s, now), 40_000); // le reste reste verrouillé
});

test("#10 — tranches échues à virer, en tenant compte des déjà payées", () => {
  const s = stream({ paidPeriods: 2 });
  const now = 3 * DAY; // 3 échues, 2 déjà virées → 1 due
  assert.equal(dueCents(s, now), 10_000);
});

test("à la fin, tout est débloqué et plus rien de verrouillé", () => {
  const s = stream();
  const now = 7 * DAY;
  assert.equal(vestedCents(s, now), 70_000);
  assert.equal(lockedCents(s, now), 0);
  assert.equal(nextReleaseAt(s, now), null);
});

test("la dernière tranche solde le reste (montant non divisible)", () => {
  // 100 € sur 3 → 33,33… : tranches de 33 €, la dernière solde à 100 €
  const s = stream({ totalCents: 10_000, totalPeriods: 3 });
  assert.equal(perPeriodCents(s), 3_333);
  assert.equal(vestedCents(s, 3 * DAY), 10_000); // pas de centime perdu
});

test("#13 — minimum 10 € et au moins 2 versements", () => {
  assert.throws(() => validateStream(999, 7));
  assert.throws(() => validateStream(10_000, 1));
  assert.doesNotThrow(() => validateStream(10_000, 7));
});
