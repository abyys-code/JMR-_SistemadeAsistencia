/**
 * Validaciones comunes de datos
 */

export function esDniValido(dni) {
  return /^[0-9]{8}$/.test(dni?.trim());
}

export function esTextoNoVacio(texto) {
  return typeof texto === 'string' && texto.trim().length > 0;
}

export function esHoraValida(hora) {
  return /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(hora?.trim());
}
