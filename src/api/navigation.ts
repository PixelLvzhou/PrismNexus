import request from '@/utils/request';

const API_BASE = '/api/navigation';

export const getNavigations = async () => {
  const data = await request(`${API_BASE}`, {
    method: 'GET',
  });
  return data;
};

export const getAllNavigations = async (params?: { page?: number; page_size?: number }) => {
  const query = new URLSearchParams(params).toString();
  const data = await request(`${API_BASE}/all${query ? `?${query}` : ''}`, {
    method: 'GET',
  });
  return data;
};

export const createNavigation = async (navData: any) => {
  const data = await request(`${API_BASE}`, {
    method: 'POST',
    body: navData,
  });
  return data;
};

export const updateNavigation = async (id: number, navData: any) => {
  const data = await request(`${API_BASE}/${id}`, {
    method: 'PUT',
    body: navData,
  });
  return data;
};

export const deleteNavigation = async (id: number) => {
  const data = await request(`${API_BASE}/${id}`, {
    method: 'DELETE',
  });
  return data;
};

export const getNavigationMenu = async () => {
  const data = await request(`${API_BASE}/menu`, {
    method: 'GET',
  });
  return data;
};

export const addNavigationMenu = async (navigationId: number) => {
  const data = await request(`${API_BASE}/menu`, {
    method: 'POST',
    body: { navigation_id: navigationId },
  });
  return data;
};

export const removeNavigationMenu = async (menuId: number) => {
  const data = await request(`${API_BASE}/menu/${menuId}`, {
    method: 'DELETE',
  });
  return data;
};

export const updateNavigationMenuSort = async (menuId: number, direction: 'up' | 'down') => {
  const data = await request(`${API_BASE}/menu/${menuId}/sort`, {
    method: 'PUT',
    body: { direction },
  });
  return data;
};

export default {
  getNavigations,
  getAllNavigations,
  createNavigation,
  updateNavigation,
  deleteNavigation,
  getNavigationMenu,
  addNavigationMenu,
  removeNavigationMenu,
  updateNavigationMenuSort,
};
