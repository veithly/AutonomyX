// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title AgentValidationRegistry
/// @notice ERC-8004 Validation Registry (minimal): validators can post attestations about an agent.
contract AgentValidationRegistry {
    struct Validation {
        uint256 agentId;
        address validator;
        string schema; // e.g., "security_review:v1"
        string uri;    // link to full report / IPFS
        uint256 timestamp;
    }

    event ValidationRecorded(uint256 indexed agentId, address indexed validator, string schema, string uri);

    mapping(uint256 => Validation[]) public validations;

    function submitValidation(
        uint256 agentId,
        string calldata schema,
        string calldata uri
    ) external returns (uint256 idx) {
        Validation memory v = Validation({
            agentId: agentId,
            validator: msg.sender,
            schema: schema,
            uri: uri,
            timestamp: block.timestamp
        });
        validations[agentId].push(v);
        emit ValidationRecorded(agentId, msg.sender, schema, uri);
        return validations[agentId].length - 1;
    }

    function getValidation(uint256 agentId, uint256 i) external view returns (Validation memory) {
        require(i < validations[agentId].length, "OOB");
        return validations[agentId][i];
    }

    function validationCount(uint256 agentId) external view returns (uint256) {
        return validations[agentId].length;
    }
}
