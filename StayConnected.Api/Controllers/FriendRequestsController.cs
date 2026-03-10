using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using StayConnected.Api.Data;
using StayConnected.Api.DTOs;
using StayConnected.Api.Models;
using StayConnected.Api.Services;
// Note: CometChat transient messages are SDK-only and cannot be sent via REST API.
// Friend request notifications are delivered via the frontend's 5-second polling instead.

namespace StayConnected.Api.Controllers;

[ApiController]
[Route("api/friends")]
[Authorize]
public class FriendRequestsController : ControllerBase
{
    private readonly DbConnectionFactory _db;
    private readonly FriendshipService _friendshipService;

    public FriendRequestsController(DbConnectionFactory db, FriendshipService friendshipService)
    {
        _db = db;
        _friendshipService = friendshipService;
    }

    // POST api/friends/request/{targetUid}
    // Send a friend request to another user
    [HttpPost("request/{targetUid}")]
    public async Task<IActionResult> SendRequest(string targetUid)
    {
        var currentUid = User.FindFirst("uid")?.Value;
        var currentName = User.FindFirst(System.Security.Claims.ClaimTypes.Name)?.Value ?? "Someone";

        if (string.IsNullOrEmpty(currentUid))
            return Unauthorized();

        if (currentUid == targetUid)
            return BadRequest(new { message = "You cannot send a friend request to yourself." });

        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        // Check target user exists
        var userCheck = new SqlCommand("SELECT COUNT(1) FROM Users WHERE Uid = @Uid", conn);
        userCheck.Parameters.AddWithValue("@Uid", targetUid);
        var userExists = (int)(await userCheck.ExecuteScalarAsync() ?? 0);
        if (userExists == 0)
            return NotFound(new { message = "User not found." });

        // Check no existing relationship
        var existingCheck = new SqlCommand(@"
            SELECT COUNT(1) FROM FriendRequests
            WHERE (RequesterUid = @A AND ReceiverUid = @B)
               OR (RequesterUid = @B AND ReceiverUid = @A)", conn);
        existingCheck.Parameters.AddWithValue("@A", currentUid);
        existingCheck.Parameters.AddWithValue("@B", targetUid);
        var alreadyExists = (int)(await existingCheck.ExecuteScalarAsync() ?? 0);
        if (alreadyExists > 0)
            return Conflict(new { message = "A friend request already exists between these users." });

        var insertCmd = new SqlCommand(@"
            INSERT INTO FriendRequests (RequesterUid, ReceiverUid, Status, CreatedAt)
            VALUES (@RequesterUid, @ReceiverUid, @Status, GETUTCDATE())", conn);

        insertCmd.Parameters.AddWithValue("@RequesterUid", currentUid);
        insertCmd.Parameters.AddWithValue("@ReceiverUid", targetUid);
        insertCmd.Parameters.AddWithValue("@Status", (int)FriendRequestStatus.Pending);

        await insertCmd.ExecuteNonQueryAsync();

        return Ok(new { message = "Friend request sent successfully." });
    }

    // GET api/friends/requests
    // Get all incoming pending friend requests for the current user
    [HttpGet("requests")]
    public async Task<IActionResult> GetIncomingRequests()
    {
        var currentUid = User.FindFirst("uid")?.Value;
        if (string.IsNullOrEmpty(currentUid))
            return Unauthorized();

        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        var cmd = new SqlCommand(@"
            SELECT
                fr.Id,
                fr.RequesterUid,
                u.DisplayName AS RequesterName,
                u.AvatarUrl   AS RequesterAvatarUrl,
                fr.Status,
                fr.CreatedAt
            FROM FriendRequests fr
            INNER JOIN Users u ON u.Uid = fr.RequesterUid
            WHERE fr.ReceiverUid = @CurrentUid
              AND fr.Status = @Pending
            ORDER BY fr.CreatedAt DESC", conn);

        cmd.Parameters.AddWithValue("@CurrentUid", currentUid);
        cmd.Parameters.AddWithValue("@Pending", (int)FriendRequestStatus.Pending);

        var requests = new List<FriendRequestDto>();
        using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            requests.Add(new FriendRequestDto
            {
                Id = reader.GetInt32(0),
                RequesterUid = reader.GetString(1),
                RequesterName = reader.GetString(2),
                RequesterAvatarUrl = reader.IsDBNull(3) ? null : reader.GetString(3),
                Status = "pending",
                CreatedAt = reader.GetDateTime(5)
            });
        }

        return Ok(requests);
    }

    // POST api/friends/accept/{requestId}
    [HttpPost("accept/{requestId:int}")]
    public async Task<IActionResult> AcceptRequest(int requestId)
    {
        var currentUid = User.FindFirst("uid")?.Value;
        if (string.IsNullOrEmpty(currentUid))
            return Unauthorized();

        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        var updateCmd = new SqlCommand(@"
            UPDATE FriendRequests
            SET Status = @Accepted, UpdatedAt = GETUTCDATE()
            WHERE Id = @Id AND ReceiverUid = @CurrentUid AND Status = @Pending", conn);

        updateCmd.Parameters.AddWithValue("@Accepted", (int)FriendRequestStatus.Accepted);
        updateCmd.Parameters.AddWithValue("@Id", requestId);
        updateCmd.Parameters.AddWithValue("@CurrentUid", currentUid);
        updateCmd.Parameters.AddWithValue("@Pending", (int)FriendRequestStatus.Pending);

        var rows = await updateCmd.ExecuteNonQueryAsync();
        if (rows == 0)
            return NotFound(new { message = "Friend request not found or already handled." });

        return Ok(new { message = "Friend request accepted. You are now friends!" });
    }

    // POST api/friends/reject/{requestId}
    [HttpPost("reject/{requestId:int}")]
    public async Task<IActionResult> RejectRequest(int requestId)
    {
        var currentUid = User.FindFirst("uid")?.Value;
        if (string.IsNullOrEmpty(currentUid))
            return Unauthorized();

        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        var updateCmd = new SqlCommand(@"
            UPDATE FriendRequests
            SET Status = @Rejected, UpdatedAt = GETUTCDATE()
            WHERE Id = @Id AND ReceiverUid = @CurrentUid AND Status = @Pending", conn);

        updateCmd.Parameters.AddWithValue("@Rejected", (int)FriendRequestStatus.Rejected);
        updateCmd.Parameters.AddWithValue("@Id", requestId);
        updateCmd.Parameters.AddWithValue("@CurrentUid", currentUid);
        updateCmd.Parameters.AddWithValue("@Pending", (int)FriendRequestStatus.Pending);

        var rows = await updateCmd.ExecuteNonQueryAsync();
        if (rows == 0)
            return NotFound(new { message = "Friend request not found or already handled." });

        return Ok(new { message = "Friend request rejected." });
    }

    // GET api/friends
    // Get all accepted friends for the current user
    [HttpGet]
    public async Task<IActionResult> GetFriends()
    {
        var currentUid = User.FindFirst("uid")?.Value;
        if (string.IsNullOrEmpty(currentUid))
            return Unauthorized();

        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        var cmd = new SqlCommand(@"
            SELECT u.Uid, u.DisplayName, u.AvatarUrl
            FROM FriendRequests fr
            INNER JOIN Users u ON
                u.Uid = CASE
                    WHEN fr.RequesterUid = @CurrentUid THEN fr.ReceiverUid
                    ELSE fr.RequesterUid
                END
            WHERE fr.Status = @Accepted
              AND (fr.RequesterUid = @CurrentUid OR fr.ReceiverUid = @CurrentUid)
            ORDER BY u.DisplayName", conn);

        cmd.Parameters.AddWithValue("@CurrentUid", currentUid);
        cmd.Parameters.AddWithValue("@Accepted", (int)FriendRequestStatus.Accepted);

        var friends = new List<UserDto>();
        using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            friends.Add(new UserDto
            {
                Uid = reader.GetString(0),
                DisplayName = reader.GetString(1),
                AvatarUrl = reader.IsDBNull(2) ? null : reader.GetString(2),
                FriendshipStatus = "friends"
            });
        }

        return Ok(friends);
    }

    // GET api/friends/status/{targetUid}
    // Check friendship status with a specific user
    [HttpGet("status/{targetUid}")]
    public async Task<IActionResult> GetFriendshipStatus(string targetUid)
    {
        var currentUid = User.FindFirst("uid")?.Value;
        if (string.IsNullOrEmpty(currentUid))
            return Unauthorized();

        var status = await _friendshipService.GetStatusAsync(currentUid, targetUid);
        return Ok(new { status });
    }
}
