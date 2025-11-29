// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title PaymentVault
/// @notice Custody vault that receives payments for agents and enables controlled payouts
contract PaymentVault is Ownable {
    struct Deposit {
        address from;
        address token;
        uint256 amount;
        address creditedTo;
        bytes32 sessionId;
    }

    // org/provider -> token -> balance
    mapping(address => mapping(address => uint256)) public balances;

    constructor() Ownable(msg.sender) {}

    event PaymentDeposited(
        address indexed from,
        address indexed token,
        uint256 amount,
        address indexed creditedTo,
        bytes32 sessionId
    );

    event PayoutWithdrawn(address indexed to, address indexed token, uint256 amount);

    function depositFor(address token, uint256 amount, address creditedTo, bytes32 sessionId) external {
        require(amount > 0, "amount zero");
        require(creditedTo != address(0), "creditedTo zero");
        require(IERC20(token).transferFrom(msg.sender, address(this), amount), "transfer failed");

        balances[creditedTo][token] += amount;

        emit PaymentDeposited(msg.sender, token, amount, creditedTo, sessionId);
    }

    function withdraw(address token, uint256 amount, address to) external onlyOwner {
        require(to != address(0), "to zero");
        require(balances[to][token] >= amount, "insufficient");
        balances[to][token] -= amount;
        require(IERC20(token).transfer(to, amount), "transfer failed");

        emit PayoutWithdrawn(to, token, amount);
    }
}
