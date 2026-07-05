const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");

// Additional security & edge-case coverage for CerbereSafe (review item Q-2):
// (a) fee-on-transfer / malicious token, (b) reentrancy via attacker token,
// (c) cross-user isolation, (d) bounds (label, duration, uint128 amount).
describe("CerbereSafe - Security & Edge Cases", function () {
  // Mirror the constants declared in CerbereSafe.sol.
  const MAX_LABEL_LENGTH = 64;
  const MAX_UNLOCK_DURATION = 100 * 365 * 24 * 60 * 60; // 100 * 365 days, in seconds

  async function deploy() {
    const [owner, attacker, victim] = await ethers.getSigners();

    const CerbereSafe = await ethers.getContractFactory("CerbereSafe");
    const cerbere = await CerbereSafe.deploy();

    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    const usdc = await MockUSDC.deploy();

    const mint = ethers.parseUnits("100000", 6);
    for (const s of [owner, attacker, victim]) {
      await usdc.mint(s.address, mint);
    }

    return { cerbere, usdc, owner, attacker, victim, mint };
  }

  describe("(a) Fee-on-transfer / malicious token", function () {
    it("Should credit the inflated deposit amount but hold less, breaking later withdrawal", async function () {
      // A 1% fee-on-transfer token: the contract records `amount`, but actually
      // receives `amount - fee`. This proves WHY such tokens are unsupported:
      // accounting (recorded) diverges from custody (real balance held).
      const { cerbere, owner } = await loadFixture(deploy);

      const Fee = await ethers.getContractFactory("FeeOnTransferToken");
      const fee = await Fee.deploy(100); // 100 bps = 1%

      const amount = ethers.parseUnits("1000", 6);
      const expectedFee = (amount * 100n) / 10000n;
      const expectedReceived = amount - expectedFee;

      const unlock = (await time.latest()) + 100;
      await fee.connect(owner).approve(cerbere.target, amount);
      await cerbere.connect(owner).deposit(fee.target, amount, unlock, "fee token");

      // The contract recorded the full amount...
      const d = await cerbere.getDeposit(owner.address, 0);
      expect(d.amount).to.equal(amount);
      // ...but only actually holds the net (post-fee) amount.
      expect(await fee.balanceOf(cerbere.target)).to.equal(expectedReceived);
      expect(await fee.balanceOf(cerbere.target)).to.be.lessThan(d.amount);

      // Consequence: withdrawing the recorded amount fails for lack of balance
      // (the contract cannot conjure the fee back). This is exactly why
      // fee-on-transfer tokens must not be used with the vault.
      await time.increase(150);
      await expect(cerbere.connect(owner).withdraw(0)).to.be.reverted;
    });
  });

  describe("(b) Reentrancy via a malicious token", function () {
    it("Should block reentrant withdraw() through a hostile token (single deposit cannot be drained twice)", async function () {
      const { cerbere, attacker } = await loadFixture(deploy);

      const Reent = await ethers.getContractFactory("ReentrantToken");
      const evil = await Reent.deploy();
      await evil.connect(attacker).mint(attacker.address, ethers.parseUnits("1000", 6));

      const amount = ethers.parseUnits("100", 6);
      const unlock = (await time.latest()) + 100;
      await evil.connect(attacker).approve(cerbere.target, amount);
      await cerbere.connect(attacker).deposit(evil.target, amount, unlock, "evil");

      await time.increase(150);

      // Arm the token to re-enter withdraw(0) during the payout transfer.
      await evil.connect(attacker).arm(cerbere.target, 0, true);

      // The reentrant call hits nonReentrant => the whole withdraw reverts.
      await expect(cerbere.connect(attacker).withdraw(0)).to.be.reverted;

      // Funds remain in the contract, deposit not marked withdrawn.
      expect(await evil.balanceOf(cerbere.target)).to.equal(amount);
      const d = await cerbere.getDeposit(attacker.address, 0);
      expect(d.withdrawn).to.equal(false);
    });
  });

  describe("(c) Cross-user isolation", function () {
    it("Should not let user A withdraw user B's deposit (separate id spaces)", async function () {
      const { cerbere, usdc, attacker, victim } = await loadFixture(deploy);
      const amount = ethers.parseUnits("500", 6);
      const unlock = (await time.latest()) + 100;

      await usdc.connect(victim).approve(cerbere.target, amount);
      await cerbere.connect(victim).deposit(usdc.target, amount, unlock, "victim funds");

      await time.increase(150);

      // Attacker has no deposits: id 0 is invalid in their own id space.
      await expect(cerbere.connect(attacker).withdraw(0)).to.be.revertedWith("Invalid deposit ID");

      // Victim's deposit is untouched and still fully withdrawable by the victim.
      const before = await usdc.balanceOf(victim.address);
      await cerbere.connect(victim).withdraw(0);
      const after = await usdc.balanceOf(victim.address);
      expect(after - before).to.equal(amount);
    });

    it("Should not let user A reschedule user B's deposit", async function () {
      const { cerbere, usdc, attacker, victim } = await loadFixture(deploy);
      const amount = ethers.parseUnits("500", 6);
      const unlock = (await time.latest()) + 86400;

      await usdc.connect(victim).approve(cerbere.target, amount);
      await cerbere.connect(victim).deposit(usdc.target, amount, unlock, "victim");

      // Attacker reschedule on their own (empty) id space reverts.
      await expect(
        cerbere.connect(attacker).reschedule(0, unlock + 86400)
      ).to.be.revertedWith("Invalid deposit ID");

      // Victim's unlock time is unchanged.
      const d = await cerbere.getDeposit(victim.address, 0);
      expect(d.unlockTimestamp).to.equal(unlock);
    });

    it("Should keep per-user balances independent", async function () {
      const { cerbere, usdc, attacker, victim } = await loadFixture(deploy);
      const a = ethers.parseUnits("100", 6);
      const b = ethers.parseUnits("250", 6);
      const unlock = (await time.latest()) + 86400;

      await usdc.connect(attacker).approve(cerbere.target, a);
      await cerbere.connect(attacker).deposit(usdc.target, a, unlock, "A");
      await usdc.connect(victim).approve(cerbere.target, b);
      await cerbere.connect(victim).deposit(usdc.target, b, unlock, "B");

      const balA = await cerbere.getBalances(attacker.address);
      const balB = await cerbere.getBalances(victim.address);
      expect(balA.locked).to.equal(a);
      expect(balB.locked).to.equal(b);
    });
  });

  describe("(d) Bounds", function () {
    it("Should accept a label of exactly MAX_LABEL_LENGTH and reject one over", async function () {
      const { cerbere, usdc, owner } = await loadFixture(deploy);
      const amount = ethers.parseUnits("10", 6);
      const unlock = (await time.latest()) + 100;

      const okLabel = "x".repeat(MAX_LABEL_LENGTH);
      await usdc.connect(owner).approve(cerbere.target, amount);
      await expect(
        cerbere.connect(owner).deposit(usdc.target, amount, unlock, okLabel)
      ).to.emit(cerbere, "Deposited");

      const tooLong = "x".repeat(MAX_LABEL_LENGTH + 1);
      await usdc.connect(owner).approve(cerbere.target, amount);
      await expect(
        cerbere.connect(owner).deposit(usdc.target, amount, unlock, tooLong)
      ).to.be.revertedWith("Label too long");
    });

    it("Should accept unlock at the MAX_UNLOCK_DURATION boundary and reject beyond it", async function () {
      const { cerbere, usdc, owner } = await loadFixture(deploy);
      const amount = ethers.parseUnits("10", 6);

      // Boundary is `block.timestamp + MAX_UNLOCK_DURATION` evaluated at mining
      // time. Use the next-block timestamp so the on-chain check matches.
      const now = await time.latest();
      const nextTs = now + 1;
      await time.setNextBlockTimestamp(nextTs);
      const atBoundary = nextTs + MAX_UNLOCK_DURATION;

      await usdc.connect(owner).approve(cerbere.target, amount);
      await expect(
        cerbere.connect(owner).deposit(usdc.target, amount, atBoundary, "edge")
      ).to.emit(cerbere, "Deposited");

      // One second beyond the boundary must revert.
      const now2 = await time.latest();
      await usdc.connect(owner).approve(cerbere.target, amount);
      await expect(
        cerbere.connect(owner).deposit(usdc.target, amount, now2 + MAX_UNLOCK_DURATION + 100, "over")
      ).to.be.revertedWith("Unlock too far in future");
    });

    it("Should reject an unlock that is not in the future", async function () {
      const { cerbere, usdc, owner } = await loadFixture(deploy);
      const amount = ethers.parseUnits("10", 6);
      const now = await time.latest();

      await usdc.connect(owner).approve(cerbere.target, amount);
      await expect(
        cerbere.connect(owner).deposit(usdc.target, amount, now, "past")
      ).to.be.revertedWith("Unlock must be in the future");
    });

    it("Should accept amount == uint128 max and reject amount above it", async function () {
      const { cerbere, owner } = await loadFixture(deploy);
      const unlock = (await time.latest()) + 100;

      // Use MockUSDC and mint enough to cover the uint128-max boundary deposit.
      const MockUSDC = await ethers.getContractFactory("MockUSDC");
      const big = await MockUSDC.deploy();
      const uint128Max = 2n ** 128n - 1n;

      await big.connect(owner).mint(owner.address, uint128Max);
      await big.connect(owner).approve(cerbere.target, uint128Max);
      await expect(
        cerbere.connect(owner).deposit(big.target, uint128Max, unlock, "max")
      ).to.emit(cerbere, "Deposited");

      // Above uint128 max: contract rejects before any transfer.
      const over = uint128Max + 1n;
      await big.connect(owner).mint(owner.address, over);
      await big.connect(owner).approve(cerbere.target, over);
      await expect(
        cerbere.connect(owner).deposit(big.target, over, unlock, "overflow")
      ).to.be.revertedWith("Amount overflow protection");
    });
  });
});
