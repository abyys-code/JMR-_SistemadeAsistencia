/**
 * Vista de Control QR
 */

import { createCard } from '../../components/ui/Card.js';

export function renderControlQrPage() {
  const container = document.createElement('div');
  container.className = 'space-y-6';

  const content = `
    <div class="text-center py-10 space-y-3">
      <div class="w-12 h-12 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
        📷
      </div>
      <h4 class="text-base font-semibold text-slate-800">Pantalla Operativa de Escaneo QR</h4>
      <p class="text-xs text-slate-500 max-w-md mx-auto">
        Interfaz de alta velocidad para la puerta de ingreso de Secundaria. Adaptable a laptop, lector USB o cámara móvil.
      </p>
    </div>
  `;

  container.innerHTML = createCard({
    title: 'Control de Ingreso por QR',
    subtitle: 'Navegación Hash funcional (#/control-qr)',
    content
  });

  return container;
}
