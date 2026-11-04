import { escapeHtml as esc } from './escapeHtml.js';
export function sexOptions(value=''){
  return `<option value="">Sin información</option>${value&&!['Masculino','Femenino'].includes(value)?`<option value="${esc(value)}" selected>Conservar valor anterior: ${esc(value)}</option>`:''}${['Masculino','Femenino'].map(s=>`<option value="${s}" ${s===value?'selected':''}>${s}</option>`).join('')}`;
}
