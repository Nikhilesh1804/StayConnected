-- =============================================
-- Script 02: Create Tables
-- Run this after 01_CreateDatabase.sql
-- =============================================

USE StayConnected;
GO

-- =============================================
-- TABLE: Users
-- Stores all registered users.
-- CometChatUid is the unique identifier used
-- in all CometChat API calls.
-- =============================================
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Users')
BEGIN
    CREATE TABLE Users (
        Id              INT             NOT NULL IDENTITY(1,1),
        Uid             NVARCHAR(100)   NOT NULL,   -- used as CometChat UID (e.g. user_1, user_2)
        DisplayName     NVARCHAR(150)   NOT NULL,
        Email           NVARCHAR(255)   NOT NULL,
        PasswordHash    NVARCHAR(255)   NOT NULL,
        AvatarUrl       NVARCHAR(500)   NULL,
        CreatedAt       DATETIME2       NOT NULL DEFAULT GETUTCDATE(),

        CONSTRAINT PK_Users PRIMARY KEY (Id),
        CONSTRAINT UQ_Users_Uid UNIQUE (Uid),
        CONSTRAINT UQ_Users_Email UNIQUE (Email)
    );

    PRINT 'Table Users created successfully.';
END
ELSE
BEGIN
    PRINT 'Table Users already exists.';
END
GO

-- =============================================
-- TABLE: FriendRequests
-- Tracks all friend request relationships.
--
-- Status values:
--   0 = Pending   (request sent, awaiting response)
--   1 = Accepted  (users are now friends, can chat)
--   2 = Rejected  (request declined, cannot chat)
--
-- Business rule: only one request allowed between
-- any two users at a time (enforced by unique index).
-- =============================================
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'FriendRequests')
BEGIN
    CREATE TABLE FriendRequests (
        Id              INT             NOT NULL IDENTITY(1,1),
        RequesterUid    NVARCHAR(100)   NOT NULL,   -- FK to Users.Uid (who sent the request)
        ReceiverUid     NVARCHAR(100)   NOT NULL,   -- FK to Users.Uid (who received it)
        Status          TINYINT         NOT NULL DEFAULT 0,  -- 0=Pending, 1=Accepted, 2=Rejected
        CreatedAt       DATETIME2       NOT NULL DEFAULT GETUTCDATE(),
        UpdatedAt       DATETIME2       NULL,

        CONSTRAINT PK_FriendRequests PRIMARY KEY (Id),
        CONSTRAINT FK_FriendRequests_Requester FOREIGN KEY (RequesterUid) REFERENCES Users(Uid),
        CONSTRAINT FK_FriendRequests_Receiver  FOREIGN KEY (ReceiverUid)  REFERENCES Users(Uid),
        CONSTRAINT CHK_FriendRequests_NoSelfRequest CHECK (RequesterUid <> ReceiverUid)
    );

    -- Prevent duplicate requests between the same two users
    CREATE UNIQUE INDEX UQ_FriendRequests_Pair
        ON FriendRequests (RequesterUid, ReceiverUid);

    PRINT 'Table FriendRequests created successfully.';
END
ELSE
BEGIN
    PRINT 'Table FriendRequests already exists.';
END
GO

-- =============================================
-- Verify tables were created
-- =============================================
SELECT
    TABLE_NAME,
    TABLE_TYPE
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_CATALOG = 'StayConnected'
ORDER BY TABLE_NAME;
GO
