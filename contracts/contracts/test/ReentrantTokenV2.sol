// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

interface IReleaseTarget {
    function release(address creator, uint256 streamId) external;
}

/**
 * @title ReentrantTokenV2
 * @notice TEST-ONLY malicious ERC20 for ChronosStreamV2. On the OUTBOUND transfer
 *         performed during a `release` (token -> recipient), it re-enters the
 *         vault's `release(creator, streamId)` to try to drain a second time.
 *         Proves ChronosStreamV2's ReentrancyGuard blocks the attack.
 * @dev The re-entry is attempted only while `armed` and only on transfers FROM
 *      the vault (i.e. payouts), to avoid recursing on the initial deposit pull.
 */
contract ReentrantTokenV2 is ERC20 {
    uint8 private constant DECIMALS = 6;

    address public target;     // the vault to re-enter
    address public targetCreator; // creator key of the stream to attack
    uint256 public targetId;   // stream id to attack
    bool public armed;

    constructor() ERC20("Reentrant Token V2", "REENT2") {
        _mint(msg.sender, 1_000_000 * 10 ** DECIMALS);
    }

    function decimals() public pure override returns (uint8) {
        return DECIMALS;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function arm(address _target, address _creator, uint256 _id) external {
        target = _target;
        targetCreator = _creator;
        targetId = _id;
        armed = true;
    }

    function disarm() external {
        armed = false;
    }

    function _transfer(address from, address to, uint256 amount) internal override {
        // Re-enter only on payout (vault -> recipient), not on the deposit pull.
        if (armed && from == target) {
            armed = false; // single shot, avoid infinite recursion in the test
            IReleaseTarget(target).release(targetCreator, targetId);
        }
        super._transfer(from, to, amount);
    }
}
