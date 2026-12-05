import request from '@/utils/request';

export interface Notification {
  id: number;
  user_id: number;
  type: 'system' | 'broadcast' | 'task';
  type_name: string;
  title: string;
  content: string | null;
  related_id: number | null;
  related_type: string | null;
  is_read: number;
  task_status: 'pending' | 'completed' | null;
  route: string | null;
  created_at: string;
}

export interface NotificationPagination {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface NotificationResponse {
  notifications: Notification[];
  pagination: NotificationPagination;
}

export interface NotificationUnreadCount {
  count: number;
  by_type: {
    system: number;
    broadcast: number;
    task: number;
  };
}

export interface NotificationType {
  value: string;
  label: string;
  description: string;
}

export interface NotificationTypesResponse {
  types: NotificationType[];
}

export const getNotifications = async (params?: {
  type?: string;
  is_read?: number;
  page?: number;
  page_size?: number;
}): Promise<NotificationResponse> => {
  const queryParams = new URLSearchParams();
  if (params?.type) queryParams.append('type', params.type);
  if (params?.is_read !== undefined) queryParams.append('is_read', params.is_read.toString());
  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.page_size) queryParams.append('page_size', params.page_size.toString());

  const queryString = queryParams.toString();
  const url = queryString ? `/api/notifications?${queryString}` : '/api/notifications';

  return request<NotificationResponse>(url, {
    method: 'GET',
  });
};

export const getUnreadCount = async (): Promise<NotificationUnreadCount> => {
  return request<NotificationUnreadCount>('/api/notifications/unread-count', {
    method: 'GET',
  });
};

export const getNotificationTypes = async (): Promise<NotificationTypesResponse> => {
  return request<NotificationTypesResponse>('/api/notifications/types', {
    method: 'GET',
  });
};

export const markAsRead = async (notificationId: number): Promise<{ success: boolean; message: string }> => {
  return request<{ success: boolean; message: string }>(`/api/notifications/${notificationId}/read`, {
    method: 'PUT',
  });
};

export const markAllAsRead = async (): Promise<{ success: boolean; message: string; count: number }> => {
  return request<{ success: boolean; message: string; count: number }>('/api/notifications/read-all', {
    method: 'PUT',
  });
};
