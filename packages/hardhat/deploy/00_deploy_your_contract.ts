import { HardhatRuntimeEnvironment } from "hardhat/types";
import { DeployFunction } from "hardhat-deploy/types";

const deployAutonomyContracts: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy, log } = hre.deployments;

  const identity = await deploy("AgentIdentityRegistry", {
    from: deployer,
    log: true,
    autoMine: true,
  });

  const receipt = await deploy("AgentReceiptRegistry", {
    from: deployer,
    log: true,
    autoMine: true,
  });

  const vault = await deploy("PaymentVault", {
    from: deployer,
    log: true,
    autoMine: true,
  });

  const reputation = await deploy("AgentReputationRegistry", {
    from: deployer,
    log: true,
    autoMine: true,
  });

  const validation = await deploy("AgentValidationRegistry", {
    from: deployer,
    log: true,
    autoMine: true,
  });

  log(`AgentIdentityRegistry deployed to ${identity.address}`);
  log(`AgentReceiptRegistry deployed to ${receipt.address}`);
  log(`PaymentVault deployed to ${vault.address}`);
  log(`AgentReputationRegistry deployed to ${reputation.address}`);
  log(`AgentValidationRegistry deployed to ${validation.address}`);
};

export default deployAutonomyContracts;
deployAutonomyContracts.tags = [
  "AgentIdentityRegistry",
  "AgentReceiptRegistry",
  "PaymentVault",
  "AgentReputationRegistry",
  "AgentValidationRegistry",
];
