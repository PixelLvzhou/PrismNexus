import request from '@/utils/request';

export interface ActivityRecord {
  id: number;
  user_id: number;
  user_name: string;
  user_avatar: string | null;
  user_role: string;
  action: string;
  target_name: string | null;
  type: string;
  type_name: string;
  status: string;
  ip_address: string | null;
  created_at: string;
}

export interface ActivityRecordsResponse {
  records: ActivityRecord[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

export const getActivityRecords = async (pageSize: number = 6): Promise<ActivityRecordsResponse> => {
  const data = await request<ActivityRecordsResponse>(
    `/api/activity/records?page=1&page_size=${pageSize}`,
    {
      method: 'GET',
      auth: true,
    }
  );

  return data;
};
