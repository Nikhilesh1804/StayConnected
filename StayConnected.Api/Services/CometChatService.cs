using System.Text;
using System.Text.Json;

namespace StayConnected.Api.Services;

public class CometChatService
{
    private readonly HttpClient _httpClient;
    private readonly string _restApiKey;
    private readonly ILogger<CometChatService> _logger;

    public CometChatService(HttpClient httpClient, IConfiguration configuration, ILogger<CometChatService> logger)
    {
        _httpClient = httpClient;
        var appId = configuration["CometChat:AppId"] ?? throw new InvalidOperationException("CometChat AppId not configured.");
        var region = configuration["CometChat:Region"] ?? throw new InvalidOperationException("CometChat Region not configured.");
        var authKey = configuration["CometChat:AuthKey"] ?? throw new InvalidOperationException("CometChat AuthKey not configured.");
        _restApiKey = configuration["CometChat:RestApiKey"] ?? throw new InvalidOperationException("CometChat RestApiKey not configured.");
        _logger = logger;

        _httpClient.BaseAddress = new Uri($"https://{appId}.api-{region}.cometchat.io/v3/");
        // Auth Key is used by default for user creation and auth token generation
        _httpClient.DefaultRequestHeaders.Add("apikey", authKey);
        _httpClient.DefaultRequestHeaders.Add("Accept", "application/json");
    }

    /// <summary>
    /// Creates a new user in CometChat when they register in our app.
    /// </summary>
    public async Task<bool> CreateUserAsync(string uid, string name, string? avatarUrl = null)
    {
        var payload = new Dictionary<string, object>
        {
            { "uid", uid },
            { "name", name }
        };

        if (!string.IsNullOrEmpty(avatarUrl))
            payload["avatar"] = avatarUrl;

        var json = JsonSerializer.Serialize(payload);
        var content = new StringContent(json, Encoding.UTF8, "application/json");

        var response = await _httpClient.PostAsync("users", content);

        if (!response.IsSuccessStatusCode)
        {
            var error = await response.Content.ReadAsStringAsync();
            _logger.LogError("CometChat CreateUser failed for {Uid}: {Error}", uid, error);
            return false;
        }

        return true;
    }

    /// <summary>
    /// Generates a CometChat auth token for the given user UID.
    /// This token is returned to the frontend so it can login to CometChat
    /// without ever knowing the Auth Key.
    /// </summary>
    public async Task<string?> GenerateAuthTokenAsync(string uid)
    {
        var response = await _httpClient.PostAsync($"users/{uid}/auth_tokens", null);

        if (!response.IsSuccessStatusCode)
        {
            var error = await response.Content.ReadAsStringAsync();
            _logger.LogError("CometChat GenerateAuthToken failed for {Uid}: {Error}", uid, error);
            return null;
        }

        var responseBody = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(responseBody);

        if (doc.RootElement.TryGetProperty("data", out var data) &&
            data.TryGetProperty("authToken", out var tokenElement))
        {
            return tokenElement.GetString();
        }

        _logger.LogError("CometChat GenerateAuthToken: unexpected response format for {Uid}", uid);
        return null;
    }

    /// <summary>
    /// Sends a custom CometChat message of type FRIEND_REQUEST from sender to receiver.
    /// The frontend listens for this custom message type to display real-time friend request notifications.
    /// </summary>
    public async Task<bool> SendFriendRequestNotificationAsync(string senderUid, string receiverUid, string senderName)
    {
        // Use a TRANSIENT message so it is delivered in real-time via WebSocket
        // but does NOT create a conversation or appear in the chat list.
        var payload = new
        {
            data = new
            {
                type = "FRIEND_REQUEST",
                customData = new
                {
                    senderUid,
                    senderName,
                    message = $"{senderName} sent you a friend request"
                }
            },
            receiver = receiverUid,
            receiverType = "user"
        };

        var json = JsonSerializer.Serialize(payload);

        var request = new HttpRequestMessage(HttpMethod.Post, "messages/transient");
        request.Content = new StringContent(json, Encoding.UTF8, "application/json");
        request.Headers.Add("apikey", _restApiKey);
        request.Headers.Add("onBehalfOf", senderUid);

        var response = await _httpClient.SendAsync(request);
        var responseBody = await response.Content.ReadAsStringAsync();

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("CometChat SendFriendRequestNotification FAILED [{StatusCode}] for {Sender}→{Receiver}: {Error}",
                (int)response.StatusCode, senderUid, receiverUid, responseBody);
            return false;
        }

        _logger.LogInformation("CometChat SendFriendRequestNotification SUCCESS (transient) for {Sender}→{Receiver}",
            senderUid, receiverUid);
        return true;
    }
}
