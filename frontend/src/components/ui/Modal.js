export function createModal(parent, title, wide = true) {
  const dialog = document.createElement('dialog');
  dialog.className = `sigae-dialog ${wide ? 'sigae-dialog-wide' : ''}`;
  dialog.setAttribute('aria-labelledby', 'student-dialog-title');
  dialog.innerHTML = '<div class="flex items-center justify-between border-b border-slate-200 p-5"><h2 id="student-dialog-title" class="font-semibold text-lg"></h2><button type="button" aria-label="Cerrar ventana" class="px-3 py-1 text-slate-500">✕</button></div><div class="modal-content p-5 sm:p-6"></div>';
  dialog.querySelector('h2').textContent = title;
  let busy = false;
  const close = () => { if (!busy) { dialog.close(); dialog.remove(); } };
  dialog.querySelector('button').onclick = close;
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  parent.append(dialog); dialog.showModal();
  return {dialog, body:dialog.querySelector('.modal-content'), close,
    busy(value) { busy = value; dialog.setAttribute('aria-busy', String(value)); dialog.querySelector('button').disabled = value; }};
}
export default createModal;
