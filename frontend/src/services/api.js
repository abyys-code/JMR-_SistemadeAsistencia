const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
let csrfToken = null;
export const api = {
  setCsrfToken(token) { csrfToken = token; },
  async request(endpoint, options = {}) {
    const method = options.method || 'GET';
    const headers = { Accept: 'application/json', ...options.headers };
    if (options.body) headers['Content-Type'] = 'application/json';
    if (!['GET', 'HEAD'].includes(method) && csrfToken) headers['X-CSRF-Token'] = csrfToken;
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, method, headers, credentials: 'include', cache: 'no-store' });
    } catch {
      throw new Error('No se pudo conectar con SIGAE. Comprueba que el backend PHP esté activo.');
    }
    let payload;
    if (response.ok && options.responseType === 'blob') {
      if (!response.headers.get('Content-Type')?.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')) throw new Error('La API no devolvió un archivo Excel válido.');
      return response.blob();
    }
    try { payload = await response.json(); } catch {
      throw new Error('El backend no devolvió JSON. Revisa la URL de la API y el servidor PHP.');
    }
    if (!response.ok || !payload.success) {
      const error = new Error(payload.message || `Error HTTP ${response.status}`);
      error.status = response.status;
      error.errors = payload.errors;
      if (response.status === 401 && endpoint !== '/auth/login') window.dispatchEvent(new Event('sigae:unauthorized'));
      throw error;
    }
    return payload.data;
  },
  get(endpoint, options = {}) { return this.request(endpoint, { ...options, method: 'GET' }); },
  post(endpoint, body = {}, options = {}) { return this.request(endpoint, { ...options, method: 'POST', body: JSON.stringify(body) }); },
  put(endpoint, body, options = {}) { return this.request(endpoint, { ...options, method: 'PUT', body: JSON.stringify(body) }); },
  delete(endpoint, options = {}) { return this.request(endpoint, { ...options, method: 'DELETE' }); },
};
