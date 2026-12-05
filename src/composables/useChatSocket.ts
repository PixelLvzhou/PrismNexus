import { io, type Socket } from 'socket.io-client';
import { useChatStore } from './useChatStore';
import { handleAuthFailure } from '@/utils/request';

let socket: Socket | null = null;
let hasConnected = false;

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  SESSION_REPLACED: '您的账号已在其他设备登录，当前会话已失效',
  SESSION_EXPIRED: '登录状态已失效，请重新登录',
  ACCOUNT_DISABLED: '账号已被封禁，请联系作者进行解封',
  ACCOUNT_INVALID: '账号不存在或已被删除',
  TOKEN_INVALID: '登录状态已失效，请重新登录',
  TOKEN_EXPIRED: '登录状态已失效，请重新登录',
};

export const connectChatSocket = (): Socket | null => {
  const token = localStorage.getItem('token');
  if (!token) return null;

  if (socket) {
    socket.auth = { token };
    if (!socket.connected) {
      socket.connect();
    }
    return socket;
  }

  const store = useChatStore();

  socket = io(window.location.origin, {
    path: '/socket.io',
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });

  socket.on('connect', () => {
    // 断线重连后补拉一次数据，避免漏消息
    if (hasConnected) {
      store.loadConversations();
      store.loadFriends();
      store.loadFriendRequests();
    }
    hasConnected = true;
  });

  socket.on('message:new', (payload) => {
    store.handleIncomingMessage(payload);
  });

  socket.on('message:recalled', (payload: { conversationId: number; messageId: number }) => {
    store.applyMessageRecalled(payload);
  });

  socket.on('presence', (payload: { userId: number; online: boolean }) => {
    store.applyPresence(payload.userId, payload.online);
  });

  socket.on('typing', (payload: {
    conversationId: number;
    userId: number;
    username: string;
    typing: boolean;
  }) => {
    store.setTyping(payload.conversationId, payload.userId, payload.username, payload.typing);
  });

  socket.on('message:read', (payload: {
    conversationId: number;
    userId: number;
    lastReadMessageId: number;
  }) => {
    store.applyMessageRead(payload);
  });

  socket.on('conversation:update', () => {
    store.loadConversations();
  });

  socket.on('friend:request', () => {
    store.loadFriendRequests();
  });

  socket.on('friend:accepted', () => {
    store.loadFriends();
    store.loadFriendRequests();
    store.loadConversations();
  });

  socket.on('friend:removed', () => {
    store.loadFriends();
    store.loadConversations();
  });

  socket.on('session:replaced', () => {
    handleAuthFailure('您的账号已在其他设备登录，当前会话已失效');
    disconnectChatSocket();
  });

  socket.on('connect_error', (error) => {
    const message = AUTH_ERROR_MESSAGES[error.message];
    if (message) {
      handleAuthFailure(message);
      disconnectChatSocket();
    }
  });

  return socket;
};

export const disconnectChatSocket = () => {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
};

let typingTimer: ReturnType<typeof setTimeout> | null = null;
let typingConversationId: number | null = null;
let isTyping = false;

export const sendTyping = (conversationId: number, typing: boolean) => {
  if (!socket || !socket.connected) return;

  if (typing) {
    if (!isTyping || typingConversationId !== conversationId) {
      if (isTyping && typingConversationId !== null) {
        socket.emit('typing:stop', { conversationId: typingConversationId });
      }
      socket.emit('typing:start', { conversationId });
      isTyping = true;
      typingConversationId = conversationId;
    }

    if (typingTimer) clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      if (socket && socket.connected && typingConversationId !== null) {
        socket.emit('typing:stop', { conversationId: typingConversationId });
      }
      isTyping = false;
      typingTimer = null;
    }, 3000);
    return;
  }

  if (typingTimer) {
    clearTimeout(typingTimer);
    typingTimer = null;
  }

  if (isTyping && typingConversationId !== null) {
    socket.emit('typing:stop', { conversationId: typingConversationId });
  }
  isTyping = false;
  typingConversationId = null;
};
