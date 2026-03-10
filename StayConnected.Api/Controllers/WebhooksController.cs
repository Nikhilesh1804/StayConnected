using Microsoft.AspNetCore.Mvc;
using StayConnected.Api.Services;

namespace StayConnected.Api.Controllers;

/// <summary>
/// Handles CometChat webhook callbacks.
/// This is the TRUE server-side enforcement of messaging rules.
/// Configure in CometChat Dashboard: Webhooks → Before Message Sent
/// pointing to: https://your-api-domain/api/webhooks/before-message
/// </summary>
[ApiController]
[Route("api/webhooks")]
public class WebhooksController : ControllerBase
{
    private readonly FriendshipService _friendshipService;
    private readonly ILogger<WebhooksController> _logger;

    public WebhooksController(FriendshipService friendshipService, ILogger<WebhooksController> logger)
    {
        _friendshipService = friendshipService;
        _logger = logger;
    }

    // POST api/webhooks/before-message
    // CometChat calls this before delivering any message.
    // We check if the sender and receiver are friends.
    // Return { "allow": true } to allow, { "allow": false } to block.
    [HttpPost("before-message")]
    public async Task<IActionResult> BeforeMessage([FromBody] CometChatWebhookPayload payload)
    {
        if (payload?.Data?.Sender?.Uid == null || payload?.Data?.Receiver?.Uid == null)
        {
            _logger.LogWarning("BeforeMessage webhook received invalid payload.");
            return Ok(new { allow = true }); // allow if we can't parse — fail open for system messages
        }

        var senderUid = payload.Data.Sender.Uid;
        var receiverUid = payload.Data.Receiver.Uid;
        var messageType = payload.Data.Type ?? "";

        // Always allow system-level custom messages (e.g. friend request notifications)
        if (messageType == "FRIEND_REQUEST")
            return Ok(new { allow = true });

        var areFriends = await _friendshipService.AreFriendsAsync(senderUid, receiverUid);

        if (!areFriends)
        {
            _logger.LogInformation(
                "Blocked message from {Sender} to {Receiver}: not friends.",
                senderUid, receiverUid);

            return Ok(new { allow = false, message = "You can only send messages to your friends." });
        }

        return Ok(new { allow = true });
    }
}

// Payload models matching CometChat's webhook structure
public class CometChatWebhookPayload
{
    public CometChatWebhookData? Data { get; set; }
}

public class CometChatWebhookData
{
    public CometChatWebhookUser? Sender { get; set; }
    public CometChatWebhookUser? Receiver { get; set; }
    public string? Type { get; set; }
}

public class CometChatWebhookUser
{
    public string? Uid { get; set; }
}
