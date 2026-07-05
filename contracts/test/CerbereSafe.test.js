const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");

describe("CerbereSafe - Comprehensive Test Suite", function () {
  async function deployContracts() {
    const [owner, addr1, addr2] = await ethers.getSigners();

    const CerbereSafe = await ethers.getContractFactory("CerbereSafe");
    const cerbere = await CerbereSafe.deploy();

    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    const usdc = await MockUSDC.deploy();

    const mintAmount = ethers.parseUnits("10000", 6);
    await usdc.mint(owner.address, mintAmount);
    await usdc.mint(addr1.address, mintAmount);
    await usdc.mint(addr2.address, mintAmount);

    return { cerbere, usdc, owner, addr1, addr2, mintAmount };
  }

  describe("Basic Functionality", function () {
    it("Should deposit tokens successfully and pull funds", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 86400 * 30;
      const depositAmount = ethers.parseUnits("100", 6);

      await usdc.connect(addr1).approve(cerbere.target, depositAmount);
      await expect(
        cerbere.connect(addr1).deposit(usdc.target, depositAmount, unlockTime, "Savings")
      ).to.emit(cerbere, "Deposited");

      expect(await usdc.balanceOf(cerbere.target)).to.equal(depositAmount);
    });

    it("Should reject zero amount", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 86400 * 30;

      await expect(
        cerbere.connect(addr1).deposit(usdc.target, 0, unlockTime, "Test")
      ).to.be.revertedWith("Amount must be > 0");
    });

    it("Should reject withdrawal before unlock", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 86400 * 30;
      const depositAmount = ethers.parseUnits("100", 6);

      await usdc.connect(addr1).approve(cerbere.target, depositAmount);
      await cerbere.connect(addr1).deposit(usdc.target, depositAmount, unlockTime, "Test");

      await expect(cerbere.connect(addr1).withdraw(0)).to.be.revertedWith("Still locked");
    });

    it("Should withdraw and return funds after unlock", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 100;
      const depositAmount = ethers.parseUnits("100", 6);

      await usdc.connect(addr1).approve(cerbere.target, depositAmount);
      await cerbere.connect(addr1).deposit(usdc.target, depositAmount, unlockTime, "Test");

      await time.increase(150);
      const before = await usdc.balanceOf(addr1.address);
      await cerbere.connect(addr1).withdraw(0);
      const after = await usdc.balanceOf(addr1.address);

      expect(after - before).to.equal(depositAmount);
      await expect(cerbere.connect(addr1).withdraw(0)).to.be.revertedWith("Already withdrawn");
    });
  });

  describe("Batch Withdrawals", function () {
    it("Should withdraw multiple deposits AND transfer the funds", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 100;
      const depositAmount = ethers.parseUnits("100", 6);

      for (let i = 0; i < 3; i++) {
        await usdc.connect(addr1).approve(cerbere.target, depositAmount);
        await cerbere.connect(addr1).deposit(usdc.target, depositAmount, unlockTime, `Deposit ${i}`);
      }

      await time.increase(150);
      const before = await usdc.balanceOf(addr1.address);
      await expect(cerbere.connect(addr1).withdrawBatch([0, 1, 2])).to.emit(cerbere, "BatchWithdrawn");
      const after = await usdc.balanceOf(addr1.address);

      // The critical regression: the batch must actually move the tokens back.
      expect(after - before).to.equal(depositAmount * 3n);
      expect(await usdc.balanceOf(cerbere.target)).to.equal(0n);
    });

    it("Should revert the whole batch if one deposit is still locked", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const now = await time.latest();
      const amount = ethers.parseUnits("100", 6);

      await usdc.connect(addr1).approve(cerbere.target, amount);
      await cerbere.connect(addr1).deposit(usdc.target, amount, now + 100, "soon");
      await usdc.connect(addr1).approve(cerbere.target, amount);
      await cerbere.connect(addr1).deposit(usdc.target, amount, now + 100000, "later");

      await time.increase(150);
      await expect(cerbere.connect(addr1).withdrawBatch([0, 1])).to.be.revertedWith("Still locked");
    });
  });

  describe("Rescheduling", function () {
    it("Should reschedule (extend) a deposit", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 86400 * 30;
      const newUnlockTime = unlockTime + 86400 * 30;
      const depositAmount = ethers.parseUnits("100", 6);

      await usdc.connect(addr1).approve(cerbere.target, depositAmount);
      await cerbere.connect(addr1).deposit(usdc.target, depositAmount, unlockTime, "Test");

      await expect(cerbere.connect(addr1).reschedule(0, newUnlockTime)).to.emit(cerbere, "Rescheduled");
      const d = await cerbere.getDeposit(addr1.address, 0);
      expect(d.unlockTimestamp).to.equal(newUnlockTime);
    });

    it("Should reject shortening the unlock time", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 86400 * 30;
      const amount = ethers.parseUnits("100", 6);

      await usdc.connect(addr1).approve(cerbere.target, amount);
      await cerbere.connect(addr1).deposit(usdc.target, amount, unlockTime, "Test");

      await expect(
        cerbere.connect(addr1).reschedule(0, unlockTime - 86400)
      ).to.be.revertedWith("Can only extend unlock time");
    });
  });

  describe("No cancellation (strict lock)", function () {
    it("Should have no cancel function (commitment device, no escape hatch)", async function () {
      const { cerbere } = await loadFixture(deployContracts);
      // A sealed deposit must never be breakable before its unlock date.
      expect(cerbere.interface.fragments.some((f) => f.name === "cancel")).to.equal(false);
    });

    it("Should keep funds locked until unlock — withdraw reverts while locked", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 86400 * 30;
      const amount = ethers.parseUnits("100", 6);

      await usdc.connect(addr1).approve(cerbere.target, amount);
      await cerbere.connect(addr1).deposit(usdc.target, amount, unlockTime, "Test");

      await expect(cerbere.connect(addr1).withdraw(0)).to.be.revertedWith("Still locked");
    });
  });

  describe("View Functions", function () {
    it("Should get active deposits", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 100;
      const depositAmount = ethers.parseUnits("100", 6);

      for (let i = 0; i < 3; i++) {
        await usdc.connect(addr1).approve(cerbere.target, depositAmount);
        await cerbere.connect(addr1).deposit(usdc.target, depositAmount, unlockTime, `Deposit ${i}`);
      }

      await time.increase(150);
      await cerbere.connect(addr1).withdraw(0);

      const active = await cerbere.getActiveDeposits(addr1.address);
      expect(active.length).to.equal(2);
    });

    it("Should calculate balances correctly", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 100;
      const depositAmount = ethers.parseUnits("100", 6);

      for (let i = 0; i < 2; i++) {
        await usdc.connect(addr1).approve(cerbere.target, depositAmount);
        await cerbere.connect(addr1).deposit(usdc.target, depositAmount, unlockTime, `Deposit ${i}`);
      }

      let { locked, available } = await cerbere.getBalances(addr1.address);
      expect(locked).to.equal(depositAmount * 2n);
      expect(available).to.equal(0n);

      await time.increase(150);
      ({ locked, available } = await cerbere.getBalances(addr1.address));
      expect(locked).to.equal(0n);
      expect(available).to.equal(depositAmount * 2n);
    });

    it("Should expose the token per deposit (multi-token)", async function () {
      const { cerbere, usdc, addr1 } = await loadFixture(deployContracts);
      const unlockTime = (await time.latest()) + 100;
      const amount = ethers.parseUnits("100", 6);

      await usdc.connect(addr1).approve(cerbere.target, amount);
      await cerbere.connect(addr1).deposit(usdc.target, amount, unlockTime, "Test");

      const d = await cerbere.getDeposit(addr1.address, 0);
      expect(d.token).to.equal(usdc.target);
    });
  });
});
