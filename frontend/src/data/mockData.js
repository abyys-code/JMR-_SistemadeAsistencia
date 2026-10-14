/**
 * Datos simulados para desarrollo del frontend sin backend
 * Mapeo estricto con las tablas de bd.sql
 */

export const mockUsuarioActual = {
  id: 1,
  username: 'admin.jmr',
  rol: 'ADMINISTRADOR',
  persona: {
    nombres: 'Carlos Alberto',
    apellidos: 'Mendoza Ramos',
    tipo_documento: 'DNI',
    numero_documento: '40123456',
    correo: 'administracion@jmr.edu.pe'
  }
};

export const mockEstudiantes = [
  {
    id: 1,
    codigo_estudiante: 'EST-2026-001',
    nombres: 'Mateo Sebastián',
    apellidos: 'García Paredes',
    numero_documento: '71234567',
    nivel: 'Secundaria',
    grado: '3°',
    seccion: 'A',
    estado: 'ACTIVO',
    qr_hash: 'QR-EST-71234567-2026'
  },
  {
    id: 2,
    codigo_estudiante: 'EST-2026-002',
    nombres: 'Valeria Lucía',
    apellidos: 'Flores Mamani',
    numero_documento: '72345678',
    nivel: 'Secundaria',
    grado: '3°',
    seccion: 'A',
    estado: 'ACTIVO',
    qr_hash: 'QR-EST-72345678-2026'
  },
  {
    id: 3,
    codigo_estudiante: 'EST-2026-003',
    nombres: 'Diego Alejandro',
    apellidos: 'Quispe Condori',
    numero_documento: '73456789',
    nivel: 'Primaria',
    grado: '5°',
    seccion: 'B',
    estado: 'ACTIVO',
    qr_hash: 'QR-EST-73456789-2026'
  }
];

export const mockResumenHoy = {
  fecha: new Date().toISOString().split('T')[0],
  modalidad: 'PRESENCIAL',
  totalMatriculados: 840,
  presentes: 780,
  tardanzas: 35,
  faltas: 25,
  justificacionesPendientes: 4
};

export const mockAsistenciasRecientes = [
  {
    id: 101,
    estudiante: 'Mateo Sebastián García Paredes',
    gradoSeccion: '3° Sec. A',
    hora_ingreso: '07:42',
    estado: 'PRESENTE',
    tipo_registro: 'QR'
  },
  {
    id: 102,
    estudiante: 'Valeria Lucía Flores Mamani',
    gradoSeccion: '3° Sec. A',
    hora_ingreso: '08:06',
    estado: 'TARDANZA',
    tipo_registro: 'QR'
  },
  {
    id: 103,
    estudiante: 'Diego Alejandro Quispe Condori',
    gradoSeccion: '5° Prim. B',
    hora_ingreso: '07:50',
    estado: 'PRESENTE',
    tipo_registro: 'DOCENTE'
  }
];
