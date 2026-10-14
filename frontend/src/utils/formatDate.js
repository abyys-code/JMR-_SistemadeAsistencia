/**
 * Utilidades de formateo de fecha y hora para SIGAE
 */

export function formatearFecha(fechaStr) {
  if (!fechaStr) return '-';
  const fecha = new Date(fechaStr);
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(fecha);
}

export function formatearHora(horaStr) {
  if (!horaStr) return '-';
  if (horaStr.length === 5) return horaStr; // HH:MM
  if (horaStr.includes('T') || horaStr.includes(' ')) {
    const d = new Date(horaStr);
    return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: true });
  }
  return horaStr.substring(0, 5);
}

export function obtenerFechaActualTexto() {
  const hoy = new Date();
  return new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(hoy);
}
