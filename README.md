# StayConnected — Friend-Only Messaging App

A social messaging application where users can only chat with their friends.
All messaging restrictions are enforced at the backend level using CometChat webhooks.

---

## Table of Contents

1. [Project Structure](#project-structure)
2. [Key Technical Decisions](#key-technical-decisions)
3. [How to Run the Application](#how-to-run-the-application)
4. [CometChat Features Used](#cometchat-features-used)
5. [API Endpoints](#api-endpoints)

---

## Project Structure

```
StayConnected/
├── StayConnected.Api/          # ASP.NET Core 8 Web API (Backend)
│   ├── Controllers/
│   │   ├── AuthController.cs           # Register & Login
│   │   ├── UsersController.cs          # List users with friendship status
│   │   ├── FriendRequestsController.cs # Send, accept, reject requests
│   │   ├── WebhooksController.cs       # CometChat before_message_sent hook
│   │   └── MessagingTestController.cs  # Test friend-only enforcement (dev)
│   ├── Services/
│   │   ├── CometChatService.cs         # CometChat REST API integration
│   │   ├── FriendshipService.cs        # Friend status SQL queries
│   │   └── JwtService.cs              # JWT token generation & validation
│   ├── Models/
│   │   ├── User.cs                     # User entity
│   │   └── FriendRequest.cs           # FriendRequest entity + Status enum
│   ├── DTOs/
│   │   ├── AuthDtos.cs                 # Register/Login request & response
│   │   ├── UserDto.cs                  # User with friendship status
│   │   └── FriendRequestDto.cs        # Friend request response shape
│   ├── Data/
│   │   └── DbConnectionFactory.cs      # SQL connection factory
│   └── SQL/
│       ├── 01_CreateDatabase.sql       # Creates the StayConnected database
│       └── 02_CreateTables.sql         # Creates Users and FriendRequests tables
│
└── frontend/                   # React + TypeScript + Vite (Frontend)
    ├── src/
    │   ├── pages/
    │   │   ├── LoginPage.tsx           # Login screen
    │   │   ├── RegisterPage.tsx        # Registration screen
    │   │   ├── UsersPage.tsx           # Discover users, send friend requests
    │   │   ├── FriendRequestsPage.tsx  # Manage incoming requests
    │   │   └── ConversationsPage.tsx   # CometChat messaging interface
    │   ├── components/
    │   │   ├── AppSidebar.tsx          # Main left-hand navigation
    │   │   └── PresenceNotifier.tsx    # Online/offline toast notifications
    │   ├── context/
    │   │   ├── AuthContext.tsx         # Global auth state
    │   │   └── FriendRequestsContext.tsx # Pending request count (badge)
    │   ├── services/
    │   │   ├── api.ts                  # Axios HTTP client for backend API
    │   │   └── cometchat.ts            # CometChat UIKit init & login
    │   └── index.css                   # Global styles + CometChat overrides
    └── index.html
```

---

## Database Schema

### Users
| Column | Type | Description |
|---|---|---|
| Id | INT | Auto-increment primary key |
| Uid | NVARCHAR(100) | Unique identifier — also used as CometChat UID |
| DisplayName | NVARCHAR(150) | User's display name |
| Email | NVARCHAR(255) | Unique email address |
| PasswordHash | NVARCHAR(255) | BCrypt hashed password |
| CreatedAt | DATETIME2 | Registration timestamp |

### FriendRequests
| Column | Type | Description |
|---|---|---|
| Id | INT | Auto-increment primary key |
| RequesterUid | NVARCHAR(100) | FK → Users.Uid (who sent the request) |
| ReceiverUid | NVARCHAR(100) | FK → Users.Uid (who received it) |
| Status | TINYINT | 0 = Pending, 1 = Accepted, 2 = Rejected |
| CreatedAt | DATETIME2 | When the request was sent |
| UpdatedAt | DATETIME2 | When the status last changed |

---

## Key Technical Decisions

### 1. Friend-Only Messaging Enforced via CometChat Webhook
The most critical requirement is that users can only message their friends.
This is enforced using CometChat's `before_message_sent` webhook.

**Flow:**
1. User sends a message via the CometChat UI Kit
2. CometChat pauses delivery and calls `POST /api/webhooks/before-message` on our backend
3. The backend queries the SQL database to check if sender and receiver are friends
4. Returns `{ "allow": true }` if friends, `{ "allow": false }` if not
5. CometChat delivers or blocks the message accordingly

This means the restriction is enforced **server-side** — even if someone bypasses the frontend and calls CometChat's API directly, the webhook will still block non-friend messages.

### 2. Separate User Identity (SQL) and Messaging Identity (CometChat)
Users are stored in the local SQL database with a generated `Uid` (e.g. `user_abc123`).
The same `Uid` is used to create a parallel user account in CometChat via the REST API.
This means friendship tracking lives in SQL, while all messaging infrastructure lives in CometChat.

### 3. CometChat React UI Kit for All Messaging UI
All messaging components (`CometChatConversations`, `CometChatMessageHeader`,
`CometChatMessageList`, `CometChatMessageComposer`) come directly from the
CometChat React UI Kit — no custom chat UI was built.

### 4. JWT for Backend Authentication
The backend issues JWT tokens on login. Every API request from the frontend
includes the token in the `Authorization: Bearer` header. CometChat auth uses
a separate CometChat auth token (generated by the backend, passed to the frontend).

### 5. BCrypt Password Hashing
Passwords are never stored in plain text. BCrypt.Net-Next is used for hashing
and verification.

### 6. ngrok for Local Webhook Testing
CometChat's webhook needs a publicly accessible URL. During development,
ngrok creates a secure tunnel from the internet to `localhost:7062`.
In production, this would be replaced with the deployed server URL.

---

## How to Run the Application

### Prerequisites
- [.NET 8 SDK](https://dotnet.microsoft.com/download)
- [Node.js 18+](https://nodejs.org/)
- [SQL Server LocalDB](https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/sql-server-express-localdb) (ships with Visual Studio)
- [ngrok](https://ngrok.com/) (for webhook testing)

---

### Step 1 — Set up the Database

Open SQL Server Management Studio (SSMS) or any SQL client and run the scripts in order:

```
StayConnected.Api/SQL/01_CreateDatabase.sql
StayConnected.Api/SQL/02_CreateTables.sql
```

---

### Step 2 — Run the Backend

```bash
cd StayConnected.Api
dotnet run
```

The API will start at `https://localhost:7062`.
Swagger UI is available at `https://localhost:7062/swagger`.

---

### Step 3 — Run ngrok (for webhook enforcement)

```bash
ngrok http https://localhost:7062 --host-header="localhost:7062"
```

Copy the public HTTPS URL ngrok gives you (e.g. `https://abc123.ngrok-free.app`).

In the **CometChat Dashboard**:
- Go to **Webhooks** → **Before Message Sent**
- Set the URL to: `https://abc123.ngrok-free.app/api/webhooks/before-message`

> Without this step, messages will still send but friend-only enforcement will not be active.

---

### Step 4 — Run the Frontend

```bash
cd frontend
npm install      # first time only
npm run dev
```

The app will be available at `http://localhost:5173`.

---

### Environment Variables (Frontend)

The frontend reads from `frontend/.env`:

```env
VITE_API_BASE_URL=https://localhost:7062/api
VITE_COMETCHAT_APP_ID=1676263e8cd6a8d95
VITE_COMETCHAT_REGION=in
```

---


## CometChat Features Used

| Feature | Usage |
|---|---|
| React UI Kit Components | `CometChatConversations`, `CometChatMessageHeader`, `CometChatMessageList`, `CometChatMessageComposer` |
| CometChatUIKit.init() | Initialise CometChat on app load |
| CometChatUIKit.loginWithAuthToken() | Log user into CometChat after app login |
| CometChat REST API — `POST /users` | Create CometChat user on registration |
| CometChat REST API — `POST /users/{uid}/auth_tokens` | Generate auth token on login |
| `before_message_sent` Webhook | Block messages between non-friends at server level |
| User Presence (`subscribePresenceForAllUsers`) | Online/offline dot on avatars + toast notifications |
| `CometChatMessageEvents.ccMessageSent` | Detect when first message is sent in a new conversation |

---

## API Endpoints (Backend)

| Method | Route | Description | Auth |
|---|---|---|---|
| POST | `/api/auth/register` | Register a new user | No |
| POST | `/api/auth/login` | Login and get JWT + CometChat token | No |
| GET | `/api/users` | List all users with friendship status | JWT |
| POST | `/api/friends/request/{uid}` | Send a friend request | JWT |
| GET | `/api/friends/requests` | Get incoming pending requests | JWT |
| POST | `/api/friends/accept/{id}` | Accept a friend request | JWT |
| POST | `/api/friends/reject/{id}` | Reject a friend request | JWT |
| POST | `/api/webhooks/before-message` | CometChat webhook — friend check | None (CometChat calls this) |
| GET | `/api/messaging-test/can-send-message` | Test friend enforcement (dev only) | None |
