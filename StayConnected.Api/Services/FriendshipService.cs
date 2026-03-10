using Microsoft.Data.SqlClient;
using StayConnected.Api.Data;
using StayConnected.Api.Models;

namespace StayConnected.Api.Services;

public class FriendshipService
{
    private readonly DbConnectionFactory _db;

    public FriendshipService(DbConnectionFactory db)
    {
        _db = db;
    }

    /// <summary>
    /// Returns true only if the two users have an Accepted friendship record in either direction.
    /// Used by the webhook enforcement controller.
    /// </summary>
    public async Task<bool> AreFriendsAsync(string uidA, string uidB)
    {
        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        var cmd = new SqlCommand(@"
            SELECT COUNT(1) FROM FriendRequests
            WHERE Status = @Accepted
              AND (
                    (RequesterUid = @UidA AND ReceiverUid = @UidB)
                 OR (RequesterUid = @UidB AND ReceiverUid = @UidA)
              )", conn);

        cmd.Parameters.AddWithValue("@Accepted", (int)FriendRequestStatus.Accepted);
        cmd.Parameters.AddWithValue("@UidA", uidA);
        cmd.Parameters.AddWithValue("@UidB", uidB);

        var count = (int)(await cmd.ExecuteScalarAsync() ?? 0);
        return count > 0;
    }

    /// <summary>
    /// Returns the friendship status between two users from the perspective of currentUserUid.
    /// </summary>
    public async Task<string> GetStatusAsync(string currentUserUid, string otherUid)
    {
        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        var cmd = new SqlCommand(@"
            SELECT RequesterUid, Status FROM FriendRequests
            WHERE (RequesterUid = @CurrentUid AND ReceiverUid = @OtherUid)
               OR (RequesterUid = @OtherUid AND ReceiverUid = @CurrentUid)", conn);

        cmd.Parameters.AddWithValue("@CurrentUid", currentUserUid);
        cmd.Parameters.AddWithValue("@OtherUid", otherUid);

        using var reader = await cmd.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) return "none";

        var requester = reader.GetString(0);
        var status = (FriendRequestStatus)reader.GetByte(1);

        return status switch
        {
            FriendRequestStatus.Accepted => "friends",
            FriendRequestStatus.Pending when requester == currentUserUid => "pending_sent",
            FriendRequestStatus.Pending => "pending_received",
            _ => "none"
        };
    }
}
