namespace StayConnected.Api.DTOs;

public class UserDto
{
    public string Uid { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
    public string FriendshipStatus { get; set; } = "none"; // none | pending_sent | pending_received | friends
}
