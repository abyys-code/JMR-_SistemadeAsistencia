import { renderDashboardPage } from '../pages/dashboard/DashboardPage.js';
import { renderEstudiantesPage } from '../pages/estudiantes/EstudiantesPage.js';
const ALL = ['ADMINISTRADOR', 'AUXILIAR', 'DOCENTE'];
const OFFICE = ['ADMINISTRADOR', 'AUXILIAR'];
export const routes = [
  { path: '#/dashboard', title: 'Resumen general', icon: 'layout-dashboard', roles: ALL, render: renderDashboardPage },
  { path: '#/mis-secciones', title: 'Mis secciones', icon: 'users', roles: ['DOCENTE'], render: () => renderDashboardPage(true) },
  { path: '#/estudiantes', title: 'Estudiantes', icon: 'users', roles: OFFICE, render: renderEstudiantesPage },
  { path: '#/usuarios', title: 'Usuarios y docentes', icon: 'users', roles: ['ADMINISTRADOR'] },
  { path: '#/estructura', title: 'Estructura escolar', icon: 'school', roles: ['ADMINISTRADOR'] },
  { path: '#/calendario', title: 'Calendario escolar', icon: 'calendar', roles: ['ADMINISTRADOR'] },
  { path: '#/asistencias', title: 'Asistencias', icon: 'clipboard-check', roles: ALL },
  { path: '#/control-qr', title: 'Control de ingreso QR', icon: 'qr-code', roles: OFFICE },
  { path: '#/reportes', title: 'Reportes', icon: 'file-spreadsheet', roles: OFFICE },
];
export const DEFAULT_ROUTE = '#/dashboard';
