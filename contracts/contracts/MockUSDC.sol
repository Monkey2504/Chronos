// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockUSDC
 * @notice Mock USDC for local & testnet testing (6 decimals).
 *         Unrestricted public mint — it is fake money on a testnet, so there is
 *         no rate limit (a cap/cooldown only broke deploy scripts and tests).
 *
 * @dev IMPORTANT: For mainnet, use real USDC at:
 *      - Arbitrum: 0xaf88d065e77c8cC2239327C5EDb3A432268e5831
 *      - Ethereum: 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48
 */
contract MockUSDC is ERC20 {
    uint8 private constant DECIMALS = 6;

    constructor() ERC20("Mock USD Coin", "USDC") {
        _mint(msg.sender, 1_000_000 * 10 ** DECIMALS);
    }

    function decimals() public pure override returns (uint8) {
        return DECIMALS;
    }

    /**
     * @notice Public faucet — anyone can mint any amount of test tokens.
     * @param to Recipient address
     * @param amount Amount to mint
     */
    function mint(address to, uint256 amount) external {
        require(to != address(0), "Invalid recipient");
        require(amount > 0, "Amount must be > 0");
        _mint(to, amount);
    }
}
