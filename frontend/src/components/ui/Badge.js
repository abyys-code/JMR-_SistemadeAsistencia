/**
 * Componente Badge para estados de asistencia y modalidades
 */

export function createBadge(text, color = 'emerald') {
  const colorMap = {
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    blue: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    slate: 'bg-slate-50 text-slate-700 ring-slate-600/20',
  };

  const badgeClass = colorMap[color] || colorMap.slate;

  return `
    <span class="inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${badgeClass}">
      ${text}
    </span>
  `;
}
