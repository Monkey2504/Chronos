// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title ChronosStream
 * @notice Immutable scheduled-release vault — the "Chronos" half of the platform.
 *         A user locks a lump sum (e.g. a salary) that unlocks gradually, one
 *         tranche per period (per day, per week...), so they can pace their
 *         spending. No admin, no upgrade, no backdoor.
 *
 * @dev Vesting is linear over `totalPeriods` tranches of `period` seconds each:
 *      - After `n` completed periods, `totalAmount * n / totalPeriods` is vested.
 *      - The depositor can `claim()` the vested-but-unclaimed portion at any time.
 *      - There is NO early exit: once a stream is created, funds leave only via
 *        the schedule. This is the whole point — a real commitment device.
 *
 * @dev Note: fee-on-transfer / rebasing tokens are NOT supported — the contract
 *      assumes the amount received equals the amount sent.
 */
contract ChronosStream is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ STRUCTS ============

    struct Stream {
        address token;
        uint256 totalAmount;       // total locked at creation
        uint256 withdrawnAmount;   // claimed so far
        uint256 startTime;         // when vesting begins
        uint256 period;            // seconds per tranche (e.g. 1 days, 7 days)
        uint256 totalPeriods;      // number of tranches
        uint256 createdAt;
        string label;
        bool closed;               // fully claimed or cancelled
    }

    // ============ STATE ============

    mapping(address => mapping(uint256 => Stream)) private _streams;
    mapping(address => uint256) private _streamCounts;

    // ============ EVENTS ============

    event StreamCreated(
        address indexed user,
        uint256 indexed streamId,
        address indexed token,
        uint256 totalAmount,
        uint256 startTime,
        uint256 period,
        uint256 totalPeriods,
        string label
    );

    event Claimed(
        address indexed user,
        uint256 indexed streamId,
        address indexed token,
        uint256 amount
    );

    // ============ CONSTANTS ============

    uint256 private constant MAX_DURATION = 100 * 365 days;
    uint256 private constant MAX_PERIODS = 1000;
    uint256 private constant MAX_LABEL_LENGTH = 64;

    // ============ CREATE ============

    /**
     * @notice Create a scheduled-release stream.
     * @param _token ERC20 token to lock
     * @param _totalAmount Total amount locked across all tranches
     * @param _startTime When vesting begins. A start at/just-before `now` is
     *        allowed (mining delay makes `now` drift); a past start simply means
     *        the first tranches vest sooner. A future start delays the schedule.
     * @param _period Seconds per tranche (e.g. 86400 for daily, 604800 for weekly)
     * @param _totalPeriods Number of tranches (1..MAX_PERIODS)
     * @param _label Metadata label (max 64 chars)
     */
    function createStream(
        address _token,
        uint256 _totalAmount,
        uint256 _startTime,
        uint256 _period,
        uint256 _totalPeriods,
        string calldata _label
    ) external nonReentrant {
        require(_token != address(0), "Invalid token address");
        require(_totalAmount > 0, "Amount must be > 0");
        require(_totalAmount <= type(uint128).max, "Amount overflow protection");
        require(_period > 0, "Period must be > 0");
        require(_totalPeriods > 0 && _totalPeriods <= MAX_PERIODS, "Invalid period count");
        require(
            _startTime + (_period * _totalPeriods) <= block.timestamp + MAX_DURATION,
            "Schedule too far in future"
        );
        require(bytes(_label).length <= MAX_LABEL_LENGTH, "Label too long");

        IERC20(_token).safeTransferFrom(msg.sender, address(this), _totalAmount);

        uint256 streamId = _streamCounts[msg.sender];
        _streams[msg.sender][streamId] = Stream({
            token: _token,
            totalAmount: _totalAmount,
            withdrawnAmount: 0,
            startTime: _startTime,
            period: _period,
            totalPeriods: _totalPeriods,
            createdAt: block.timestamp,
            label: _label,
            closed: false
        });
        _streamCounts[msg.sender] = streamId + 1;

        emit StreamCreated(
            msg.sender,
            streamId,
            _token,
            _totalAmount,
            _startTime,
            _period,
            _totalPeriods,
            _label
        );
    }

    // ============ CLAIM ============

    /**
     * @notice Claim the vested-but-unclaimed portion of a stream.
     * @param _streamId ID of the stream
     */
    function claim(uint256 _streamId) external nonReentrant {
        require(_streamId < _streamCounts[msg.sender], "Invalid stream ID");

        Stream storage s = _streams[msg.sender][_streamId];
        require(!s.closed, "Stream closed");

        uint256 amount = _claimable(s);
        require(amount > 0, "Nothing to claim");

        s.withdrawnAmount += amount;
        if (s.withdrawnAmount >= s.totalAmount) {
            s.closed = true;
        }

        IERC20(s.token).safeTransfer(msg.sender, amount);

        emit Claimed(msg.sender, _streamId, s.token, amount);
    }

    // ============ VESTING MATH ============

    function _vested(Stream storage s) internal view returns (uint256) {
        if (block.timestamp <= s.startTime) {
            return 0;
        }
        uint256 elapsedPeriods = (block.timestamp - s.startTime) / s.period;
        if (elapsedPeriods >= s.totalPeriods) {
            return s.totalAmount;
        }
        return (s.totalAmount * elapsedPeriods) / s.totalPeriods;
    }

    function _claimable(Stream storage s) internal view returns (uint256) {
        uint256 vested = _vested(s);
        if (vested <= s.withdrawnAmount) {
            return 0;
        }
        return vested - s.withdrawnAmount;
    }

    // ============ VIEWS ============

    /**
     * @notice Amount currently vested for a stream (including already-claimed).
     */
    function vestedAmount(address _user, uint256 _streamId)
        external
        view
        returns (uint256)
    {
        require(_streamId < _streamCounts[_user], "Invalid stream ID");
        return _vested(_streams[_user][_streamId]);
    }

    /**
     * @notice Amount currently claimable (vested minus already-claimed).
     */
    function claimable(address _user, uint256 _streamId)
        external
        view
        returns (uint256)
    {
        require(_streamId < _streamCounts[_user], "Invalid stream ID");
        return _claimable(_streams[_user][_streamId]);
    }

    /**
     * @notice Get all streams for a user (including closed ones).
     */
    function getStreams(address _user) external view returns (Stream[] memory) {
        uint256 count = _streamCounts[_user];
        Stream[] memory streams = new Stream[](count);
        for (uint256 i = 0; i < count; i++) {
            streams[i] = _streams[_user][i];
        }
        return streams;
    }

    /**
     * @notice Get a single stream.
     */
    function getStream(address _user, uint256 _streamId)
        external
        view
        returns (Stream memory)
    {
        require(_streamId < _streamCounts[_user], "Invalid stream ID");
        return _streams[_user][_streamId];
    }

    /**
     * @notice Number of streams created by a user.
     */
    function getStreamCount(address _user) external view returns (uint256) {
        return _streamCounts[_user];
    }

    /**
     * @notice Aggregate balances across all of a user's streams.
     * @return locked Still-locked (not yet vested) total
     * @return claimableNow Vested but not yet claimed total
     * @return withdrawn Already-claimed total
     */
    function getStreamBalances(address _user)
        external
        view
        returns (uint256 locked, uint256 claimableNow, uint256 withdrawn)
    {
        uint256 count = _streamCounts[_user];
        for (uint256 i = 0; i < count; i++) {
            Stream storage s = _streams[_user][i];
            withdrawn += s.withdrawnAmount;
            if (s.closed) {
                continue;
            }
            uint256 vested = _vested(s);
            claimableNow += vested - s.withdrawnAmount;
            locked += s.totalAmount - vested;
        }
    }
}
