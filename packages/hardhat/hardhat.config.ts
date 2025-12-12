import * as dotenv from "dotenv";
dotenv.config();
import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-chai-matchers";
import "@typechain/hardhat";
import "hardhat-gas-reporter";
import "solidity-coverage";
import "@nomicfoundation/hardhat-verify";
import "hardhat-deploy";
import "hardhat-deploy-ethers";
import { task } from "hardhat/config";
import generateTsAbis from "./scripts/generateTsAbis";

// If not set, it uses ours Alchemy's default API key.
// You can get your own at https://dashboard.alchemyapi.io
const providerApiKey = process.env.ALCHEMY_API_KEY || "cR4WnXePioePZ5fFrnSiR";
// A deployer key must be provided by the user; no baked-in default to avoid shipping funded keys.
// Generate with `yarn generate` or import via `yarn account:import`.
const deployerPrivateKey = process.env.__RUNTIME_DEPLOYER_PRIVATE_KEY;
const sharedAccounts = deployerPrivateKey ? [deployerPrivateKey] : [];
// Optional explicit RPC for custom nets (e.g. hoodi)
const runtimeRpcUrl = process.env.RPC_URL;
// If not set, it uses our block explorers default API keys.
const etherscanApiKey = process.env.ETHERSCAN_V2_API_KEY || "DNXJA8RX2Q3VZ4URQIWP7Z68CJXQZSC6AW";

const config: HardhatUserConfig = {
  solidity: {
    compilers: [
      {
        version: "0.8.20",
        settings: {
          optimizer: {
            enabled: true,
            // https://docs.soliditylang.org/en/latest/using-the-compiler.html#optimizer-options
            runs: 200,
          },
        },
      },
    ],
  },
  defaultNetwork: "localhost",
  namedAccounts: {
    deployer: {
      // By default, it will take the first Hardhat account as the deployer
      default: 0,
    },
  },
  networks: {
    // View the networks that are pre-configured.
    // If the network you are looking for is not here you can add new network settings
    hardhat: {
      forking: {
        url: `https://eth-mainnet.alchemyapi.io/v2/${providerApiKey}`,
        enabled: process.env.MAINNET_FORKING_ENABLED === "true",
      },
    },
    mainnet: { url: "https://mainnet.rpc.buidlguidl.com", accounts: sharedAccounts },
    sepolia: { url: `https://eth-sepolia.g.alchemy.com/v2/${providerApiKey}`, accounts: sharedAccounts },
    arbitrum: { url: `https://arb-mainnet.g.alchemy.com/v2/${providerApiKey}`, accounts: sharedAccounts },
    arbitrumSepolia: { url: `https://arb-sepolia.g.alchemy.com/v2/${providerApiKey}`, accounts: sharedAccounts },
    optimism: { url: `https://opt-mainnet.g.alchemy.com/v2/${providerApiKey}`, accounts: sharedAccounts },
    optimismSepolia: { url: `https://opt-sepolia.g.alchemy.com/v2/${providerApiKey}`, accounts: sharedAccounts },
    polygon: { url: `https://polygon-mainnet.g.alchemy.com/v2/${providerApiKey}`, accounts: sharedAccounts },
    polygonAmoy: { url: `https://polygon-amoy.g.alchemy.com/v2/${providerApiKey}`, accounts: sharedAccounts },
    polygonZkEvm: { url: `https://polygonzkevm-mainnet.g.alchemy.com/v2/${providerApiKey}`, accounts: sharedAccounts },
    polygonZkEvmCardona: {
      url: `https://polygonzkevm-cardona.g.alchemy.com/v2/${providerApiKey}`,
      accounts: sharedAccounts,
    },
    gnosis: { url: "https://rpc.gnosischain.com", accounts: sharedAccounts },
    chiado: { url: "https://rpc.chiadochain.net", accounts: sharedAccounts },
    base: { url: "https://mainnet.base.org", accounts: sharedAccounts },
    baseSepolia: { url: "https://sepolia.base.org", accounts: sharedAccounts },
    scrollSepolia: { url: "https://sepolia-rpc.scroll.io", accounts: sharedAccounts },
    scroll: { url: "https://rpc.scroll.io", accounts: sharedAccounts },
    celo: { url: "https://forno.celo.org", accounts: sharedAccounts },
    celoSepolia: { url: "https://forno.celo-sepolia.celo-testnet.org/", accounts: sharedAccounts },
    monadTestnet: {
      url: runtimeRpcUrl || "https://testnet-rpc.monad.xyz",
      accounts: sharedAccounts,
      chainId: 10143,
      gasPrice: (() => {
        const gwei = process.env.GAS_PRICE_GWEI ? parseFloat(process.env.GAS_PRICE_GWEI) : 50; // bump default to 50 gwei
        return Math.floor(gwei * 1e9);
      })(),
    },
    hoodi: {
      url: runtimeRpcUrl || "https://0xrpc.io/hoodi",
      accounts: sharedAccounts,
      chainId: 560048,
      gasPrice: (() => {
        const gwei = process.env.GAS_PRICE_GWEI ? parseFloat(process.env.GAS_PRICE_GWEI) : 50; // default 50 gwei
        return Math.floor(gwei * 1e9);
      })(),
    },
    storyAeneid: {
      url: runtimeRpcUrl || "https://aeneid.storyrpc.io",
      accounts: sharedAccounts,
      chainId: 1315,
      gasPrice: (() => {
        const gwei = process.env.GAS_PRICE_GWEI ? parseFloat(process.env.GAS_PRICE_GWEI) : 1;
        return Math.floor(gwei * 1e9);
      })(),
    },
  },
  // Configuration for harhdat-verify plugin
  etherscan: {
    apiKey: etherscanApiKey,
  },
  // Configuration for etherscan-verify from hardhat-deploy plugin
  verify: {
    etherscan: {
      apiKey: etherscanApiKey,
    },
  },
  sourcify: {
    enabled: false,
  },
};

// Extend the deploy task
task("deploy").setAction(async (args, hre, runSuper) => {
  // Run the original deploy task
  await runSuper(args);
  // Force run the generateTsAbis script
  await generateTsAbis(hre);
});

export default config;
