import { api } from './api.js';
const query=filters=>new URLSearchParams(Object.entries(filters).filter(([,v])=>v!==''&&v!=null)).toString();
export const attendanceService={
  catalog:()=>api.get('/asistencias/catalogos'),
  list:filters=>api.get(`/asistencias?${query(filters)}`),
  save:body=>api.post('/asistencias',body),
};
