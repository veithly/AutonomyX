import * as dotenv from "dotenv";
dotenv.config();
import { ethers } from "hardhat";

/**
 * Direct deployment script for TestUSDC on Story Testnet
 *
 * Prerequisites:
 *   1. Set DEPLOYER_PRIVATE_KEY in .env (your wallet private key with IP tokens)
 *   2. Get testnet IP from Story faucet: https://faucet.story.foundation/
 *
 * Usage:
 *   npx hardhat run scripts/deployTestUSDC.ts --network storyAeneid
 */
async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("=".repeat(60));
  console.log("🚀 Deploying TestUSDC to Story Aeneid Testnet");
  console.log("=".repeat(60));
  console.log("Deployer address:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Deployer balance:", ethers.formatEther(balance), "IP");
  console.log("=".repeat(60));

  // Deploy TestUSDC
  console.log("\n📦 Deploying TestUSDC contract...");
  const TestUSDC = await ethers.getContractFactory("TestUSDC");
  const testUSDC = await TestUSDC.deploy();
  await testUSDC.waitForDeployment();

  const contractAddress = await testUSDC.getAddress();
  console.log("✅ TestUSDC deployed to:", contractAddress);

  // Check initial supply
  const deployerBalance = await testUSDC.balanceOf(deployer.address);
  const decimals = await testUSDC.decimals();
  console.log(`\n💰 Deployer balance: ${ethers.formatUnits(deployerBalance, decimals)} tUSDC`);

  // Output configuration
  console.log("\n" + "=".repeat(60));
  console.log("📋 CONFIGURATION - Add to your .env files:");
  console.log("=".repeat(60));
  console.log(`\n# packages/hardhat/.env`);
  console.log(`TEST_USDC_ADDRESS=${contractAddress}`);
  console.log(`\n# packages/nextjs/.env`);
  console.log(`TEST_TOKEN_ADDRESS=${contractAddress}`);
  console.log(`NEXT_PUBLIC_DEFAULT_PAYMENT_TOKEN=${contractAddress}`);

  console.log("\n" + "=".repeat(60));
  console.log("🔗 View on Story Explorer:");
  console.log(`https://aeneid.storyscan.xyz/address/${contractAddress}`);
  console.log("=".repeat(60));

  console.log("\n" + "=".repeat(60));
  console.log("📝 NEXT STEPS:");
  console.log("=".repeat(60));
  console.log("1. Update packages/nextjs/app/page.tsx tokenAddress");
  console.log("2. Update packages/nextjs/app/console/agents/new/page.tsx tokenAddress");
  console.log("3. Set TEST_TOKEN_ADDRESS in your .env");
  console.log("4. The faucet() function allows anyone to get 10,000 tUSDC for testing");
  console.log("=".repeat(60));

  return contractAddress;
}

main()
  .then((address) => {
    console.log("\n✅ Deployment completed successfully!");
    console.log("Contract address:", address);
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });





