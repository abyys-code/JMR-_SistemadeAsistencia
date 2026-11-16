import { studentMessage, studentErrorDetails } from '../utils/studentTerminology.js';
const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
let csrfToken = null;
export const api = {
  setCsrfToken(token) { csrfToken = token; },
  async request(endpoint, options = {}) {
    const method = options.method || 'GET';
    const headers = { Accept: 'application/json', ...options.headers };
    if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (!['GET', 'HEAD'].includes(method) && csrfToken) headers['X-CSRF-Token'] = csrfToken;
    let response;const controller=options.timeoutMs?new AbortController():null;
    const timer=controller?setTimeout(()=>controller.abort(),options.timeoutMs):null;
    try {
      response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, signal:options.signal||controller?.signal, method, headers, credentials: 'include', cache: 'no-store' });
    } catch {
      const error=new Error('No se pudo conectar con SIGAE. La operación puede necesitar confirmación.');error.retryable=true;throw error;
    }finally{if(timer)clearTimeout(timer);}
    let payload;
    if (response.ok && options.responseType === 'blob') {
      if (!['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/pdf'].some(type=>response.headers.get('Content-Type')?.includes(type))) throw new Error('No se pudo descargar el reporte. Reintenta la descarga.');
      return response.blob();
    }
    try { payload = await response.json(); } catch {
      const error=new Error('No se pudo interpretar la respuesta del sistema. Reintenta para confirmar la operación.');error.retryable=true;throw error;
    }
    if (!response.ok || !payload.success) {
      const error = new Error(studentMessage(payload.message) || `Error HTTP ${response.status}`);
      error.status = response.status;
      error.errors = studentErrorDetails(payload.errors);
      error.retryable=[408,429,500,502,503,504].includes(response.status);
      if (response.status === 401 && endpoint !== '/auth/login') window.dispatchEvent(new Event('sigae:unauthorized'));
      if (response.status === 423) window.dispatchEvent(new Event('sigae:station-locked'));
      throw error;
    }
    return payload.data;
  },
  get(endpoint, options = {}) { return this.request(endpoint, { ...options, method: 'GET' }); },
  post(endpoint, body = {}, options = {}) { return this.request(endpoint, { ...options, method: 'POST', body: JSON.stringify(body) }); },
  put(endpoint, body, options = {}) { return this.request(endpoint, { ...options, method: 'PUT', body: JSON.stringify(body) }); },
  delete(endpoint, options = {}) { return this.request(endpoint, { ...options, method: 'DELETE' }); },
};
