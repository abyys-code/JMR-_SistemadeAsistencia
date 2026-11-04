import { renderDashboardPage } from '../pages/dashboard/DashboardPage.js';
import { renderEstudiantesPage } from '../pages/estudiantes/EstudiantesPage.js';
import { renderUsuariosPage } from '../pages/usuarios/UsuariosPage.js';
import { renderEstructuraPage } from '../pages/academico/EstructuraPage.js';
import { renderCalendarioPage } from '../pages/academico/CalendarioPage.js';
import { renderAsistenciasPage } from '../pages/asistencias/AsistenciasPage.js';
import { renderControlQrPage } from '../pages/control-qr/ControlQrPage.js';
import { renderReportesPage } from '../pages/reportes/ReportesPage.js';
const ALL = ['ADMINISTRADOR', 'AUXILIAR', 'DOCENTE'];
const OFFICE = ['ADMINISTRADOR', 'AUXILIAR'];
export const routes = [
  { path: '#/dashboard', title: 'Resumen general', icon: 'layout-dashboard', roles: ALL, render: renderDashboardPage },
  { path: '#/mis-secciones', title: 'Mi aula y Mi asistencia', icon: 'users', roles: ['DOCENTE'], render: renderAsistenciasPage },
  { path: '#/estudiantes', title: 'Registro de estudiantes', icon: 'users', roles: OFFICE, render: renderEstudiantesPage },
  { path: '#/usuarios', title: 'Usuarios y docentes', icon: 'users', roles: ['ADMINISTRADOR'], render: renderUsuariosPage },
  { path: '#/estructura', title: 'Estructura escolar', icon: 'school', roles: ['ADMINISTRADOR'], render: renderEstructuraPage },
  { path: '#/calendario', title: 'Calendario escolar', icon: 'calendar', roles: ['ADMINISTRADOR'], render: renderCalendarioPage },
  { path: '#/asistencias', title: 'Asistencias', icon: 'clipboard-check', roles: OFFICE, render: renderAsistenciasPage },
  { path: '#/control-qr', title: 'Control de ingreso QR', icon: 'qr-code', roles: ['AUXILIAR'], render: renderControlQrPage, standalone: true },
  { path: '#/reportes', title: 'Reportes', icon: 'file-spreadsheet', roles: OFFICE, render: renderReportesPage },
];
export const DEFAULT_ROUTE = '#/dashboard';
export const homeRoute = user => user?.rol==='DOCENTE' ? '#/mis-secciones' : DEFAULT_ROUTE;
