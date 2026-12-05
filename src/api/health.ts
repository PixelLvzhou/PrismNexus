import request from '@/utils/request';

export type StatusValue = 'normal' | 'error' | 'unknown';

export interface SystemStatus {
  server: StatusValue;
  database: StatusValue;
  api: StatusValue;
  redis: StatusValue;
  onlineUsers: number;
  timestamp: string;
}

export const getSystemStatus = async (): Promise<SystemStatus> => {
  const data = await request<SystemStatus>(
    '/api/health/system-status',
    {
      method: 'GET',
      auth: true,
    }
  );

  return data;
};
