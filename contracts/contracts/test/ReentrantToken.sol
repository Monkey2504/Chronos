// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

interface IReentrancyTarget {
    function withdraw(uint256 depositId) external;
    function claim(uint256 streamId) external;
}

/**
 * @title ReentrantToken
 * @notice TEST-ONLY malicious ERC20. On the OUTBOUND transfer performed during a
 *         withdraw/claim (token -> attacker), it re-enters the calling vault to
 *         try to drain a second time. Proves CerbereSafe / ChronosStream's
 *         ReentrancyGuard blocks the attack.
 * @dev The re-entry is attempted only while `armed` and only on transfers FROM
 *      the vault (i.e. payouts), to avoid recursing on the initial deposit pull.
 */
contract ReentrantToken is ERC20 {
    uint8 private constant DECIMALS = 6;

    address public target; // the vault to re-enter
    uint256 public targetId; // deposit/stream id to attack
    bool public armed;
    bool public attackWithdraw; // true => call withdraw(), false => call claim()

    constructor() ERC20("Reentrant Token", "REENT") {
        _mint(msg.sender, 1_000_000 * 10 ** DECIMALS);
    }

    function decimals() public pure override returns (uint8) {
        return DECIMALS;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function arm(address _target, uint256 _id, bool _attackWithdraw) external {
        target = _target;
        targetId = _id;
        attackWithdraw = _attackWithdraw;
        armed = true;
    }

    function disarm() external {
        armed = false;
    }

    function _transfer(address from, address to, uint256 amount) internal override {
        // Re-enter only on payout (vault -> recipient), not on the deposit pull.
        if (armed && from == target) {
            armed = false; // single shot, avoid infinite recursion in the test
            if (attackWithdraw) {
                IReentrancyTarget(target).withdraw(targetId);
            } else {
                IReentrancyTarget(target).claim(targetId);
            }
        }
        super._transfer(from, to, amount);
    }
}
