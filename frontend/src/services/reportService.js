import { api } from './api.js';
const query = values => new URLSearchParams(Object.entries(values).filter(([,v]) => v !== '' && v !== null && v !== undefined));
export const reportService = {
  catalog: () => api.get('/reportes/catalogos'),
  students: filters => api.get(`/reportes/estudiantes?${query(filters)}`),
  list: filters => api.get(`/reportes?${query(filters)}`),
  pdf: (filters, revision) => api.get(`/reportes/pdf?${query({...filters, revision})}`, {responseType:'blob'}),
  excel: (filters, revision) => api.get(`/reportes/excel?${query({...filters, revision})}`, {responseType:'blob'}),
};
