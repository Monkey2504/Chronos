// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title CerbereSafe
 * @notice Immutable time-locked safe. No admin, no upgrade, no backdoor.
 *         Users deposit ERC20 tokens with a chosen unlock timestamp.
 *         Funds can be withdrawn ONLY after the unlock timestamp by the depositor.
 *
 * @dev Features:
 * - Multi-token support
 * - Batch withdrawals
 * - Deposit rescheduling
 * - Optimized storage with mapping-based architecture
 * - Comprehensive event logging
 * - SafeERC20 for non-standard tokens (e.g. USDT) and reliable failure handling
 *
 * @dev Note: fee-on-transfer / rebasing tokens are NOT supported — the contract
 *      assumes the amount received equals the amount sent.
 */
contract CerbereSafe is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ STRUCTS ============
    
    struct Deposit {
        address token;
        uint256 amount;
        uint256 unlockTimestamp;
        uint256 createdAt;
        string label;
        bool withdrawn;
    }
    
    // ============ STATE ============
    
    // User => DepositId => Deposit (optimized storage)
    mapping(address => mapping(uint256 => Deposit)) private _deposits;
    // User => deposit count
    mapping(address => uint256) private _depositCounts;
    
    // ============ EVENTS ============
    
    event Deposited(
        address indexed user,
        uint256 indexed depositId,
        address indexed token,
        uint256 amount,
        uint256 unlockTimestamp,
        string label
    );
    
    event Withdrawn(
        address indexed user,
        uint256 indexed depositId,
        address indexed token,
        uint256 amount
    );
    
    event BatchWithdrawn(
        address indexed user,
        uint256[] depositIds
    );
    
    event Rescheduled(
        address indexed user,
        uint256 indexed depositId,
        uint256 oldUnlockTimestamp,
        uint256 newUnlockTimestamp
    );

    // ============ CONSTANTS ============
    
    uint256 private constant MAX_UNLOCK_DURATION = 100 * 365 days;
    uint256 private constant MAX_BATCH_SIZE = 50;
    uint256 private constant MAX_LABEL_LENGTH = 64;
    
    // ============ CONSTRUCTOR ============
    
    constructor() {
        // No-op: multi-token support, tokens specified per deposit
    }
    
    // ============ DEPOSIT ============
    
    /**
     * @notice Lock `_amount` of `_token` until `_unlockTimestamp`.
     * @param _token Address of ERC20 token to deposit
     * @param _amount Amount of tokens to lock
     * @param _unlockTimestamp Unix timestamp when funds become available
     * @param _label Metadata label for this deposit (max 64 chars)
     * @dev Validates token address, amount, and unlock time
     */
    function deposit(
        address _token,
        uint256 _amount,
        uint256 _unlockTimestamp,
        string calldata _label
    ) external nonReentrant {
        // Validations
        require(_token != address(0), "Invalid token address");
        require(_amount > 0, "Amount must be > 0");
        require(_amount <= type(uint128).max, "Amount overflow protection");
        require(_unlockTimestamp > block.timestamp, "Unlock must be in the future");
        require(
            _unlockTimestamp <= block.timestamp + MAX_UNLOCK_DURATION,
            "Unlock too far in future"
        );
        require(bytes(_label).length <= MAX_LABEL_LENGTH, "Label too long");
        
        // Transfer tokens from user to contract
        IERC20(_token).safeTransferFrom(msg.sender, address(this), _amount);

        // Record deposit
        uint256 depositId = _depositCounts[msg.sender];
        _deposits[msg.sender][depositId] = Deposit({
            token: _token,
            amount: _amount,
            unlockTimestamp: _unlockTimestamp,
            createdAt: block.timestamp,
            label: _label,
            withdrawn: false
        });
        
        _depositCounts[msg.sender] = depositId + 1;
        
        emit Deposited(msg.sender, depositId, _token, _amount, _unlockTimestamp, _label);
    }
    
    // ============ WITHDRAWALS ============
    
    /**
     * @notice Withdraw a single previously-locked deposit. Only after unlock time.
     * @param _depositId Index of the deposit to withdraw
     */
    function withdraw(uint256 _depositId) external nonReentrant {
        _withdrawInternal(msg.sender, _depositId);
    }
    
    /**
     * @notice Withdraw multiple deposits in a single transaction.
     * @param _depositIds Array of deposit IDs to withdraw
     * @dev All deposits must be eligible (unlocked and not already withdrawn)
     */
    function withdrawBatch(uint256[] calldata _depositIds) external nonReentrant {
        require(_depositIds.length > 0, "Empty batch");
        require(_depositIds.length <= MAX_BATCH_SIZE, "Batch too large");

        for (uint256 i = 0; i < _depositIds.length; i++) {
            // Each deposit may hold a different token, so transfer individually.
            _withdrawInternal(msg.sender, _depositIds[i]);
        }

        emit BatchWithdrawn(msg.sender, _depositIds);
    }

    /**
     * @notice Internal withdrawal logic with reusable validation.
     * @dev Marks the deposit withdrawn BEFORE transferring (checks-effects-interactions).
     */
    function _withdrawInternal(address _user, uint256 _depositId) internal {
        require(_depositId < _depositCounts[_user], "Invalid deposit ID");

        Deposit storage d = _deposits[_user][_depositId];
        require(!d.withdrawn, "Already withdrawn");
        require(block.timestamp >= d.unlockTimestamp, "Still locked");

        d.withdrawn = true;
        uint256 amount = d.amount;
        address token = d.token;

        IERC20(token).safeTransfer(_user, amount);

        emit Withdrawn(_user, _depositId, token, amount);
    }
    
    // ============ RESCHEDULING ============
    
    /**
     * @notice Extend the unlock timestamp of a deposit.
     * @param _depositId ID of the deposit to reschedule
     * @param _newUnlockTimestamp New unlock time (must be after current unlock time)
     * @dev Only the depositor can reschedule their own deposits
     * @dev New unlock time cannot exceed MAX_UNLOCK_DURATION from now
     */
    function reschedule(uint256 _depositId, uint256 _newUnlockTimestamp) external {
        require(_depositId < _depositCounts[msg.sender], "Invalid deposit ID");
        
        Deposit storage d = _deposits[msg.sender][_depositId];
        require(!d.withdrawn, "Cannot reschedule withdrawn deposit");
        require(_newUnlockTimestamp > d.unlockTimestamp, "Can only extend unlock time");
        require(_newUnlockTimestamp > block.timestamp, "Must be in the future");
        require(
            _newUnlockTimestamp <= block.timestamp + MAX_UNLOCK_DURATION,
            "New unlock too far in future"
        );
        
        uint256 oldUnlockTimestamp = d.unlockTimestamp;
        d.unlockTimestamp = _newUnlockTimestamp;
        
        emit Rescheduled(msg.sender, _depositId, oldUnlockTimestamp, _newUnlockTimestamp);
    }
    
    // ============ NO CANCELLATION ============
    //
    // By design there is NO cancel / early-exit function. A sealed deposit is a
    // commitment device: once locked, funds can leave ONLY at or after the
    // chosen unlock timestamp (see `withdraw`). The only allowed change is to
    // push the unlock date further out (`reschedule`), never to pull it in.
    // This immutability is the product's core promise — do not add a backdoor.

    // ============ VIEWS ============
    
    /**
     * @notice Get all deposits for a user.
     * @param _user User address
     * @return Array of deposits (including already withdrawn)
     */
    function getDeposits(address _user) external view returns (Deposit[] memory) {
        uint256 count = _depositCounts[_user];
        Deposit[] memory deposits = new Deposit[](count);
        
        for (uint256 i = 0; i < count; i++) {
            deposits[i] = _deposits[_user][i];
        }
        
        return deposits;
    }
    
    /**
     * @notice Get total number of deposits for a user.
     * @param _user User address
     */
    function getDepositCount(address _user) external view returns (uint256) {
        return _depositCounts[_user];
    }
    
    /**
     * @notice Get a specific deposit.
     * @param _user User address
     * @param _depositId Deposit ID
     */
    function getDeposit(address _user, uint256 _depositId)
        external
        view
        returns (Deposit memory)
    {
        require(_depositId < _depositCounts[_user], "Invalid deposit ID");
        return _deposits[_user][_depositId];
    }
    
    /**
     * @notice Get balance summary for a user (locked vs available).
     * @param _user User address
     * @return locked Total amount still locked
     * @return available Total amount available for withdrawal
     * @dev Only counts non-withdrawn deposits
     */
    function getBalances(address _user)
        external
        view
        returns (uint256 locked, uint256 available)
    {
        uint256 count = _depositCounts[_user];
        for (uint256 i = 0; i < count; i++) {
            Deposit storage d = _deposits[_user][i];
            if (!d.withdrawn) {
                if (block.timestamp >= d.unlockTimestamp) {
                    available += d.amount;
                } else {
                    locked += d.amount;
                }
            }
        }
    }
    
    /**
     * @notice Get available unlock times for a user.
     * @param _user User address
     * @return upcomingUnlocks Array of upcoming unlock timestamps
     */
    function getUpcomingUnlocks(address _user)
        external
        view
        returns (uint256[] memory upcomingUnlocks)
    {
        uint256 count = _depositCounts[_user];
        uint256[] memory temp = new uint256[](count);
        uint256 resultCount = 0;
        
        for (uint256 i = 0; i < count; i++) {
            Deposit storage d = _deposits[_user][i];
            if (!d.withdrawn && block.timestamp < d.unlockTimestamp) {
                temp[resultCount] = d.unlockTimestamp;
                resultCount++;
            }
        }
        
        upcomingUnlocks = new uint256[](resultCount);
        for (uint256 i = 0; i < resultCount; i++) {
            upcomingUnlocks[i] = temp[i];
        }
    }
    
    /**
     * @notice Get active (non-withdrawn) deposits for a user.
     * @param _user User address
     * @return Array of only active deposits
     */
    function getActiveDeposits(address _user)
        external
        view
        returns (Deposit[] memory)
    {
        uint256 count = _depositCounts[_user];
        uint256 activeCount = 0;
        
        // Count active deposits
        for (uint256 i = 0; i < count; i++) {
            if (!_deposits[_user][i].withdrawn) {
                activeCount++;
            }
        }
        
        // Build result array
        Deposit[] memory active = new Deposit[](activeCount);
        uint256 resultIndex = 0;
        for (uint256 i = 0; i < count; i++) {
            if (!_deposits[_user][i].withdrawn) {
                active[resultIndex] = _deposits[_user][i];
                resultIndex++;
            }
        }
        
        return active;
    }
}
