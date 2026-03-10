namespace StayConnected.Api.DTOs;

public class FriendRequestDto
{
    public int Id { get; set; }
    public string RequesterUid { get; set; } = string.Empty;
    public string RequesterName { get; set; } = string.Empty;
    public string? RequesterAvatarUrl { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
