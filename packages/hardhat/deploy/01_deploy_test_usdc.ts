import { HardhatRuntimeEnvironment } from "hardhat/types";
import { DeployFunction } from "hardhat-deploy/types";

/**
 * Deploy TestUSDC for x402 payment testing on Story Testnet
 *
 * Usage:
 *   yarn deploy --network storyAeneid --tags TestUSDC
 *
 * This will:
 *   1. Deploy TestUSDC contract
 *   2. Mint 100,000,000 tUSDC to deployer
 *   3. Output the contract address for x402 configuration
 */
const deployTestUSDC: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy, log } = hre.deployments;

  log("----------------------------------------------------");
  log("Deploying TestUSDC for AutonomyX x402 payments...");
  log("Deployer:", deployer);
  log("Network:", hre.network.name);
  log("----------------------------------------------------");

  const testUSDC = await deploy("TestUSDC", {
    from: deployer,
    log: true,
    autoMine: true,
  });

  log("----------------------------------------------------");
  log(`✅ TestUSDC deployed to: ${testUSDC.address}`);
  log(`📋 Add this to your .env:`);
  log(`   TEST_TOKEN_ADDRESS=${testUSDC.address}`);
  log(`   DEFAULT_PAYMENT_TOKEN=${testUSDC.address}`);
  log("");
  log(`🔗 View on Story Explorer:`);
  log(`   https://aeneid.storyscan.xyz/address/${testUSDC.address}`);
  log("----------------------------------------------------");
  log("");
  log("The deployer has been minted 100,000,000 tUSDC (6 decimals)");
  log("Use the faucet() function to get 10,000 tUSDC for any address");
  log("----------------------------------------------------");
};

export default deployTestUSDC;
deployTestUSDC.tags = ["TestUSDC"];





