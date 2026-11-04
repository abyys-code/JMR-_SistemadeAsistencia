/**
 * Componente Card contenedor UI
 */

export function createCard({ title, subtitle = '', action = '', content = '', className = '' }) {
  return `
    <div class="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden min-w-0 ${className}">
      ${(title || action) ? `
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 class="font-semibold text-slate-800 text-base">${title}</h3>
            ${subtitle ? `<p class="text-xs text-slate-500 mt-0.5">${subtitle}</p>` : ''}
          </div>
          ${action ? `<div>${action}</div>` : ''}
        </div>
      ` : ''}
      <div class="p-5">
        ${content}
      </div>
    </div>
  `;
}
