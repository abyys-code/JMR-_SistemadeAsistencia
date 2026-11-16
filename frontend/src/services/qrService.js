import { api } from './api.js';
export const qrService={
  student:id=>api.get(`/estudiantes/qr?id=${encodeURIComponent(id)}`),
  manage:(id,action,revision,motivo)=>api.post(`/estudiantes/qr/${action}?id=${encodeURIComponent(id)}`,{revision,motivo}),
  status:()=>api.get('/control-qr'),
  statistics:()=>api.get('/control-qr?estadisticas=1'),
  scan:(token,operation={})=>api.post('/control-qr',{token,...operation},{timeoutMs:12000}),
  search:q=>api.get('/control-qr?'+new URLSearchParams({q})),
  manual:id=>api.post('/control-qr',{estudiante_id:id},{timeoutMs:12000}),
};
