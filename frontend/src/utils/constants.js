/**
 * Constantes del sistema SIGAE basadas en bd.sql y README.md
 */

// Roles de usuario (tabla: roles)
export const ROLES = {
  ADMINISTRADOR: 'ADMINISTRADOR',
  AUXILIAR: 'AUXILIAR',
  DOCENTE: 'DOCENTE',
};

// Estados de asistencia (tabla: asistencias -> campo: estado)
export const ESTADOS_ASISTENCIA = {
  PRESENTE: { label: 'Presente', code: 'PRESENTE', color: 'emerald' },
  TARDANZA: { label: 'Tardanza', code: 'TARDANZA', color: 'amber' },
  FALTA: { label: 'Falta', code: 'FALTA', color: 'rose' },
  JUSTIFICADO: { label: 'Justificado', code: 'JUSTIFICADO', color: 'blue' },
};

// Modalidades de la jornada escolar (tabla: calendario_escolar -> campo: modalidad)
export const MODALIDADES_JORNADA = {
  PRESENCIAL: { label: 'Presencial', code: 'PRESENCIAL', color: 'emerald' },
  VIRTUAL: { label: 'Virtual', code: 'VIRTUAL', color: 'indigo' },
  SIN_CLASES: { label: 'Sin clases', code: 'SIN_CLASES', color: 'slate' },
};

// Métodos de registro (tabla: asistencias -> campo: tipo_registro)
export const TIPOS_REGISTRO = {
  QR: 'QR',
  MANUAL: 'MANUAL',
  DOCENTE: 'DOCENTE',
  AUTOMATICO: 'AUTOMATICO', // Para cierre automático de faltas
};

// Niveles educativos (tabla: niveles)
export const NIVELES = {
  PRIMARIA: 'Primaria',
  SECUNDARIA: 'Secundaria',
};
