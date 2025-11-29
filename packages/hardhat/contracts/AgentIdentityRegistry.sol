// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title AgentIdentityRegistry
/// @notice ERC721 registry for agent on-chain identities (ERC-8004 Identity Registry)
contract AgentIdentityRegistry is ERC721URIStorage, Ownable {
    struct AgentInfo {
        address owner;
        address org;
        uint256 createdAt;
    }

    uint256 public nextAgentId = 1;
    mapping(uint256 => AgentInfo) public agentInfos;

    event AgentIdentityCreated(
        uint256 indexed agentId,
        address indexed owner,
        address indexed org,
        string tokenUri
    );

    constructor() ERC721("AutonomyX Agent Identity", "AXA") Ownable(msg.sender) {}

    /// @notice Mint a new agent identity.
    /// @dev Allow the agent owner or org treasury to call directly so the UI can prompt the user's wallet.
    /// The contract owner can also call (platform-operated mints).
    function mintAgentIdentity(
        address owner_,
        address org_,
        string calldata tokenUri
    ) external returns (uint256 agentId) {
        if (msg.sender != owner_ && msg.sender != org_ && msg.sender != owner()) {
            revert OwnableUnauthorizedAccount(msg.sender);
        }
        agentId = nextAgentId++;
        _safeMint(owner_, agentId);
        _setTokenURI(agentId, tokenUri);

        agentInfos[agentId] = AgentInfo({
            owner: owner_,
            org: org_,
            createdAt: block.timestamp
        });

        emit AgentIdentityCreated(agentId, owner_, org_, tokenUri);
    }

    function getAgentInfo(uint256 agentId) external view returns (AgentInfo memory) {
        return agentInfos[agentId];
    }

    /// @notice Update token URI (e.g., refreshed agent-card JSON)
    function setTokenURI(uint256 agentId, string calldata tokenUri) external onlyOwner {
        require(_ownerOf(agentId) != address(0), "NOT_MINTED");
        _setTokenURI(agentId, tokenUri);
    }
}
