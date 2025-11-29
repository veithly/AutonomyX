import { expect } from "chai";
import { ethers } from "hardhat";
import { AgentIdentityRegistry, AgentReceiptRegistry, PaymentVault, TestToken } from "../typechain-types";

describe("Autonomy contracts", () => {
  let identity: AgentIdentityRegistry;
  let receipts: AgentReceiptRegistry;
  let vault: PaymentVault;
  let token: TestToken;
  const tokenUri = "ipfs://token";

  beforeEach(async () => {
    const Identity = await ethers.getContractFactory("AgentIdentityRegistry");
    identity = (await Identity.deploy()) as AgentIdentityRegistry;
    await identity.waitForDeployment();

    const Receipts = await ethers.getContractFactory("AgentReceiptRegistry");
    receipts = (await Receipts.deploy()) as AgentReceiptRegistry;
    await receipts.waitForDeployment();

    const Vault = await ethers.getContractFactory("PaymentVault");
    vault = (await Vault.deploy()) as PaymentVault;
    await vault.waitForDeployment();

    const Token = await ethers.getContractFactory("TestToken");
    token = (await Token.deploy()) as TestToken;
    await token.waitForDeployment();

    // vault owner should be deployer; token minted to deployer
    await token.approve(await vault.getAddress(), ethers.parseEther("1000"));
  });

  it("mints agent identity only from owner", async () => {
    const [deployer, other] = await ethers.getSigners();

    await identity.mintAgentIdentity(deployer.address, deployer.address, tokenUri);
    expect(await identity.nextAgentId()).to.equal(2n);

    const info = await identity.getAgentInfo(1);
    expect(info.owner).to.equal(deployer.address);
    expect(info.org).to.equal(deployer.address);
    expect(info.createdAt).to.be.greaterThan(0n);

    await expect(
      identity.connect(other).mintAgentIdentity(other.address, other.address, tokenUri),
    ).to.be.revertedWithCustomError(identity, "OwnableUnauthorizedAccount");
  });

  it("records receipt only by owner", async () => {
    const [, caller] = await ethers.getSigners();
    const agentId = 1n;
    const amount = ethers.parseUnits("1", 6);
    const reqHash = ethers.keccak256(ethers.toUtf8Bytes("request"));
    const payTx = ethers.ZeroHash;

    await receipts.recordReceipt(agentId, caller.address, await token.getAddress(), amount, reqHash, payTx);
    expect(await receipts.nextReceiptId()).to.equal(2n);

    const stored = await receipts.getReceipt(1);
    expect(stored.agentId).to.equal(agentId);
    expect(stored.caller).to.equal(caller.address);

    await expect(
      receipts.connect(caller).recordReceipt(agentId, caller.address, await token.getAddress(), amount, reqHash, payTx),
    ).to.be.revertedWithCustomError(receipts, "OwnableUnauthorizedAccount");
  });

  it("handles vault deposits and withdrawals", async () => {
    const [, provider] = await ethers.getSigners();
    const tokenAddr = await token.getAddress();
    const vaultAddr = await vault.getAddress();

    const amount = ethers.parseEther("10");
    await token.mint(provider.address, amount);
    await token.connect(provider).approve(vaultAddr, amount);

    await expect(
      vault.connect(provider).depositFor(tokenAddr, 0, provider.address, ethers.ZeroHash),
    ).to.be.revertedWith("amount zero");

    await vault.connect(provider).depositFor(tokenAddr, amount, provider.address, ethers.ZeroHash);
    const balance = await vault.balances(provider.address, tokenAddr);
    expect(balance).to.equal(amount);

    await expect(vault.connect(provider).withdraw(tokenAddr, amount, provider.address)).to.be.revertedWithCustomError(
      vault,
      "OwnableUnauthorizedAccount",
    );

    await vault.withdraw(tokenAddr, amount / 2n, provider.address);
    const remaining = await vault.balances(provider.address, tokenAddr);
    expect(remaining).to.equal(amount / 2n);
  });
});
