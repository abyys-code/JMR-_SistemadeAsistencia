import { api } from './api.js';
const query = values => new URLSearchParams(Object.entries(values).filter(([,v])=>v!=='' && v!=null)).toString();
export const academicService = {
  catalog: () => api.get('/academico/catalogos'),
  list: (resource,filters={}) => api.get(`/academico/${resource}?${query(filters)}`),
  detail: (resource,id) => api.get(`/academico/${resource}/detalle?${query({id})}`),
  save: (resource,body,id=null) => id ? api.put(`/academico/${resource}?${query({id})}`,body) : api.post(`/academico/${resource}`,body),
  finish: (id,revision) => api.post(`/academico/asignaciones_docentes/finalizar?${query({id})}`,{revision}),
};
