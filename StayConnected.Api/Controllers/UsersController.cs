using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using StayConnected.Api.Data;
using StayConnected.Api.DTOs;

namespace StayConnected.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class UsersController : ControllerBase
{
    private readonly DbConnectionFactory _db;

    public UsersController(DbConnectionFactory db)
    {
        _db = db;
    }

    // GET api/users
    // Returns all users except the current user, along with their friendship status
    [HttpGet]
    public async Task<IActionResult> GetUsers()
    {
        var currentUid = User.FindFirst("uid")?.Value;
        if (string.IsNullOrEmpty(currentUid))
            return Unauthorized();

        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        var cmd = new SqlCommand(@"
            SELECT
                u.Uid,
                u.DisplayName,
                u.AvatarUrl,
                CASE
                    WHEN fr.Status = 1 THEN 'friends'
                    WHEN fr.Status = 0 AND fr.RequesterUid = @CurrentUid THEN 'pending_sent'
                    WHEN fr.Status = 0 AND fr.ReceiverUid = @CurrentUid  THEN 'pending_received'
                    ELSE 'none'
                END AS FriendshipStatus
            FROM Users u
            LEFT JOIN FriendRequests fr
                ON (fr.RequesterUid = @CurrentUid AND fr.ReceiverUid = u.Uid)
                OR (fr.RequesterUid = u.Uid AND fr.ReceiverUid = @CurrentUid)
            WHERE u.Uid <> @CurrentUid
            ORDER BY u.DisplayName", conn);

        cmd.Parameters.AddWithValue("@CurrentUid", currentUid);

        var users = new List<UserDto>();
        using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            users.Add(new UserDto
            {
                Uid = reader.GetString(0),
                DisplayName = reader.GetString(1),
                AvatarUrl = reader.IsDBNull(2) ? null : reader.GetString(2),
                FriendshipStatus = reader.GetString(3)
            });
        }

        return Ok(users);
    }
}
