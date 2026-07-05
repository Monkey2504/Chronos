// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title FeeOnTransferToken
 * @notice TEST-ONLY ERC20 that burns a fee on every transfer, so the amount
 *         credited to the recipient is strictly less than the amount sent.
 *         Used to prove that CerbereSafe / ChronosStream — which assume
 *         received == sent — break their internal accounting with such tokens,
 *         and therefore that fee-on-transfer tokens must NOT be used.
 * @dev 6 decimals to mirror USDC. Fee is in basis points (1% = 100 bps).
 */
contract FeeOnTransferToken is ERC20 {
    uint8 private constant DECIMALS = 6;
    uint256 public immutable FEE_BPS;

    constructor(uint256 _feeBps) ERC20("Fee Token", "FEE") {
        require(_feeBps < 10_000, "fee too high");
        FEE_BPS = _feeBps;
        _mint(msg.sender, 1_000_000 * 10 ** DECIMALS);
    }

    function decimals() public pure override returns (uint8) {
        return DECIMALS;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function _transfer(address from, address to, uint256 amount) internal override {
        uint256 fee = (amount * FEE_BPS) / 10_000;
        uint256 net = amount - fee;
        if (fee > 0) {
            super._transfer(from, address(0xdEaD), fee);
        }
        super._transfer(from, to, net);
    }
}
