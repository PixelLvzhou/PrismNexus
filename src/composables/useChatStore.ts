import { computed, ref } from 'vue';
import {
  getFriends,
  getFriendRequests,
  sendFriendRequest as sendFriendRequestApi,
  acceptFriendRequest as acceptFriendRequestApi,
  rejectFriendRequest as rejectFriendRequestApi,
  removeFriend as removeFriendApi,
  searchUsers as searchUsersApi,
  updateFriendRemark as updateFriendRemarkApi,
  getConversations as getConversationsApi,
  createConversation as createConversationApi,
  createGroup as createGroupApi,
  getConversationMembers as getConversationMembersApi,
  inviteGroupMembers as inviteGroupMembersApi,
  leaveGroup as leaveGroupApi,
  renameGroup as renameGroupApi,
  updateGroupAvatar as updateGroupAvatarApi,
  updateGroupAnnouncement as updateGroupAnnouncementApi,
  removeGroupMember as removeGroupMemberApi,
  getMessages as getMessagesApi,
  uploadChatImage as uploadChatImageApi,
  recallMessage as recallMessageApi,
  deleteConversation as deleteConversationApi,
  clearConversationMessages as clearConversationMessagesApi,
  sendMessage as sendMessageApi,
  markConversationRead as markConversationReadApi,
  type ChatFriend,
  type ChatConversationDto,
  type ChatMessageDto,
  type ChatGroupMember,
} from '@/api/chat';

export type ChatMode = 'messages' | 'contacts';

export interface ChatUser {
  id: number;
  username: string;
  account?: string;
  avatar_url: string | null;
  online: boolean;
  remark?: string;
  friendSince?: string;
  bio?: string;
  role?: string;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderId: number;
  type: 'text' | 'system' | 'image';
  content: string;
  quoteMessageId?: number | null;
  recalledAt?: string | null;
  createdAt: string;
  senderName?: string;
  senderAvatar?: string | null;
}

export interface ChatConversation {
  id: number;
  type: 'private' | 'group';
  title: string;
  peer: ChatUser | null;
  avatarUrl: string;
  announcement: string;
  memberCount: number;
  ownerId: number | null;
  lastMessage: string;
  lastMessageSenderName: string;
  lastMessageAt: string;
  unread: number;
  peerLastReadMessageId: number;
  hidden: boolean;
}

export interface FriendRequest {
  id: number;
  user: ChatUser;
  message: string;
  direction: 'incoming' | 'outgoing';
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: string;
}

const conversations = ref<ChatConversation[]>([]);
const messagesByConversation = ref<Record<number, ChatMessage[]>>({});
const messagesHasMore = ref<Record<number, boolean>>({});
const messageDrafts = ref<Record<number, string>>({});
const quotedMessage = ref<ChatMessage | null>(null);

const contacts = ref<ChatUser[]>([]);
const friendRequests = ref<FriendRequest[]>([]);
const candidateUsers = ref<ChatUser[]>([]);
const selectedFriendId = ref<number | null>(null);
const selectedGroupId = ref<number | null>(null);

const friendsLoading = ref(false);
const requestsLoading = ref(false);
const candidateLoading = ref(false);
const conversationsLoading = ref(false);
const messagesLoading = ref(false);
const sendingMessage = ref(false);
const chatError = ref('');

const mode = ref<ChatMode>('messages');
const searchQuery = ref('');
const activeConversationId = ref<number | null>(null);
const currentUserId = ref(0);
const typingUsers = ref<Record<number, Record<number, string>>>({});
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

// ------------------------- 计算属性 -------------------------

const normalize = (value: string) => value.trim().toLowerCase();

const activeConversation = computed(() =>
  conversations.value.find(item => item.id === activeConversationId.value) || null
);

const activeMessages = computed(() => {
  const id = activeConversationId.value;
  if (id === null) return [];
  return messagesByConversation.value[id] || [];
});

const filteredConversations = computed(() => {
  const keyword = normalize(searchQuery.value);
  const ordered = conversations.value
    .filter(item => !item.hidden)
    .sort(
      (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
    );
  if (!keyword) return ordered;
  return ordered.filter((item) => {
    const title = item.title.toLowerCase();
    const peerName = item.peer?.username.toLowerCase() || '';
    const peerAccount = item.peer?.account?.toLowerCase() || '';
    const lastMessage = item.lastMessage.toLowerCase();
    return (
      title.includes(keyword) ||
      peerName.includes(keyword) ||
      peerAccount.includes(keyword) ||
      lastMessage.includes(keyword)
    );
  });
});

const filteredContacts = computed(() => {
  const keyword = normalize(searchQuery.value);
  const ordered = [...contacts.value].sort((a, b) => a.username.localeCompare(b.username, 'zh-CN'));
  if (!keyword) return ordered;
  return ordered.filter(
    item =>
      item.username.toLowerCase().includes(keyword) ||
      (item.account || '').toLowerCase().includes(keyword) ||
      (item.remark || '').toLowerCase().includes(keyword)
  );
});

const selectedFriend = computed(
  () => contacts.value.find(item => item.id === selectedFriendId.value) || null
);

const selectedGroup = computed(
  () => conversations.value.find(
    item => item.type === 'group' && item.id === selectedGroupId.value
  ) || null
);

const selectFriendContact = (id: number) => {
  selectedFriendId.value = id;
  selectedGroupId.value = null;
};

const selectGroupContact = (id: number) => {
  selectedGroupId.value = id;
  selectedFriendId.value = null;
};

const pendingIncomingCount = computed(
  () => friendRequests.value.filter(item => item.direction === 'incoming' && item.status === 'pending').length
);

const totalUnread = computed(
  () => conversations.value.reduce(
    (sum, item) => sum + (item.hidden ? 0 : item.unread),
    0
  )
);

const activeTypingUsers = computed(() => {
  const id = activeConversationId.value;
  if (id === null) return [];
  return Object.values(typingUsers.value[id] || {});
});

const typingLabel = computed(() => {
  const users = activeTypingUsers.value;
  if (users.length === 0) return '';
  if (users.length === 1) return `${users[0]} 正在输入...`;
  return '多人正在输入...';
});

// ------------------------- 数据加载 -------------------------

let errorTimer: ReturnType<typeof setTimeout> | null = null;

const setChatError = (message: string) => {
  chatError.value = message;
  if (errorTimer) clearTimeout(errorTimer);
  errorTimer = setTimeout(() => {
    chatError.value = '';
  }, 4000);
};

const toChatUser = (friend: ChatFriend): ChatUser => ({
  id: friend.id,
  username: friend.username,
  account: friend.account || '',
  avatar_url: friend.avatar_url || null,
  online: !!friend.online,
  bio: friend.bio || '',
  role: friend.role || 'user',
  remark: friend.remark || '',
  friendSince: friend.friend_since || '',
});

const toIso = (value: string) => (value ? value.replace(' ', 'T') : new Date().toISOString());

const mapConversation = (dto: ChatConversationDto): ChatConversation => ({
  id: dto.id,
  type: dto.type === 'group' ? 'group' : 'private',
  title: dto.title || (dto.peer ? dto.peer.username : '会话'),
  peer: dto.peer ? toChatUser(dto.peer) : null,
  avatarUrl: dto.avatarUrl || '',
  announcement: dto.announcement || '',
  memberCount: dto.memberCount || 0,
  ownerId: dto.ownerId ?? null,
  lastMessage: dto.lastMessage || '',
  lastMessageSenderName: dto.lastMessageSenderName || '',
  lastMessageAt: toIso(dto.lastMessageAt || new Date().toISOString()),
  unread: dto.unread || 0,
  peerLastReadMessageId: dto.peerLastReadMessageId || 0,
  hidden: !!dto.hidden,
});

const mapMessage = (dto: ChatMessageDto): ChatMessage => ({
  id: dto.id,
  conversationId: dto.conversation_id,
  senderId: dto.sender_id,
  type: dto.type === 'system' ? 'system' : dto.type === 'image' ? 'image' : 'text',
  content: dto.content,
  quoteMessageId: dto.quote_message_id ?? null,
  recalledAt: dto.recalled_at ?? null,
  createdAt: toIso(dto.created_at),
  senderName: dto.sender_username || '',
  senderAvatar: dto.sender_avatar || null,
});

const loadConversations = async () => {
  conversationsLoading.value = true;
  try {
    const list = await getConversationsApi();
    conversations.value = list.map(mapConversation);
  } catch (error: any) {
    setChatError(error.message || '加载会话列表失败');
  } finally {
    conversationsLoading.value = false;
  }
};

const loadMessages = async (conversationId: number) => {
  messagesLoading.value = true;
  try {
    const data = await getMessagesApi(conversationId, undefined, 30);
    messagesByConversation.value[conversationId] = (data.messages || []).map(mapMessage);
    messagesHasMore.value[conversationId] = !!data.hasMore;
  } catch (error: any) {
    setChatError(error.message || '加载消息失败');
  } finally {
    messagesLoading.value = false;
  }
};

const loadFriends = async (keyword = '') => {
  friendsLoading.value = true;
  try {
    const list = await getFriends(keyword);
    contacts.value = list.map(toChatUser);
  } catch (error: any) {
    setChatError(error.message || '加载好友列表失败');
  } finally {
    friendsLoading.value = false;
  }
};

const loadFriendRequests = async () => {
  requestsLoading.value = true;
  try {
    const list = await getFriendRequests();
    friendRequests.value = list.map((item) => ({
      id: item.id,
      message: item.message,
      direction: item.direction,
      status: item.status,
      createdAt: item.created_at,
      user: toChatUser(item.user),
    }));
  } catch (error: any) {
    setChatError(error.message || '加载好友申请失败');
  } finally {
    requestsLoading.value = false;
  }
};

const initChatData = async () => {
  await Promise.all([loadFriends(), loadFriendRequests(), loadConversations()]);
};

// ------------------------- Actions -------------------------

const setMode = (next: ChatMode) => {
  mode.value = next;
  searchQuery.value = '';
};

const selectConversation = (id: number) => {
  activeConversationId.value = id;
  const conversation = conversations.value.find(item => item.id === id);
  if (conversation) {
    conversation.unread = 0;
    conversation.hidden = false;
  }

  if (!(id in messagesByConversation.value)) {
    loadMessages(id);
  }

  markConversationReadApi(id).catch(() => {
    // 已读上报失败不阻塞聊天
  });
};

const openChatWith = async (user: ChatUser) => {
  try {
    let conversation = conversations.value.find(
      item => item.type === 'private' && item.peer?.id === user.id
    );

    if (!conversation) {
      const dto = await createConversationApi(user.id);
      conversation = mapConversation(dto);
    } else if (conversation.hidden) {
      // 已删除的会话重新打开时恢复显示
      await createConversationApi(user.id);
      conversation.hidden = false;
    }

    if (!conversations.value.some(item => item.id === conversation!.id)) {
      conversations.value.unshift(conversation);
    }

    mode.value = 'messages';
    searchQuery.value = '';
    selectConversation(conversation.id);
    return true;
  } catch (error: any) {
    setChatError(error.message || '打开会话失败');
    return false;
  }
};

const sendMessage = async (
  content: string,
  type: 'text' | 'image' = 'text',
  targetConversationId?: number
) => {
  const conversationId = targetConversationId ?? activeConversationId.value;
  const text = content.trim();
  if (conversationId === null || !text) return false;

  const quoteMessageId = quotedMessage.value?.id ?? null;

  sendingMessage.value = true;
  try {
    const dto = await sendMessageApi(conversationId, text, type, quoteMessageId);
    const message = mapMessage(dto);
    const list = messagesByConversation.value[conversationId] || [];

    // Socket 会同时推送自己发送的消息，按 id 去重，避免出现两条
    if (!list.some(item => item.id === message.id)) {
      list.push(message);
      list.sort((a, b) => a.id - b.id);
    }

    messagesByConversation.value[conversationId] = list;

    const conversation = conversations.value.find(item => item.id === conversationId);
    if (conversation) {
      conversation.lastMessage = type === 'image' ? '[图片]' : message.content;
      conversation.lastMessageSenderName = message.senderName || '';
      conversation.lastMessageAt = message.createdAt;
    }

    quotedMessage.value = null;
    return true;
  } catch (error: any) {
    setChatError(error.message || '发送消息失败');
    return false;
  } finally {
    sendingMessage.value = false;
  }
};

const sendImage = async (imageBase64: string) => {
  const conversationId = activeConversationId.value;
  if (conversationId === null) return false;

  try {
    const url = await uploadChatImageApi(imageBase64);
    if (!url) return false;
    return await sendMessage(url, 'image', conversationId);
  } catch (error: any) {
    setChatError(error.message || '发送图片失败');
    return false;
  }
};

const getMessageDraft = (conversationId: number) => messageDrafts.value[conversationId] || '';

const setMessageDraft = (conversationId: number, value: string) => {
  if (value) {
    messageDrafts.value[conversationId] = value;
  } else {
    delete messageDrafts.value[conversationId];
  }
};

const quoteMessage = (message: ChatMessage) => {
  quotedMessage.value = message;
};

const clearQuoteMessage = () => {
  quotedMessage.value = null;
};

const applyMessageRecalled = (payload: { conversationId: number; messageId: number }) => {
  const list = messagesByConversation.value[payload.conversationId];
  if (!list) return;

  const target = list.find(item => item.id === payload.messageId);
  if (target) {
    target.content = '';
    target.recalledAt = new Date().toISOString();
  }
};

const recallMessage = async (message: ChatMessage) => {
  try {
    await recallMessageApi(message.id);
    applyMessageRecalled({
      conversationId: message.conversationId,
      messageId: message.id,
    });
    return true;
  } catch (error: any) {
    setChatError(error.message || '撤回消息失败');
    return false;
  }
};

const setCurrentUser = (userId: number) => {
  currentUserId.value = Number(userId) || 0;
};

interface IncomingMessagePayload {
  conversationId: number;
  message: ChatMessage;
}

const handleIncomingMessage = (payload: IncomingMessagePayload) => {
  if (!payload || !payload.message) return;

  const { conversationId, message } = payload;
  const conversation = conversations.value.find(item => item.id === conversationId);

  if (!conversation) {
    loadConversations();
    return;
  }

  const list = messagesByConversation.value[conversationId];
  if (list && !list.some(item => item.id === message.id)) {
    list.push(message);
    list.sort((a, b) => a.id - b.id);
  }

  conversation.lastMessage = message.type === 'image' ? '[图片]' : message.content;
  conversation.lastMessageSenderName = message.senderName || '';
  conversation.lastMessageAt = message.createdAt;
  conversation.hidden = false;

  if (activeConversationId.value === conversationId) {
    if (!list) {
      loadMessages(conversationId);
    }
    markConversationReadApi(conversationId).catch(() => {
      // 已读上报失败不阻塞消息展示
    });
  } else if (message.type !== 'system' && message.senderId !== currentUserId.value) {
    conversation.unread += 1;
  }
};

const applyPresence = (userId: number, online: boolean) => {
  contacts.value.forEach((friend) => {
    if (friend.id === userId) {
      friend.online = online;
    }
  });

  conversations.value.forEach((conversation) => {
    if (conversation.peer && conversation.peer.id === userId) {
      conversation.peer.online = online;
    }
  });
};

const removeTypingUser = (conversationId: number, userId: number) => {
  const current = typingUsers.value[conversationId];
  if (!current || !(userId in current)) return;

  const next = { ...current };
  delete next[userId];
  typingUsers.value = { ...typingUsers.value, [conversationId]: next };
};

const setTyping = (conversationId: number, userId: number, username: string, typing: boolean) => {
  const key = `${conversationId}:${userId}`;
  const timer = typingTimers.get(key);
  if (timer) {
    clearTimeout(timer);
    typingTimers.delete(key);
  }

  if (!typing) {
    removeTypingUser(conversationId, userId);
    return;
  }

  typingUsers.value = {
    ...typingUsers.value,
    [conversationId]: {
      ...(typingUsers.value[conversationId] || {}),
      [userId]: username,
    },
  };

  typingTimers.set(key, setTimeout(() => {
    typingTimers.delete(key);
    removeTypingUser(conversationId, userId);
  }, 5000));
};

const applyMessageRead = (payload: {
  conversationId: number;
  userId: number;
  lastReadMessageId: number;
}) => {
  const conversation = conversations.value.find(item => item.id === payload.conversationId);
  if (
    !conversation ||
    conversation.type !== 'private' ||
    !conversation.peer ||
    conversation.peer.id !== payload.userId
  ) {
    return;
  }

  conversation.peerLastReadMessageId = Math.max(
    conversation.peerLastReadMessageId || 0,
    payload.lastReadMessageId || 0
  );
};

const createGroupChat = async (name: string, memberIds: number[]) => {
  try {
    const dto = await createGroupApi(name, memberIds);
    const conversation = mapConversation(dto);

    if (!conversations.value.some(item => item.id === conversation.id)) {
      conversations.value.unshift(conversation);
    }

    mode.value = 'messages';
    searchQuery.value = '';
    selectConversation(conversation.id);
    return true;
  } catch (error: any) {
    setChatError(error.message || '创建群聊失败');
    return false;
  }
};

const loadGroupMembers = async (conversationId: number): Promise<ChatGroupMember[]> => {
  try {
    return await getConversationMembersApi(conversationId);
  } catch (error: any) {
    setChatError(error.message || '加载群成员失败');
    return [];
  }
};

const inviteMembers = async (conversationId: number, userIds: number[]) => {
  try {
    await inviteGroupMembersApi(conversationId, userIds);
    await loadConversations();
    return true;
  } catch (error: any) {
    setChatError(error.message || '邀请群成员失败');
    return false;
  }
};

const leaveGroupChat = async (conversationId: number) => {
  try {
    await leaveGroupApi(conversationId);
    delete messagesByConversation.value[conversationId];
    if (activeConversationId.value === conversationId) {
      activeConversationId.value = null;
    }
    await loadConversations();
    return true;
  } catch (error: any) {
    setChatError(error.message || '退出群聊失败');
    return false;
  }
};

const renameGroupChat = async (conversationId: number, name: string) => {
  try {
    await renameGroupApi(conversationId, name);
    await loadConversations();
    return true;
  } catch (error: any) {
    setChatError(error.message || '修改群名称失败');
    return false;
  }
};

const updateGroupAvatarChat = async (conversationId: number, avatarBase64: string) => {
  try {
    await updateGroupAvatarApi(conversationId, avatarBase64);
    await loadConversations();
    return true;
  } catch (error: any) {
    setChatError(error.message || '修改群头像失败');
    return false;
  }
};

const updateGroupAnnouncementChat = async (conversationId: number, content: string) => {
  try {
    await updateGroupAnnouncementApi(conversationId, content);
    await loadConversations();
    return true;
  } catch (error: any) {
    setChatError(error.message || '发布群公告失败');
    return false;
  }
};

const removeGroupMemberChat = async (conversationId: number, userId: number) => {
  try {
    await removeGroupMemberApi(conversationId, userId);
    await loadConversations();
    return true;
  } catch (error: any) {
    setChatError(error.message || '移除群成员失败');
    return false;
  }
};

const hideConversation = async (conversationId: number) => {
  try {
    await deleteConversationApi(conversationId);
    const conversation = conversations.value.find(item => item.id === conversationId);
    if (conversation) {
      // 仅从会话列表隐藏，保留在通讯录群聊中
      conversation.hidden = true;
      conversation.unread = 0;
    }
    delete messagesByConversation.value[conversationId];
    delete messagesHasMore.value[conversationId];

    if (activeConversationId.value === conversationId) {
      activeConversationId.value = null;
    }
    return true;
  } catch (error: any) {
    setChatError(error.message || '隐藏会话失败');
    return false;
  }
};

const clearChatHistory = async (conversationId: number) => {
  try {
    await clearConversationMessagesApi(conversationId);
    messagesByConversation.value[conversationId] = [];
    messagesHasMore.value[conversationId] = false;

    const conversation = conversations.value.find(item => item.id === conversationId);
    if (conversation) {
      conversation.lastMessage = '';
      conversation.lastMessageSenderName = '';
      conversation.unread = 0;
    }
    return true;
  } catch (error: any) {
    setChatError(error.message || '清空聊天记录失败');
    return false;
  }
};

const deleteConversation = async (conversationId: number) => {
  const cleared = await clearChatHistory(conversationId);
  if (!cleared) return false;
  return hideConversation(conversationId);
};

const acceptRequest = async (id: number) => {
  try {
    await acceptFriendRequestApi(id);
    await Promise.all([loadFriends(), loadFriendRequests()]);
  } catch (error: any) {
    setChatError(error.message || '同意好友申请失败');
  }
};

const rejectRequest = async (id: number) => {
  try {
    await rejectFriendRequestApi(id);
    await loadFriendRequests();
  } catch (error: any) {
    setChatError(error.message || '拒绝好友申请失败');
  }
};

const sendFriendRequest = async (user: ChatUser, message = '') => {
  try {
    await sendFriendRequestApi(user.id, message);
    await loadFriendRequests();
    return true;
  } catch (error: any) {
    setChatError(error.message || '发送好友申请失败');
    return false;
  }
};

const updateFriendRemarkChat = async (friendId: number, remark: string) => {
  try {
    await updateFriendRemarkApi(friendId, remark);
    const target = contacts.value.find(item => item.id === friendId);
    if (target) {
      target.remark = remark;
    }
    await loadConversations();
    return true;
  } catch (error: any) {
    setChatError(error.message || '设置备注失败');
    return false;
  }
};

const removeFriend = async (friendId: number) => {
  try {
    await removeFriendApi(friendId);
    await Promise.all([loadFriends(), loadFriendRequests()]);
    return true;
  } catch (error: any) {
    setChatError(error.message || '删除好友失败');
    return false;
  }
};

const searchCandidates = async (keyword: string) => {
  const trimmed = keyword.trim();
  if (!trimmed) {
    candidateUsers.value = [];
    return;
  }

  candidateLoading.value = true;
  try {
    const list = await searchUsersApi(trimmed);
    candidateUsers.value = list.map(toChatUser);
  } catch (error: any) {
    candidateUsers.value = [];
    setChatError(error.message || '搜索用户失败');
  } finally {
    candidateLoading.value = false;
  }
};

const clearCandidates = () => {
  candidateUsers.value = [];
};

const hasOutgoingRequest = (userId: number) =>
  friendRequests.value.some(
    item => item.user.id === userId && item.direction === 'outgoing' && item.status === 'pending'
  );

export function useChatStore() {
  return {
    mode,
    searchQuery,
    conversations,
    contacts,
    friendRequests,
    messagesByConversation,
    activeConversationId,
    activeConversation,
    activeMessages,
    activeTypingUsers,
    typingLabel,
    filteredConversations,
    filteredContacts,
    pendingIncomingCount,
    totalUnread,
    messagesHasMore,
    candidateUsers,
    friendsLoading,
    requestsLoading,
    candidateLoading,
    conversationsLoading,
    messagesLoading,
    sendingMessage,
    chatError,
    initChatData,
    loadFriends,
    loadFriendRequests,
    loadConversations,
    loadMessages,
    setMode,
    selectConversation,
    openChatWith,
    sendMessage,
    sendImage,
    getMessageDraft,
    setMessageDraft,
    quotedMessage,
    quoteMessage,
    clearQuoteMessage,
    applyMessageRecalled,
    recallMessage,
    setCurrentUser,
    handleIncomingMessage,
    applyPresence,
    setTyping,
    applyMessageRead,
    createGroupChat,
    loadGroupMembers,
    inviteMembers,
    leaveGroupChat,
    renameGroupChat,
    updateGroupAvatarChat,
    updateGroupAnnouncementChat,
    removeGroupMemberChat,
    hideConversation,
    deleteConversation,
    clearChatHistory,
    currentUserId,
    selectedFriendId,
    selectedGroupId,
    selectedFriend,
    selectedGroup,
    selectFriendContact,
    selectGroupContact,
    acceptRequest,
    rejectRequest,
    sendFriendRequest,
    removeFriend,
    updateFriendRemarkChat,
    searchCandidates,
    clearCandidates,
    hasOutgoingRequest,
  };
}
