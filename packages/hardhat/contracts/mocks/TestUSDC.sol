// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title TestUSDC
 * @dev A test USDC token for AutonomyX x402 payment testing on Story Testnet
 * @notice This is a mock token for testing purposes only
 */
contract TestUSDC is ERC20, Ownable {
    uint8 private constant DECIMALS = 6; // USDC uses 6 decimals

    constructor() ERC20("Test USDC", "tUSDC") Ownable(msg.sender) {
        // Mint initial supply to deployer
        _mint(msg.sender, 100_000_000 * 10 ** DECIMALS);
    }

    function decimals() public pure override returns (uint8) {
        return DECIMALS;
    }

    /**
     * @dev Allows anyone to mint tokens for testing purposes
     * @param to The address to mint tokens to
     * @param amount The amount of tokens to mint (in smallest unit)
     */
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    /**
     * @dev Convenience function to mint tokens with human-readable amount
     * @param to The address to mint tokens to
     * @param humanAmount The amount of tokens to mint (e.g., 1000 = 1000 USDC)
     */
    function mintHuman(address to, uint256 humanAmount) external {
        _mint(to, humanAmount * 10 ** DECIMALS);
    }

    /**
     * @dev Faucet function - mint 10,000 tUSDC to caller for testing
     */
    function faucet() external {
        _mint(msg.sender, 10_000 * 10 ** DECIMALS);
    }
}





