import { api } from './api.js';
let currentUser = null;
export const roleLabels = { ADMINISTRADOR: 'Administrador', AUXILIAR: 'Auxiliar', DOCENTE: 'Docente' };
export const authService = {
  getCurrentUser: () => currentUser,
  isAuthenticated: () => currentUser !== null,
  clear() { currentUser = null; api.setCsrfToken(null); },
  async restore() {
    try {
      const data = await api.get('/auth/me');
      currentUser = data.user; api.setCsrfToken(data.csrfToken); window.dispatchEvent(new Event('sigae:authenticated')); return currentUser;
    } catch (error) { this.clear(); if (error.status !== 401) throw error; return null; }
  },
  async login(username, password) {
    const token = await api.get('/auth/csrf');
    api.setCsrfToken(token.csrfToken);
    const data = await api.post('/auth/login', { username, password });
    currentUser = data.user; api.setCsrfToken(data.csrfToken); window.dispatchEvent(new Event('sigae:authenticated')); return currentUser;
  },
  async logout() {
    await api.post('/auth/logout'); this.clear();
    window.dispatchEvent(new Event('sigae:logged-out'));
  },
  async station(unlock=false,password='') {
    const data=await api.post(unlock?'/auth/qr-unlock':'/auth/qr-station',unlock?{password}:{});
    currentUser=data.user;api.setCsrfToken(data.csrfToken);return currentUser;
  },
};
