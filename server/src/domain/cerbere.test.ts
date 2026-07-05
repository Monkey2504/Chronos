import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canCancel,
  canDeposit,
  canWithdraw,
  isUnlocked,
  validateDepositAmount,
  validateUnlockDate,
  type Coffre,
} from "./cerbere.ts";

const DAY = 86_400;
const sealed = (unlockInDays: number): Coffre => ({
  amountCents: 5000,
  createdAt: 0,
  unlockAt: unlockInDays * DAY,
  status: "sealed",
});

test("#5 — impossible de retirer avant la date", () => {
  const c = sealed(30);
  const now = 10 * DAY;
  assert.equal(isUnlocked(c, now), false);
  assert.equal(canWithdraw(c, now), false);
});

test("#5/#12 — retrait possible une fois la date atteinte", () => {
  const c = sealed(30);
  const now = 30 * DAY;
  assert.equal(isUnlocked(c, now), true);
  assert.equal(canWithdraw(c, now), true);
});

test("#7 — on peut renforcer un coffre scellé, pas après ouverture", () => {
  const c = sealed(30);
  assert.equal(canDeposit(c, 10 * DAY), true);
  assert.equal(canDeposit(c, 30 * DAY), false);
});

test("#7 — l'annulation n'existe jamais", () => {
  assert.equal(canCancel(), false);
});

test("#13 — minimum 10 €", () => {
  assert.throws(() => validateDepositAmount(999));
  assert.doesNotThrow(() => validateDepositAmount(1000));
});

test("#6 — date future obligatoire, aucun plafond de durée", () => {
  assert.throws(() => validateUnlockDate(0, 0));
  assert.doesNotThrow(() => validateUnlockDate(0, 100 * 365 * DAY)); // 100 ans : OK
});
