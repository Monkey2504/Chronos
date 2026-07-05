const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");

const DAY = 86400;

describe("ChronosStreamV2 - Scheduled Release to a Recipient", function () {
  async function deploy() {
    // funder = creator/parent, recipient = kid, keeper = unrelated permissionless caller
    const [funder, recipient, keeper, other] = await ethers.getSigners();

    const Chronos = await ethers.getContractFactory("ChronosStreamV2");
    const chronos = await Chronos.deploy();

    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    const usdc = await MockUSDC.deploy();

    const mint = ethers.parseUnits("10000", 6);
    await usdc.mint(funder.address, mint);
    await usdc.mint(other.address, mint);

    return { chronos, usdc, funder, recipient, keeper, other };
  }

  async function createDailyStream(chronos, usdc, funder, recipient, total, periods) {
    const start = (await time.latest()) + 10;
    await usdc.connect(funder).approve(chronos.target, total);
    await chronos
      .connect(funder)
      .createStream(usdc.target, recipient.address, total, start, DAY, periods, "Allowance");
    return start;
  }

  it("Should create a stream, pull funds from the creator, and store the recipient", async function () {
    const { chronos, usdc, funder, recipient } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    const before = await usdc.balanceOf(funder.address);

    await createDailyStream(chronos, usdc, funder, recipient, total, 7);

    // Funds pulled from the creator (funder), not the recipient.
    expect(await usdc.balanceOf(chronos.target)).to.equal(total);
    expect(before - (await usdc.balanceOf(funder.address))).to.equal(total);

    const s = await chronos.getStream(funder.address, 0);
    expect(s.recipient).to.equal(recipient.address);
    expect(s.token).to.equal(usdc.target);
    expect(s.totalAmount).to.equal(total);
  });

  it("Should allow streaming to yourself (recipient == creator)", async function () {
    const { chronos, usdc, funder } = await loadFixture(deploy);
    const total = ethers.parseUnits("100", 6);
    const start = (await time.latest()) + 10;
    await usdc.connect(funder).approve(chronos.target, total);
    await expect(
      chronos
        .connect(funder)
        .createStream(usdc.target, funder.address, total, start, DAY, 5, "self")
    ).to.emit(chronos, "StreamCreated");
    const s = await chronos.getStream(funder.address, 0);
    expect(s.recipient).to.equal(funder.address);
  });

  it("Should reject a zero-address recipient", async function () {
    const { chronos, usdc, funder } = await loadFixture(deploy);
    const total = ethers.parseUnits("100", 6);
    const start = (await time.latest()) + 10;
    await usdc.connect(funder).approve(chronos.target, total);
    await expect(
      chronos
        .connect(funder)
        .createStream(usdc.target, ethers.ZeroAddress, total, start, DAY, 5, "x")
    ).to.be.revertedWith("Invalid recipient address");
  });

  it("Should vest linearly, one tranche per period", async function () {
    const { chronos, usdc, funder, recipient } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6); // 100 / day over 7 days
    const start = await createDailyStream(chronos, usdc, funder, recipient, total, 7);

    expect(await chronos.vestedAmount(funder.address, 0)).to.equal(0n);

    await time.increaseTo(start + 3 * DAY + 5);
    expect(await chronos.vestedAmount(funder.address, 0)).to.equal(ethers.parseUnits("300", 6));

    await time.increaseTo(start + 7 * DAY + 5);
    expect(await chronos.vestedAmount(funder.address, 0)).to.equal(total);
  });

  it("Should release the vested amount to the RECIPIENT when called by an unrelated keeper", async function () {
    const { chronos, usdc, funder, recipient, keeper } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    const start = await createDailyStream(chronos, usdc, funder, recipient, total, 7);

    await time.increaseTo(start + 2 * DAY + 5);

    const recipBefore = await usdc.balanceOf(recipient.address);
    const keeperBefore = await usdc.balanceOf(keeper.address);
    const funderBefore = await usdc.balanceOf(funder.address);

    // Permissionless: a third, unrelated address triggers the payout.
    await expect(chronos.connect(keeper).release(funder.address, 0))
      .to.emit(chronos, "Released")
      .withArgs(funder.address, 0, recipient.address, usdc.target, ethers.parseUnits("200", 6));

    // Money landed on the recipient ONLY.
    expect((await usdc.balanceOf(recipient.address)) - recipBefore).to.equal(
      ethers.parseUnits("200", 6)
    );
    // Caller (keeper) got nothing.
    expect(await usdc.balanceOf(keeper.address)).to.equal(keeperBefore);
    // Creator (funder) got nothing back.
    expect(await usdc.balanceOf(funder.address)).to.equal(funderBefore);
  });

  it("Should never release more than vested, and a second back-to-back release pays ~0", async function () {
    const { chronos, usdc, funder, recipient, keeper } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    const start = await createDailyStream(chronos, usdc, funder, recipient, total, 7);

    await time.increaseTo(start + 2 * DAY + 5);

    const before = await usdc.balanceOf(recipient.address);
    await chronos.connect(keeper).release(funder.address, 0);
    const after = await usdc.balanceOf(recipient.address);
    expect(after - before).to.equal(ethers.parseUnits("200", 6)); // exactly 2 tranches, not more

    // Releasing again immediately yields nothing.
    await expect(chronos.connect(keeper).release(funder.address, 0)).to.be.revertedWith(
      "Nothing to release"
    );

    // After full vesting, the remainder flows to the recipient and the stream closes.
    await time.increaseTo(start + 7 * DAY + 5);
    const before2 = await usdc.balanceOf(recipient.address);
    await chronos.connect(keeper).release(funder.address, 0);
    const after2 = await usdc.balanceOf(recipient.address);
    expect(after2 - before2).to.equal(ethers.parseUnits("500", 6));

    const s = await chronos.getStream(funder.address, 0);
    expect(s.closed).to.equal(true);
    expect(await usdc.balanceOf(chronos.target)).to.equal(0n);
  });

  it("Should release nothing before the start time", async function () {
    const { chronos, usdc, funder, recipient, keeper } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    await createDailyStream(chronos, usdc, funder, recipient, total, 7); // starts at now + 10
    expect(await chronos.releasable(funder.address, 0)).to.equal(0n);
    await expect(chronos.connect(keeper).release(funder.address, 0)).to.be.revertedWith(
      "Nothing to release"
    );
  });

  it("Should have no cancel / early-exit function (strict lock)", async function () {
    const { chronos } = await loadFixture(deploy);
    const names = chronos.interface.fragments.map((f) => f.name);
    expect(names).to.not.include("cancel");
    expect(names).to.not.include("reclaim");
    // v2 has no msg.sender-paid claim either.
    expect(names).to.not.include("claim");
  });

  it("Should index streams by recipient and return the right ones", async function () {
    const { chronos, usdc, funder, recipient, other } = await loadFixture(deploy);

    // funder -> recipient (two streams), other -> recipient (one stream)
    await createDailyStream(chronos, usdc, funder, recipient, ethers.parseUnits("100", 6), 5);
    await createDailyStream(chronos, usdc, funder, recipient, ethers.parseUnits("200", 6), 5);
    const start = (await time.latest()) + 10;
    await usdc.connect(other).approve(chronos.target, ethers.parseUnits("300", 6));
    await chronos
      .connect(other)
      .createStream(usdc.target, recipient.address, ethers.parseUnits("300", 6), start, DAY, 5, "x");

    expect(await chronos.getRecipientStreamCount(recipient.address)).to.equal(3n);
    const refs = await chronos.getStreamsForRecipient(recipient.address);
    expect(refs.length).to.equal(3);
    expect(refs[0].creator).to.equal(funder.address);
    expect(refs[0].streamId).to.equal(0n);
    expect(refs[1].creator).to.equal(funder.address);
    expect(refs[1].streamId).to.equal(1n);
    expect(refs[2].creator).to.equal(other.address);
    expect(refs[2].streamId).to.equal(0n);

    // Resolving a ref yields the full stream with the correct amount.
    const s = await chronos.getStream(refs[2].creator, refs[2].streamId);
    expect(s.totalAmount).to.equal(ethers.parseUnits("300", 6));

    // The funder, who is not a recipient here, has an empty recipient index.
    expect(await chronos.getRecipientStreamCount(funder.address)).to.equal(0n);
  });

  it("Should isolate streams between creators and reject invalid ids", async function () {
    const { chronos, usdc, funder, recipient, other } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    await createDailyStream(chronos, usdc, funder, recipient, total, 7);

    // `other` has no streams → a bad id and another creator's id revert.
    await expect(chronos.release(other.address, 0)).to.be.revertedWith("Invalid stream ID");
    await expect(chronos.releasable(other.address, 0)).to.be.revertedWith("Invalid stream ID");
    await expect(chronos.release(funder.address, 1)).to.be.revertedWith("Invalid stream ID");
  });

  it("Should report aggregate stream balances for the creator", async function () {
    const { chronos, usdc, funder, recipient } = await loadFixture(deploy);
    const total = ethers.parseUnits("700", 6);
    const start = await createDailyStream(chronos, usdc, funder, recipient, total, 7);

    await time.increaseTo(start + 2 * DAY + 5);
    const { locked, releasableNow, withdrawn } = await chronos.getStreamBalances(funder.address);
    expect(releasableNow).to.equal(ethers.parseUnits("200", 6));
    expect(locked).to.equal(ethers.parseUnits("500", 6));
    expect(withdrawn).to.equal(0n);
  });

  it("Should leave no dust when amount is not divisible by periods", async function () {
    const { chronos, usdc, funder, recipient, keeper } = await loadFixture(deploy);
    const total = ethers.parseUnits("100", 6); // 100 over 3 periods → 33.333333… each
    const start = await createDailyStream(chronos, usdc, funder, recipient, total, 3);

    await time.increaseTo(start + DAY + 5);
    await chronos.connect(keeper).release(funder.address, 0);
    await time.increaseTo(start + 2 * DAY + 5);
    await chronos.connect(keeper).release(funder.address, 0);
    await time.increaseTo(start + 3 * DAY + 5);

    const before = await usdc.balanceOf(recipient.address);
    await chronos.connect(keeper).release(funder.address, 0); // final tranche sweeps remainder
    const after = await usdc.balanceOf(recipient.address);

    expect(await usdc.balanceOf(chronos.target)).to.equal(0n);
    const s = await chronos.getStream(funder.address, 0);
    expect(s.closed).to.equal(true);
    expect(s.withdrawnAmount).to.equal(total);
    expect(after - before).to.equal(ethers.parseUnits("33.333334", 6));
  });

  it("Should reject invalid parameters (mirrors v1 bounds)", async function () {
    const { chronos, usdc, funder, recipient } = await loadFixture(deploy);
    const start = (await time.latest()) + 10;
    const total = ethers.parseUnits("700", 6);
    const r = recipient.address;
    await usdc.connect(funder).approve(chronos.target, total);

    await expect(
      chronos.connect(funder).createStream(usdc.target, r, 0, start, DAY, 7, "x")
    ).to.be.revertedWith("Amount must be > 0");
    await expect(
      chronos.connect(funder).createStream(ethers.ZeroAddress, r, total, start, DAY, 7, "x")
    ).to.be.revertedWith("Invalid token address");
    await expect(
      chronos.connect(funder).createStream(usdc.target, r, total, start, 0, 7, "x")
    ).to.be.revertedWith("Period must be > 0");
    await expect(
      chronos.connect(funder).createStream(usdc.target, r, total, start, DAY, 0, "x")
    ).to.be.revertedWith("Invalid period count");
    await expect(
      chronos.connect(funder).createStream(usdc.target, r, total, start, DAY, 1001, "x")
    ).to.be.revertedWith("Invalid period count");
    await expect(
      chronos.connect(funder).createStream(usdc.target, r, total, start, DAY, 7, "x".repeat(65))
    ).to.be.revertedWith("Label too long");
  });

  describe("Reentrancy", function () {
    it("Should block a reentrant release() via a hostile token (recipient = the token)", async function () {
      const { chronos, funder } = await loadFixture(deploy);

      const Reent = await ethers.getContractFactory("ReentrantTokenV2");
      const evil = await Reent.deploy();
      await evil.mint(funder.address, ethers.parseUnits("1000", 6));

      const total = ethers.parseUnits("700", 6);
      const start = (await time.latest()) + 10;

      // The recipient must be a contract that re-enters on receiving tokens, so
      // we make the token itself the recipient and arm it to re-enter release().
      await evil.connect(funder).approve(chronos.target, total);
      await chronos
        .connect(funder)
        .createStream(evil.target, evil.target, total, start, DAY, 7, "evil");

      await time.increaseTo(start + 2 * DAY + 5);

      // Arm the token to re-enter release(funder, 0) during the outbound payout.
      await evil.arm(chronos.target, funder.address, 0);

      // The reentrant call hits nonReentrant => the whole release reverts.
      await expect(chronos.release(funder.address, 0)).to.be.reverted;

      // Nothing left the contract; stream not advanced.
      expect(await evil.balanceOf(chronos.target)).to.equal(total);
      const s = await chronos.getStream(funder.address, 0);
      expect(s.withdrawnAmount).to.equal(0n);
      expect(s.closed).to.equal(false);
    });
  });
});
