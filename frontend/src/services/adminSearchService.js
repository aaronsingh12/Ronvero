import api from './axiosInstance.js';

export const adminSearchService = {
  search: (query) => api.get('/admin/search', { params: { q: query } }).then((r) => r.data),
};
