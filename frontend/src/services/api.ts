import axios from 'axios';
import type { AuthResponse, UserDto, FriendRequestDto } from '../types';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

// Attach JWT to every request if available
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const register = (displayName: string, email: string, password: string) =>
  api.post<AuthResponse>('/auth/register', { displayName, email, password });

export const login = (email: string, password: string) =>
  api.post<AuthResponse>('/auth/login', { email, password });

// Users — timestamp param busts browser GET cache on repeated calls
export const getUsers = () =>
  api.get<UserDto[]>('/users', { params: { _t: Date.now() } });

// Friend Requests
export const sendFriendRequest = (targetUid: string) =>
  api.post(`/friends/request/${targetUid}`);

export const getIncomingRequests = () =>
  api.get<FriendRequestDto[]>('/friends/requests', { params: { _t: Date.now() } });

export const acceptFriendRequest = (requestId: number) =>
  api.post(`/friends/accept/${requestId}`);

export const rejectFriendRequest = (requestId: number) =>
  api.post(`/friends/reject/${requestId}`);

export const getFriends = () =>
  api.get<UserDto[]>('/friends');

export const getFriendshipStatus = (targetUid: string) =>
  api.get<{ status: string }>(`/friends/status/${targetUid}`);

export default api;
