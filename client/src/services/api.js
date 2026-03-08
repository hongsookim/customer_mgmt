import axios from 'axios';

const API = axios.create({
  baseURL: '/api',
});

export const customerApi = {
  list: (params) => API.get('/customers', { params }),
  get: (id) => API.get(`/customers/${id}`),
  create: (data) => API.post('/customers', data),
  update: (id, data) => API.put(`/customers/${id}`, data),
  delete: (id) => API.delete(`/customers/${id}`),
};

export const treatmentApi = {
  list: (params) => API.get('/treatments', { params }),
  byCustomer: (customerId) => API.get(`/treatments/customer/${customerId}`),
  create: (data) => API.post('/treatments', data),
  update: (id, data) => API.put(`/treatments/${id}`, data),
  delete: (id) => API.delete(`/treatments/${id}`),
};

export const statsApi = {
  dashboard: () => API.get('/stats/dashboard'),
  monthly: (year) => API.get('/stats/monthly', { params: { year } }),
  byDoctor: (params) => API.get('/stats/by-doctor', { params }),
};

export const csvApi = {
  exportCsv: (type) => API.get(`/csv/export/${type}`, { responseType: 'blob' }),
  importCsv: (type, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return API.post(`/csv/import/${type}`, formData);
  },
};

export default API;
