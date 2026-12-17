import request from '@/utils/request';

export interface ChatFriend {
  id: number;
  username: string;
  account?: string;
  avatar_url: string;
  bio: string;
  role: string;
  online: boolean;
  remark?: string;
  friend_since?: string;
}

export interface ChatFriendRequest {
  id: number;
  message: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  direction: 'incoming' | 'outgoing';
  created_at: string;
  user: ChatFriend;
}

export const getFriends = async (keyword = ''): Promise<ChatFriend[]> => {
  const query = keyword ? `?keyword=${encodeURIComponent(keyword)}` : '';
  const data = await request<{ friends: ChatFriend[] }>(`/api/chat/friends${query}`);
  return data.friends || [];
};

export const getFriendRequests = async (): Promise<ChatFriendRequest[]> => {
  const data = await request<{ requests: ChatFriendRequest[] }>('/api/chat/friend-requests');
  return data.requests || [];
};

export const sendFriendRequest = async (receiverId: number, message = ''): Promise<void> => {
  await request('/api/chat/friend-requests', {
    method: 'POST',
    body: { receiverId, message },
  });
};

export const acceptFriendRequest = async (requestId: number): Promise<void> => {
  await request(`/api/chat/friend-requests/${requestId}/accept`, { method: 'POST' });
};

export const rejectFriendRequest = async (requestId: number): Promise<void> => {
  await request(`/api/chat/friend-requests/${requestId}/reject`, { method: 'POST' });
};

export const removeFriend = async (friendId: number): Promise<void> => {
  await request(`/api/chat/friends/${friendId}`, { method: 'DELETE' });
};

export const updateFriendRemark = async (friendId: number, remark: string): Promise<void> => {
  await request(`/api/chat/friends/${friendId}/remark`, {
    method: 'PATCH',
    body: { remark },
  });
};

export const searchUsers = async (keyword: string): Promise<ChatFriend[]> => {
  const data = await request<{ users: ChatFriend[] }>(
    `/api/chat/users/search?keyword=${encodeURIComponent(keyword)}`
  );
  return data.users || [];
};

export interface ChatConversationDto {
  id: number;
  type: 'private' | 'group';
  title: string;
  peer: ChatFriend | null;
  avatarUrl?: string;
  announcement?: string;
  memberCount: number;
  ownerId: number | null;
  lastMessage: string;
  lastMessageSenderName: string;
  lastMessageAt: string;
  unread: number;
  peerLastReadMessageId: number;
  hidden?: boolean;
}

export interface ChatMessageDto {
  id: number;
  conversation_id: number;
  sender_id: number;
  type: 'text' | 'system' | 'image';
  content: string;
  quote_message_id?: number | null;
  recalled_at?: string | null;
  created_at: string;
  sender_username?: string;
  sender_avatar?: string;
}

export interface ChatGroupMember {
  id: number;
  username: string;
  account?: string;
  avatar_url: string;
  bio: string;
  role: string;
  online: boolean;
  isOwner: boolean;
}

export const getConversations = async (): Promise<ChatConversationDto[]> => {
  const data = await request<{ conversations: ChatConversationDto[] }>('/api/chat/conversations');
  return data.conversations || [];
};

export const createConversation = async (userId: number): Promise<ChatConversationDto> => {
  const data = await request<{ conversation: ChatConversationDto }>('/api/chat/conversations', {
    method: 'POST',
    body: { userId },
  });
  return data.conversation;
};

export const createGroup = async (
  name: string,
  memberIds: number[]
): Promise<ChatConversationDto> => {
  const data = await request<{ conversation: ChatConversationDto }>('/api/chat/groups', {
    method: 'POST',
    body: { name, memberIds },
  });
  return data.conversation;
};

export const getConversationMembers = async (
  conversationId: number
): Promise<ChatGroupMember[]> => {
  const data = await request<{ members: ChatGroupMember[] }>(
    `/api/chat/conversations/${conversationId}/members`
  );
  return data.members || [];
};

export const inviteGroupMembers = async (
  conversationId: number,
  userIds: number[]
): Promise<void> => {
  await request(`/api/chat/groups/${conversationId}/members`, {
    method: 'POST',
    body: { userIds },
  });
};

export const leaveGroup = async (conversationId: number): Promise<void> => {
  await request(`/api/chat/groups/${conversationId}/leave`, { method: 'POST' });
};

export const renameGroup = async (conversationId: number, name: string): Promise<void> => {
  await request(`/api/chat/groups/${conversationId}`, {
    method: 'PATCH',
    body: { name },
  });
};

export const updateGroupAvatar = async (
  conversationId: number,
  avatarBase64: string
): Promise<string> => {
  const data = await request<{ avatarUrl: string }>(`/api/chat/groups/${conversationId}/avatar`, {
    method: 'POST',
    body: { avatarBase64 },
  });
  return data.avatarUrl || '';
};

export const updateGroupAnnouncement = async (
  conversationId: number,
  content: string
): Promise<void> => {
  await request(`/api/chat/groups/${conversationId}/announcement`, {
    method: 'PATCH',
    body: { content },
  });
};

export const removeGroupMember = async (
  conversationId: number,
  userId: number
): Promise<void> => {
  await request(`/api/chat/groups/${conversationId}/members/${userId}`, {
    method: 'DELETE',
  });
};

export const deleteConversation = async (conversationId: number): Promise<void> => {
  await request(`/api/chat/conversations/${conversationId}`, { method: 'DELETE' });
};

export const getMessages = async (
  conversationId: number,
  beforeId?: number,
  limit = 30
): Promise<{ messages: ChatMessageDto[]; hasMore: boolean }> => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (beforeId) params.set('beforeId', String(beforeId));

  return request<{ messages: ChatMessageDto[]; hasMore: boolean }>(
    `/api/chat/conversations/${conversationId}/messages?${params.toString()}`
  );
};

export const clearConversationMessages = async (conversationId: number): Promise<void> => {
  await request(`/api/chat/conversations/${conversationId}/messages`, { method: 'DELETE' });
};

export const sendMessage = async (
  conversationId: number,
  content: string,
  type: 'text' | 'image' = 'text',
  quoteMessageId?: number | null
): Promise<ChatMessageDto> => {
  const data = await request<{ message: ChatMessageDto }>(
    `/api/chat/conversations/${conversationId}/messages`,
    { method: 'POST', body: { content, type, quoteMessageId } }
  );
  return data.message;
};

export const recallMessage = async (messageId: number): Promise<void> => {
  await request(`/api/chat/messages/${messageId}/recall`, { method: 'POST' });
};

export const uploadChatImage = async (imageBase64: string): Promise<string> => {
  const data = await request<{ url: string }>('/api/chat/upload-image', {
    method: 'POST',
    body: { imageBase64 },
  });
  return data.url || '';
};

export const markConversationRead = async (
  conversationId: number,
  messageId?: number
): Promise<void> => {
  await request(`/api/chat/conversations/${conversationId}/read`, {
    method: 'POST',
    body: messageId ? { messageId } : {},
  });
};
