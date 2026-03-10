using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using StayConnected.Api.Data;
using StayConnected.Api.DTOs;
using StayConnected.Api.Models;
using StayConnected.Api.Services;

namespace StayConnected.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly DbConnectionFactory _db;
    private readonly JwtService _jwtService;
    private readonly CometChatService _cometChat;
    private readonly ILogger<AuthController> _logger;

    public AuthController(DbConnectionFactory db, JwtService jwtService, CometChatService cometChat, ILogger<AuthController> logger)
    {
        _db = db;
        _jwtService = jwtService;
        _cometChat = cometChat;
        _logger = logger;
    }

    // POST api/auth/register
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.DisplayName) ||
            string.IsNullOrWhiteSpace(dto.Email) ||
            string.IsNullOrWhiteSpace(dto.Password))
            return BadRequest(new { message = "DisplayName, Email, and Password are required." });

        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        // Check if email already exists
        var checkCmd = new SqlCommand("SELECT COUNT(1) FROM Users WHERE Email = @Email", conn);
        checkCmd.Parameters.AddWithValue("@Email", dto.Email.ToLower());
        var exists = (int)(await checkCmd.ExecuteScalarAsync() ?? 0);
        if (exists > 0)
            return Conflict(new { message = "An account with this email already exists." });

        // Generate a unique UID based on sanitized display name + timestamp
        var uid = $"user_{Guid.NewGuid():N}"[..20];
        var passwordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);

        var insertCmd = new SqlCommand(@"
            INSERT INTO Users (Uid, DisplayName, Email, PasswordHash, CreatedAt)
            OUTPUT INSERTED.Id, INSERTED.Uid, INSERTED.DisplayName, INSERTED.Email, INSERTED.CreatedAt
            VALUES (@Uid, @DisplayName, @Email, @PasswordHash, GETUTCDATE())", conn);

        insertCmd.Parameters.AddWithValue("@Uid", uid);
        insertCmd.Parameters.AddWithValue("@DisplayName", dto.DisplayName.Trim());
        insertCmd.Parameters.AddWithValue("@Email", dto.Email.ToLower().Trim());
        insertCmd.Parameters.AddWithValue("@PasswordHash", passwordHash);

        User? newUser = null;
        using (var reader = await insertCmd.ExecuteReaderAsync())
        {
            if (await reader.ReadAsync())
            {
                newUser = new User
                {
                    Id = reader.GetInt32(0),
                    Uid = reader.GetString(1),
                    DisplayName = reader.GetString(2),
                    Email = reader.GetString(3),
                    CreatedAt = reader.GetDateTime(4)
                };
            }
        }

        if (newUser == null)
            return StatusCode(500, new { message = "Failed to create user." });

        // Register this user in CometChat
        var cometChatCreated = await _cometChat.CreateUserAsync(newUser.Uid, newUser.DisplayName);
        if (!cometChatCreated)
            _logger.LogWarning("CometChat user creation failed for {Uid} — user registered locally only.", uid);

        // Generate CometChat auth token for immediate login
        var cometChatToken = await _cometChat.GenerateAuthTokenAsync(newUser.Uid);

        var jwtToken = _jwtService.GenerateToken(newUser);

        return Ok(new AuthResponseDto
        {
            Token = jwtToken,
            CometChatAuthToken = cometChatToken ?? string.Empty,
            User = new UserDto
            {
                Uid = newUser.Uid,
                DisplayName = newUser.DisplayName,
                FriendshipStatus = "none"
            }
        });
    }

    // POST api/auth/login
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Email) || string.IsNullOrWhiteSpace(dto.Password))
            return BadRequest(new { message = "Email and Password are required." });

        using var conn = _db.CreateConnection();
        await conn.OpenAsync();

        var cmd = new SqlCommand(@"
            SELECT Id, Uid, DisplayName, Email, PasswordHash, AvatarUrl, CreatedAt
            FROM Users WHERE Email = @Email", conn);
        cmd.Parameters.AddWithValue("@Email", dto.Email.ToLower().Trim());

        User? user = null;
        using (var reader = await cmd.ExecuteReaderAsync())
        {
            if (await reader.ReadAsync())
            {
                user = new User
                {
                    Id = reader.GetInt32(0),
                    Uid = reader.GetString(1),
                    DisplayName = reader.GetString(2),
                    Email = reader.GetString(3),
                    PasswordHash = reader.GetString(4),
                    AvatarUrl = reader.IsDBNull(5) ? null : reader.GetString(5),
                    CreatedAt = reader.GetDateTime(6)
                };
            }
        }

        if (user == null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
            return Unauthorized(new { message = "Invalid email or password." });

        // Generate a fresh CometChat auth token on every login.
        // If it fails, the user may not exist in CometChat yet (e.g. created before URL fix).
        // In that case, create them in CometChat first and then retry.
        var cometChatToken = await _cometChat.GenerateAuthTokenAsync(user.Uid);
        if (cometChatToken == null)
        {
            _logger.LogWarning("CometChat auth token failed for {Uid} — attempting to create user in CometChat.", user.Uid);
            await _cometChat.CreateUserAsync(user.Uid, user.DisplayName, user.AvatarUrl);
            cometChatToken = await _cometChat.GenerateAuthTokenAsync(user.Uid);
        }

        var jwtToken = _jwtService.GenerateToken(user);

        return Ok(new AuthResponseDto
        {
            Token = jwtToken,
            CometChatAuthToken = cometChatToken ?? string.Empty,
            User = new UserDto
            {
                Uid = user.Uid,
                DisplayName = user.DisplayName,
                AvatarUrl = user.AvatarUrl,
                FriendshipStatus = "none"
            }
        });
    }
}
