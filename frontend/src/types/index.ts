export interface UserDto {
  uid: string;
  displayName: string;
  avatarUrl?: string;
  friendshipStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends';
}

export interface FriendRequestDto {
  id: number;
  requesterUid: string;
  requesterName: string;
  requesterAvatarUrl?: string;
  status: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  cometChatAuthToken: string;
  user: UserDto;
}

export interface AuthUser {
  uid: string;
  displayName: string;
  avatarUrl?: string;
  token: string;
  cometChatAuthToken: string;
}
