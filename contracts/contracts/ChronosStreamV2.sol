// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title ChronosStreamV2
 * @notice Immutable scheduled-release vault that pays a designated RECIPIENT —
 *         the third-party variant of the "Chronos" half of the platform.
 *         A funder (e.g. a parent) locks a lump sum that unlocks gradually, one
 *         tranche per period, and drips automatically to a beneficiary (e.g. a
 *         kid's allowance). No admin, no upgrade, no backdoor.
 *
 * @dev Vesting is linear over `totalPeriods` tranches of `period` seconds each:
 *      - After `n` completed periods, `totalAmount * n / totalPeriods` is vested.
 *      - `release()` pushes the vested-but-unreleased portion to the recipient.
 *      - There is NO early exit and NO cancel: once a stream is created, funds
 *        leave only via the schedule and only to `recipient`. This is the whole
 *        point — a real commitment device with a guaranteed beneficiary.
 *
 * @dev Unlike v1 (`ChronosStream`), payouts are PERMISSIONLESS: anyone (a keeper,
 *      a robot, the recipient, the funder) may call `release`, but the funds are
 *      ALWAYS sent to `stream.recipient` — never to the caller. This lets an
 *      off-chain automation trigger payouts without ever being able to divert
 *      them.
 *
 * @dev Note: fee-on-transfer / rebasing tokens are NOT supported — the contract
 *      assumes the amount received equals the amount sent.
 */
contract ChronosStreamV2 is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ STRUCTS ============

    struct Stream {
        address token;
        address recipient;         // beneficiary funds are pushed to
        uint256 totalAmount;       // total locked at creation
        uint256 withdrawnAmount;   // released so far
        uint256 startTime;         // when vesting begins
        uint256 period;            // seconds per tranche (e.g. 1 days, 7 days)
        uint256 totalPeriods;      // number of tranches
        uint256 createdAt;
        string label;
        bool closed;               // fully released
    }

    // A pointer into the per-creator stream storage, used for recipient indexing.
    struct StreamRef {
        address creator;
        uint256 streamId;
    }

    // ============ STATE ============

    mapping(address => mapping(uint256 => Stream)) private _streams;
    mapping(address => uint256) private _streamCounts;

    // Recipient-side index: every stream paying `recipient`, in creation order.
    mapping(address => StreamRef[]) private _streamsByRecipient;

    // ============ EVENTS ============

    event StreamCreated(
        address indexed creator,
        uint256 indexed streamId,
        address indexed recipient,
        address token,
        uint256 totalAmount,
        uint256 startTime,
        uint256 period,
        uint256 totalPeriods,
        string label
    );

    event Released(
        address indexed creator,
        uint256 indexed streamId,
        address indexed recipient,
        address token,
        uint256 amount
    );

    // ============ CONSTANTS ============

    uint256 private constant MAX_DURATION = 100 * 365 days;
    uint256 private constant MAX_PERIODS = 1000;
    uint256 private constant MAX_LABEL_LENGTH = 64;

    // ============ CREATE ============

    /**
     * @notice Create a scheduled-release stream paying a designated recipient.
     * @param _token ERC20 token to lock
     * @param _recipient Beneficiary the vested funds are pushed to. May equal
     *        `msg.sender` (stream to yourself); must not be the zero address.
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
        address _recipient,
        uint256 _totalAmount,
        uint256 _startTime,
        uint256 _period,
        uint256 _totalPeriods,
        string calldata _label
    ) external nonReentrant {
        require(_token != address(0), "Invalid token address");
        require(_recipient != address(0), "Invalid recipient address");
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
            recipient: _recipient,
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
        _streamsByRecipient[_recipient].push(StreamRef({creator: msg.sender, streamId: streamId}));

        emit StreamCreated(
            msg.sender,
            streamId,
            _recipient,
            _token,
            _totalAmount,
            _startTime,
            _period,
            _totalPeriods,
            _label
        );
    }

    // ============ RELEASE ============

    /**
     * @notice Push the vested-but-unreleased portion of a stream to its
     *         recipient. PERMISSIONLESS: callable by anyone (keeper, robot,
     *         recipient, funder). Funds always go to `stream.recipient`, never to
     *         the caller.
     * @param _creator The account that created the stream.
     * @param _streamId ID of the stream within the creator's id space.
     */
    function release(address _creator, uint256 _streamId) external nonReentrant {
        require(_streamId < _streamCounts[_creator], "Invalid stream ID");

        Stream storage s = _streams[_creator][_streamId];
        require(!s.closed, "Stream closed");

        uint256 amount = _releasable(s);
        require(amount > 0, "Nothing to release");

        s.withdrawnAmount += amount;
        if (s.withdrawnAmount >= s.totalAmount) {
            s.closed = true;
        }

        IERC20(s.token).safeTransfer(s.recipient, amount);

        emit Released(_creator, _streamId, s.recipient, s.token, amount);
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

    function _releasable(Stream storage s) internal view returns (uint256) {
        uint256 vested = _vested(s);
        if (vested <= s.withdrawnAmount) {
            return 0;
        }
        return vested - s.withdrawnAmount;
    }

    // ============ VIEWS ============

    /**
     * @notice Amount currently vested for a stream (including already-released).
     */
    function vestedAmount(address _creator, uint256 _streamId)
        external
        view
        returns (uint256)
    {
        require(_streamId < _streamCounts[_creator], "Invalid stream ID");
        return _vested(_streams[_creator][_streamId]);
    }

    /**
     * @notice Amount currently releasable (vested minus already-released).
     */
    function releasable(address _creator, uint256 _streamId)
        external
        view
        returns (uint256)
    {
        require(_streamId < _streamCounts[_creator], "Invalid stream ID");
        return _releasable(_streams[_creator][_streamId]);
    }

    /**
     * @notice Get all streams created by a creator (including closed ones).
     */
    function getStreams(address _creator) external view returns (Stream[] memory) {
        uint256 count = _streamCounts[_creator];
        Stream[] memory streams = new Stream[](count);
        for (uint256 i = 0; i < count; i++) {
            streams[i] = _streams[_creator][i];
        }
        return streams;
    }

    /**
     * @notice Get a single stream.
     */
    function getStream(address _creator, uint256 _streamId)
        external
        view
        returns (Stream memory)
    {
        require(_streamId < _streamCounts[_creator], "Invalid stream ID");
        return _streams[_creator][_streamId];
    }

    /**
     * @notice Number of streams created by a creator.
     */
    function getStreamCount(address _creator) external view returns (uint256) {
        return _streamCounts[_creator];
    }

    /**
     * @notice Pointers to every stream paying `_recipient`, in creation order.
     * @dev Each ref is {creator, streamId}; resolve full data via getStream.
     */
    function getStreamsForRecipient(address _recipient)
        external
        view
        returns (StreamRef[] memory)
    {
        return _streamsByRecipient[_recipient];
    }

    /**
     * @notice Number of streams paying `_recipient`.
     */
    function getRecipientStreamCount(address _recipient) external view returns (uint256) {
        return _streamsByRecipient[_recipient].length;
    }

    /**
     * @notice Aggregate balances across all of a creator's streams.
     * @return locked Still-locked (not yet vested) total
     * @return releasableNow Vested but not yet released total
     * @return withdrawn Already-released total
     */
    function getStreamBalances(address _creator)
        external
        view
        returns (uint256 locked, uint256 releasableNow, uint256 withdrawn)
    {
        uint256 count = _streamCounts[_creator];
        for (uint256 i = 0; i < count; i++) {
            Stream storage s = _streams[_creator][i];
            withdrawn += s.withdrawnAmount;
            if (s.closed) {
                continue;
            }
            uint256 vested = _vested(s);
            releasableNow += vested - s.withdrawnAmount;
            locked += s.totalAmount - vested;
        }
    }
}
