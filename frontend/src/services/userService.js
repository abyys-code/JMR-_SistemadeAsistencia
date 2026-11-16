import { api } from './api.js';
const query = values => new URLSearchParams(Object.entries(values).filter(([,v])=>v!=='' && v!=null)).toString();
const base = teachers => teachers ? '/docentes' : '/usuarios';
export const userService = {
  roles: () => api.get('/usuarios/roles'),
  person: (type,document) => api.get(`/usuarios/persona?${query({tipo_documento:type,numero_documento:document})}`),
  recovery:id=>api.get(`/usuarios/recuperacion?${query({id})}`),
  pdf:(filters,teachers=false)=>api.get(`${base(teachers)}/pdf?${query(filters)}`,{responseType:'blob'}),
  reactivate:(id,body)=>api.post(`/usuarios/reactivar?${query({id})}`,body),
  activate:(id,revision)=>api.post(`/usuarios/activar?${query({id})}`,{revision}),
  list: (filters,teachers=false) => api.get(`${base(teachers)}?${query(filters)}`),
  detail: (id,teachers=false) => api.get(`${base(teachers)}/detalle?${query({id})}`),
  create: (body,teachers=false) => api.post(base(teachers),body),
  update: (id,body,teachers=false) => api.put(`${base(teachers)}?${query({id})}`,body),
  archive: (id,revision,teachers=false) => api.post(`${base(teachers)}/eliminar?${query({id})}`,{revision}),
  state: (id,estado,revision,teachers=false) => api.post(`${base(teachers)}/estado?${query({id})}`,{estado,revision}),
};
