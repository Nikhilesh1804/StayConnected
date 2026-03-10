namespace StayConnected.Api.Models;

public class FriendRequest
{
    public int Id { get; set; }
    public string RequesterUid { get; set; } = string.Empty;
    public string ReceiverUid { get; set; } = string.Empty;
    public FriendRequestStatus Status { get; set; } = FriendRequestStatus.Pending;
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public enum FriendRequestStatus
{
    Pending = 0,
    Accepted = 1,
    Rejected = 2
}
