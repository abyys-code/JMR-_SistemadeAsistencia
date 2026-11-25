import { api } from './api.js';
const query = values => new URLSearchParams(Object.entries(values).filter(([,value]) => value !== '' && value != null)).toString();
export const studentService = {
  import: body => api.request('/estudiantes/importar',{method:'POST',body}),
  catalog: () => api.get('/estudiantes/catalogos'),
  list: filters => api.get(`/estudiantes?${query(filters)}`),
  detail: (id,year) => api.get(`/estudiantes/detalle?${query({id,anio_escolar_id:year})}`),
  pdf:id=>api.get(`/estudiantes/pdf?${query({id})}`,{responseType:'blob'}),
  guardian: (type, number) => api.get(`/apoderados/buscar?${query({tipo_documento:type, numero_documento:number})}`),
  create: data => api.post('/estudiantes', data),
  update: (id, data) => api.put(`/estudiantes?${query({id})}`, data),
  archive: (id, revision) => api.post(`/estudiantes/eliminar?${query({id})}`, {revision}),
  deactivate: (id, revision) => api.post(`/estudiantes/desactivar?${query({id})}`, {revision}),
};
