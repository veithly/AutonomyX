// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title AgentReputationRegistry
/// @notice Minimal ERC-8004 Reputation Registry: records feedback linked to agentId and optional payment proof.
contract AgentReputationRegistry {
    struct Feedback {
        uint256 agentId;
        address caller;
        uint8 score; // 1-5
        bytes32 requestHash;
        bytes32 paymentTxHash;
        string comment;
        uint256 timestamp;
    }

    event FeedbackRecorded(
        uint256 indexed agentId,
        address indexed caller,
        uint8 score,
        bytes32 requestHash,
        bytes32 paymentTxHash,
        string comment
    );

    address public owner;
    mapping(uint256 => Feedback[]) public feedbacks; // agentId => list

    modifier onlyOwner() {
        require(msg.sender == owner, "ONLY_OWNER");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function setOwner(address newOwner) external onlyOwner {
        owner = newOwner;
    }

    /// @notice Record feedback; platform/relayer controlled to avoid spam (owner-gated).
    function submitFeedback(
        uint256 agentId,
        address caller,
        uint8 score,
        bytes32 requestHash,
        bytes32 paymentTxHash,
        string calldata comment
    ) external onlyOwner returns (uint256 index) {
        require(score >= 1 && score <= 5, "INVALID_SCORE");
        Feedback memory fb = Feedback({
            agentId: agentId,
            caller: caller,
            score: score,
            requestHash: requestHash,
            paymentTxHash: paymentTxHash,
            comment: comment,
            timestamp: block.timestamp
        });
        feedbacks[agentId].push(fb);
        emit FeedbackRecorded(agentId, caller, score, requestHash, paymentTxHash, comment);
        return feedbacks[agentId].length - 1;
    }

    function getFeedback(uint256 agentId, uint256 idx) external view returns (Feedback memory) {
        require(idx < feedbacks[agentId].length, "OOB");
        return feedbacks[agentId][idx];
    }

    function feedbackCount(uint256 agentId) external view returns (uint256) {
        return feedbacks[agentId].length;
    }
}
