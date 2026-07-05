const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");

const DAY = 86400;

describe("ChronosStream - Scheduled Release", function () {
  async function deploy() {
    const [owner, addr1] = await ethers.getSigners();

    const Chronos = await ethers.getContractFactory("ChronosStream");
    const chronos = await Chronos.deploy();

    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    const usdc = await MockUSDC.deploy();

    const mint = ethers.parseUnits("10000", 6);
    await usdc.mint(owner.address, mint);
    await usdc.mint(addr1.address, mint);

    return { chronos, usdc, owner, addr1 };
  }

  async function createDailyStream(chronos, usdc, addr, total, periods) {
    const start = (await time.latest()) + 10;
    await usdc.connect(addr).approve(chronos.target, total);
    await chronos.connect(addr).createStream(usdc.target, total, start, DAY, periods, "Salaire");
    return start;
  }

  it("Should create a stream and pull the full amount", async function () {
    const { chronos, usdc, addr1 } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    await createDailyStream(chronos, usdc, addr1, total, 7);
    expect(await usdc.balanceOf(chronos.target)).to.equal(total);
  });

  it("Should vest linearly, one tranche per period", async function () {
    const { chronos, usdc, addr1 } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6); // 100 / day over 7 days
    const start = await createDailyStream(chronos, usdc, addr1, total, 7);

    expect(await chronos.vestedAmount(addr1.address, 0)).to.equal(0n);

    await time.increaseTo(start + 3 * DAY + 5);
    expect(await chronos.vestedAmount(addr1.address, 0)).to.equal(ethers.parseUnits("300", 6));

    await time.increaseTo(start + 7 * DAY + 5);
    expect(await chronos.vestedAmount(addr1.address, 0)).to.equal(total);
  });

  it("Should claim only the vested-unclaimed portion", async function () {
    const { chronos, usdc, addr1 } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    const start = await createDailyStream(chronos, usdc, addr1, total, 7);

    await time.increaseTo(start + 2 * DAY + 5);
    let before = await usdc.balanceOf(addr1.address);
    await chronos.connect(addr1).claim(0);
    let after = await usdc.balanceOf(addr1.address);
    expect(after - before).to.equal(ethers.parseUnits("200", 6));

    // Claiming again immediately yields nothing.
    await expect(chronos.connect(addr1).claim(0)).to.be.revertedWith("Nothing to claim");

    // After full vesting, the remainder is claimable.
    await time.increaseTo(start + 7 * DAY + 5);
    before = await usdc.balanceOf(addr1.address);
    await chronos.connect(addr1).claim(0);
    after = await usdc.balanceOf(addr1.address);
    expect(after - before).to.equal(ethers.parseUnits("500", 6));

    const s = await chronos.getStream(addr1.address, 0);
    expect(s.closed).to.equal(true);
  });

  it("Should have no early exit (no cancel function)", async function () {
    const { chronos } = await loadFixture(deploy);
    // The commitment device has no escape hatch: cancel must not exist.
    expect(chronos.interface.fragments.some((f) => f.name === "cancel")).to.equal(false);
  });

  it("Should report aggregate stream balances", async function () {
    const { chronos, usdc, addr1 } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    const start = await createDailyStream(chronos, usdc, addr1, total, 7);

    await time.increaseTo(start + 2 * DAY + 5);
    const { locked, claimableNow, withdrawn } = await chronos.getStreamBalances(addr1.address);
    expect(claimableNow).to.equal(ethers.parseUnits("200", 6));
    expect(locked).to.equal(ethers.parseUnits("500", 6));
    expect(withdrawn).to.equal(0n);
  });

  it("Should reject invalid parameters", async function () {
    const { chronos, usdc, addr1 } = await loadFixture(deploy);
    const start = (await time.latest()) + 10;
    const total = ethers.parseUnits("700", 6);
    await usdc.connect(addr1).approve(chronos.target, total);

    await expect(
      chronos.connect(addr1).createStream(usdc.target, total, start, 0, 7, "x")
    ).to.be.revertedWith("Period must be > 0");

    await expect(
      chronos.connect(addr1).createStream(usdc.target, total, start, DAY, 0, "x")
    ).to.be.revertedWith("Invalid period count");
  });

  it("Should reject zero amount, zero token, over-long label and too many periods", async function () {
    const { chronos, usdc, addr1 } = await loadFixture(deploy);
    const start = (await time.latest()) + 10;
    const total = ethers.parseUnits("700", 6);
    await usdc.connect(addr1).approve(chronos.target, total);

    await expect(
      chronos.connect(addr1).createStream(usdc.target, 0, start, DAY, 7, "x")
    ).to.be.revertedWith("Amount must be > 0");

    await expect(
      chronos.connect(addr1).createStream(ethers.ZeroAddress, total, start, DAY, 7, "x")
    ).to.be.revertedWith("Invalid token address");

    await expect(
      chronos.connect(addr1).createStream(usdc.target, total, start, DAY, 7, "x".repeat(65))
    ).to.be.revertedWith("Label too long");

    await expect(
      chronos.connect(addr1).createStream(usdc.target, total, start, DAY, 1001, "x")
    ).to.be.revertedWith("Invalid period count");
  });

  it("Should claim nothing before the start time", async function () {
    const { chronos, usdc, addr1 } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    await createDailyStream(chronos, usdc, addr1, total, 7); // starts at now + 10
    expect(await chronos.claimable(addr1.address, 0)).to.equal(0n);
    await expect(chronos.connect(addr1).claim(0)).to.be.revertedWith("Nothing to claim");
  });

  it("Should treat a start in the past as already vesting", async function () {
    const { chronos, usdc, addr1 } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6); // 100 / day over 7 days
    const start = (await time.latest()) - 3 * DAY - 100; // 3 full periods already elapsed
    await usdc.connect(addr1).approve(chronos.target, total);
    await chronos.connect(addr1).createStream(usdc.target, total, start, DAY, 7, "Backdated");
    expect(await chronos.vestedAmount(addr1.address, 0)).to.equal(ethers.parseUnits("300", 6));
  });

  it("Should leave no dust when amount is not divisible by periods", async function () {
    const { chronos, usdc, addr1 } = await loadFixture(deploy);
    const total = ethers.parseUnits("100", 6); // 100 over 3 periods → 33.333333… each
    const start = await createDailyStream(chronos, usdc, addr1, total, 3);

    await time.increaseTo(start + DAY + 5);
    await chronos.connect(addr1).claim(0);
    await time.increaseTo(start + 2 * DAY + 5);
    await chronos.connect(addr1).claim(0);
    await time.increaseTo(start + 3 * DAY + 5);

    const before = await usdc.balanceOf(addr1.address);
    await chronos.connect(addr1).claim(0); // final tranche sweeps the rounding remainder
    const after = await usdc.balanceOf(addr1.address);

    // Everything is out: nothing stuck in the contract, stream closed, total returned exactly.
    expect(await usdc.balanceOf(chronos.target)).to.equal(0n);
    const s = await chronos.getStream(addr1.address, 0);
    expect(s.closed).to.equal(true);
    expect(s.withdrawnAmount).to.equal(total);
    expect(after - before).to.equal(ethers.parseUnits("33.333334", 6));
  });

  it("Should isolate streams between users and reject invalid ids", async function () {
    const { chronos, usdc, owner, addr1 } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    await createDailyStream(chronos, usdc, addr1, total, 7);

    // owner has no streams → both a bad id and another user's id revert.
    await expect(chronos.connect(owner).claim(0)).to.be.revertedWith("Invalid stream ID");
    await expect(chronos.claimable(owner.address, 0)).to.be.revertedWith("Invalid stream ID");
    await expect(chronos.connect(addr1).claim(1)).to.be.revertedWith("Invalid stream ID");
  });
});
