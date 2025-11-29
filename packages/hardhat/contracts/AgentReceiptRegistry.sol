// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

/// @title AgentReceiptRegistry
/// @notice Records paid interactions for agents on-chain
contract AgentReceiptRegistry is Ownable {
    struct Receipt {
        uint256 id;
        uint256 agentId;
        address caller;
        address token;
        uint256 amount;
        bytes32 requestHash;
        bytes32 paymentTxHash;
        uint256 timestamp;
    }

    uint256 public nextReceiptId = 1;
    mapping(uint256 => Receipt) public receipts;

    event ReceiptRecorded(
        uint256 indexed receiptId,
        uint256 indexed agentId,
        address indexed caller,
        address token,
        uint256 amount,
        bytes32 requestHash,
        bytes32 paymentTxHash
    );

    constructor() Ownable(msg.sender) {}

    function recordReceipt(
        uint256 agentId,
        address caller,
        address token,
        uint256 amount,
        bytes32 requestHash,
        bytes32 paymentTxHash
    ) external onlyOwner returns (uint256 receiptId) {
        receiptId = nextReceiptId++;

        receipts[receiptId] = Receipt({
            id: receiptId,
            agentId: agentId,
            caller: caller,
            token: token,
            amount: amount,
            requestHash: requestHash,
            paymentTxHash: paymentTxHash,
            timestamp: block.timestamp
        });

        emit ReceiptRecorded(
            receiptId,
            agentId,
            caller,
            token,
            amount,
            requestHash,
            paymentTxHash
        );
    }

    function getReceipt(uint256 receiptId) external view returns (Receipt memory) {
        return receipts[receiptId];
    }
}
