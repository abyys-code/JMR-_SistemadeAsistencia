import { QrQueue } from '../../utils/qrQueue.js';
import { enableAttendanceSound,playAttendanceSound } from '../../utils/attendanceSound.js';
import { formatearFecha } from '../../utils/formatDate.js';
import { institutionLogo } from '../../utils/institution.js';
import { qrService } from '../../services/qrService.js';
import { authService } from '../../services/authService.js';
import { escapeHtml as esc } from '../../utils/escapeHtml.js';

export async function renderControlQrPage(){
  await authService.station();
  const user=authService.getCurrentUser(),page=document.createElement('main');page.className='min-h-dvh bg-[#f5f6fa] p-3 sm:p-6';
  let disposed=false,running=false,controls=null,starting=false,processing=false,status=null,statusVersion=0,cameraVersion=0,recentToken='',recentAt=0,sessionDisabled=false,searchVersion=0,offline=false;let queue=null,storageError='';try{queue=new QrQueue(user.id);}catch(error){storageError=error.message;}
  let releaseStation=null;
  if(navigator.locks)await new Promise(resolve=>{
    navigator.locks.request(`sigae:qr-station:${user.id}`,{ifAvailable:true},async lock=>{
      if(!lock){storageError='El escáner ya está abierto en otra pestaña de este navegador. Continúa en esa pestaña para conservar su cola.';resolve();return;}
      await new Promise(release=>{releaseStation=release;resolve();});
    }).catch(error=>{storageError=error.message;resolve();});
  });
  page.innerHTML=`<header class="flex flex-wrap justify-between gap-3 items-center max-w-7xl mx-auto pb-5"><div class="flex items-center gap-3">${institutionLogo('institution-logo sidebar-logo')}<div><b class="text-lg">Control de ingreso</b><p class="text-xs text-slate-500 mt-1">I. E. Juan María Rejas · 42036</p></div></div><div class="flex gap-3 items-center"><a class="student-secondary" href="#/dashboard">Volver al panel</a><button id="qr-logout" class="student-secondary">Cerrar sesión</button></div></header>
  <div class="max-w-7xl mx-auto grid lg:grid-cols-[1.15fr_1fr] gap-5">
    <section class="rounded-2xl bg-white border border-slate-200 p-5 sm:p-8 flex flex-col items-center"><h1 class="text-xl font-semibold">Escanea el código QR</h1><p class="text-sm text-slate-500 mt-2">Acerca el código a la cámara o utiliza el lector USB.</p><div class="relative w-full max-w-80 aspect-square mt-6 bg-[#142b4a] rounded-2xl overflow-hidden"><video id="qr-video" playsinline muted class="w-full h-full object-cover" aria-label="Cámara de lectura QR"></video><div class="absolute inset-6 rounded-xl border-2 border-white/50 pointer-events-none"></div><div id="qr-camera-hint" class="absolute inset-8 flex items-center justify-center text-center text-sm text-white/70 pointer-events-none">Inicia la cámara para leer un código</div></div><p id="qr-control-state" class="text-xs text-slate-500 mt-3">Cámara detenida</p><div class="flex gap-3 mt-4"><button id="qr-start" class="student-primary">Iniciar cámara</button><button id="qr-stop" class="student-secondary" disabled>Detener cámara</button></div><p id="qr-camera-error" role="alert" class="text-sm text-rose-700 mt-3 text-center max-w-md"></p><form id="qr-reader" class="w-full max-w-md mt-6 border-t border-slate-100 pt-5"><label for="qr-token" class="block text-sm font-medium mb-2">Lector USB o código QR</label><div class="flex gap-2"><input id="qr-token" name="token" type="text" maxlength="256" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="Escanea aquí" class="form-input min-w-0 flex-1"><button class="student-primary" aria-label="Registrar lectura QR">Registrar</button></div></form><div id="qr-manual" class="w-full max-w-md mt-6 border-t border-slate-100 pt-5"><form id="qr-search"><label for="qr-query" class="block text-sm font-medium mb-2">Buscar por DNI, nombre o apellidos</label><div class="flex gap-2"><input id="qr-query" class="form-input min-w-0 flex-1" autocomplete="off" minlength="2" maxlength="100" required><button class="student-primary">Buscar</button></div></form><div id="qr-search-results" class="space-y-2 mt-4" role="status" aria-live="polite"></div></div></section>
    <aside class="flex flex-col gap-5"><div class="rounded-2xl bg-[#142b4a] text-white p-6"><p class="text-xs text-slate-300">Hora de la institución · Lima</p><p id="qr-server-time" class="text-4xl font-semibold tabular-nums mt-2" role="timer" aria-live="off"></p><p id="qr-date" class="text-sm text-slate-300 mt-2"></p></div><p id="qr-day" role="status" class="text-sm rounded-xl bg-blue-50 text-blue-900 px-4 py-3">Consultando jornada…</p><div id="qr-stats" class="grid grid-cols-3 gap-3"></div><section id="qr-result" role="status" aria-live="polite" aria-atomic="true" class="bg-white rounded-2xl border border-slate-200 p-6 min-h-60 flex flex-col items-center justify-center text-center"><p class="text-sm text-slate-500">Listo para leer un código</p></section><section class="rounded-xl border border-slate-200 bg-white p-4"><p id="qr-queue" role="status" class="text-sm text-slate-600"></p><div id="qr-incidents" class="space-y-3 mt-3"></div></section></aside></div>`;
  let clockEpoch=Date.now(),clockStarted=performance.now(),clockWall=Date.now(),clockReady=false;
  const serverNow=()=>clockEpoch+Math.max(performance.now()-clockStarted,Date.now()-clockWall);
  const clockFormat=new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
  const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'});
  function tick(){const now=new Date(serverNow());page.querySelector('#qr-server-time').textContent=clockFormat.format(now);const parts=Object.fromEntries(dayFormat.formatToParts(now).map(p=>[p.type,p.value]));page.querySelector('#qr-date').textContent=formatearFecha(`${parts.year}-${parts.month}-${parts.day}`);}
  tick();const clockTimer=setInterval(tick,1000);
  const video=page.querySelector('video'),input=page.querySelector('#qr-token'),result=page.querySelector('#qr-result');
  function stop(){cameraVersion++;running=false;controls?.stop();controls=null;const stream=video.srcObject;if(stream?.getTracks)stream.getTracks().forEach(t=>t.stop());video.srcObject=null;page.querySelector('#qr-camera-hint').classList.remove('hidden');page.querySelector('#qr-stop').disabled=true;page.querySelector('#qr-start').disabled=sessionDisabled||starting||!canCapture();page.querySelector('#qr-control-state').textContent='Cámara detenida';}
  function disableSession(){sessionDisabled=true;statusVersion++;stop();input.disabled=true;page.querySelector('#qr-reader button').disabled=true;}
  function canCapture(){
    if(!queue||storageError||!clockReady||!status?.horario||sessionDisabled)return false;
    const now=new Date(serverNow()),parts=Object.fromEntries(dayFormat.formatToParts(now).map(p=>[p.type,p.value]));
    const today=`${parts.year}-${parts.month}-${parts.day}`,hour=clockFormat.format(now);
    return today===status.fecha&&hour>=status.horario.hora_entrada&&hour<status.horario.hora_cierre_asistencia&&(offline||status.habilitado);
  }
  function queueStatus(){
    if(storageError){page.querySelector('#qr-queue').textContent=storageError;return;}
    const entries=queue.entries,errors=entries.filter(e=>e.error);
    page.querySelector('#qr-queue').textContent=`${entries.length-errors.length} lecturas pendientes · ${errors.length} incidencias${offline?' · Sin conexión: se conserva la captura':''}`;
    page.querySelector('#qr-incidents').innerHTML=errors.map(e=>`<article class="rounded-lg bg-amber-50 p-3 text-sm"><p>Captura: ${esc(new Date(e.captured).toLocaleString('es-PE',{timeZone:'America/Lima'}))}</p><p class="mt-1 break-words">${esc(e.error)}</p><button class="student-secondary min-h-11 mt-2" data-dismiss="${esc(e.id)}">Retirar incidencia revisada</button></article>`).join('');
  }
  async function refresh(){
    if(sessionDisabled||disposed)return;const version=++statusVersion;
    try{
      const data=await qrService.status();if(disposed||version!==statusVersion)return;
      status=data;offline=false;const serverTime=data.servidor_epoch_ms??Date.parse(`${data.fecha}T${data.hora_servidor}-05:00`);
      if(Number.isFinite(serverTime)){clockEpoch=serverTime;clockStarted=performance.now();clockWall=Date.now();clockReady=true;tick();}
      page.querySelector('#qr-day').textContent=data.aviso||'Lectura habilitada';
      page.querySelector('#qr-stats').innerHTML=[['Ingresos QR',data.resumen.ingresos],['Presentes',data.resumen.presentes],['Tardanzas',data.resumen.tardanzas]].map(([label,value])=>`<div class="rounded-xl bg-white border border-slate-200 p-3"><p class="text-[11px] text-slate-500">${label}</p><p class="text-xl font-bold mt-2">${Number(value)}</p></div>`).join('');
      input.disabled=!canCapture();page.querySelector('#qr-reader button').disabled=input.disabled;page.querySelector('#qr-start').disabled=starting||running||!canCapture();
      if(!canCapture())stop();
      queueStatus();process();
    }catch(error){if(!disposed&&version===statusVersion){
      if(error.status===401||error.status===403){disableSession();return;}
      offline=true;page.querySelector('#qr-day').textContent='Conexión interrumpida. Las lecturas capturadas se sincronizarán al recuperarse la red; ventana máxima de cinco minutos.';
      input.disabled=!canCapture();page.querySelector('#qr-reader button').disabled=input.disabled;page.querySelector('#qr-start').disabled=running||starting||!canCapture();queueStatus();
    }}
  }
  async function process(){
    if(processing||disposed||sessionDisabled||storageError||!queue||!navigator.onLine)return;
    const entry=queue.next();if(!entry)return;processing=true;
    try{
      const data=await(entry.source==='manual'?qrService.manual(entry.value):qrService.scan(entry.value,{operacion_id:entry.id,capturado_en:entry.captured}));
      // Remove durably before playing a sound; replayed confirmations are shown once on this device.
      queue.remove(entry.id);if(disposed)return;offline=false;
      if(!data.duplicado)playAttendanceSound(data.estado);
      const color=data.duplicado?'text-amber-700':data.estado==='TARDANZA'?'text-amber-800':'text-emerald-700';
      result.innerHTML=`<span class="text-3xl ${color}" aria-hidden="true">${data.duplicado?'↻':'✓'}</span><p class="text-xs tracking-widest text-slate-500 mt-3">${data.duplicado?'YA REGISTRADO':'INGRESO CONFIRMADO'}</p><h2 class="font-semibold text-xl mt-3 break-words">${esc(data.estudiante.nombre)}</h2><p class="text-sm text-slate-500 mt-2">${esc(data.estudiante.grado)} · Sección ${esc(data.estudiante.seccion)}</p><div class="grid grid-cols-2 gap-5 border-t border-slate-200 w-full mt-5 pt-4 text-sm"><p>Hora de ingreso<b class="block mt-1">${esc(data.hora_ingreso?.slice(11)||'Sin hora de ingreso')}</b></p><p>Estado<b class="block mt-1 ${color}">${esc(data.estado)}</b></p></div>`;
    }catch(error){
      if(!disposed){
        result.textContent=error.message;
        try{
          if(error.status===401||error.status===403){disableSession();}
          else if(error.status===419){await authService.restore();queue.update(entry.id,{next:Date.now()+1000});}
          else if(error.retryable){offline=true;queue.update(entry.id,{attempts:entry.attempts+1,next:Date.now()+Math.min(30000,1000*2**Math.min(entry.attempts,5))});}
          else queue.update(entry.id,{error:error.message});
        }catch(storageFailure){storageError=storageFailure.message;stop();}
      }
    }finally{processing=false;if(!disposed){queueStatus();focusReader();}}
  }
  function submit(token,source){
    if(disposed||sessionDisabled||!canCapture())return;
    const captured=new Date(Math.floor(serverNow())).toISOString(),value=token.trim();if(!value)return;
    if(source==='camera'&&!running)return;
    if(source!=='manual'&&!/^SIGACE1\.[a-f0-9]{64}$/.test(value)){result.textContent='Código QR inválido. Utiliza un código emitido por el sistema.';return;}
    if(value===recentToken&&Date.now()-recentAt<2000)return;recentToken=value;recentAt=Date.now();
    try{queue.add(value,source==='manual'?'manual':'qr',captured);queueStatus();process();}
    catch(error){if(error.code!=='QUEUE_FULL')storageError=error.message;stop();result.textContent='No se guardó la lectura: '+error.message;queueStatus();}
  }
  async function start(){enableAttendanceSound();if(starting||running||disposed||sessionDisabled||!canCapture())return;const currentCamera=++cameraVersion;starting=true;page.querySelector('#qr-start').disabled=true;page.querySelector('#qr-camera-error').textContent='';try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('La cámara requiere HTTPS o localhost y un navegador compatible. Puedes utilizar el lector físico.');const {BrowserQRCodeReader}=await import('@zxing/browser');if(disposed||currentCamera!==cameraVersion||!canCapture())return;const reader=new BrowserQRCodeReader(undefined,{delayBetweenScanAttempts:150,delayBetweenScanSuccess:750});const control=await reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}},audio:false},video,(decoded)=>{if(decoded)submit(decoded.getText(),'camera');});if(disposed||currentCamera!==cameraVersion||!canCapture()){control.stop();video.srcObject?.getTracks().forEach(t=>t.stop());return;}controls=control;running=true;page.querySelector('#qr-camera-hint').classList.add('hidden');page.querySelector('#qr-stop').disabled=false;page.querySelector('#qr-control-state').textContent='Cámara activa';focusReader();}catch(e){if(!disposed){stop();page.querySelector('#qr-camera-error').textContent=e.name==='NotAllowedError'?'No se autorizó la cámara. Revisa los permisos del navegador o utiliza el lector USB.':e.name==='NotFoundError'?'No se encontró una cámara. Puedes utilizar un lector físico en modo teclado.':e.message||'No se pudo iniciar la cámara.';}}finally{starting=false;if(!disposed)page.querySelector('#qr-start').disabled=running||!canCapture();}}
  function focusReader(){if(page.isConnected&&!disposed&&!sessionDisabled&&!input.disabled&&!document.hidden&&!page.querySelector('#qr-manual').contains(document.activeElement))input.focus({preventScroll:true});}
  const searchResults=page.querySelector('#qr-search-results');
  page.querySelector('#qr-search').onsubmit=async e=>{e.preventDefault();const version=++searchVersion;searchResults.textContent='Buscando…';try{const data=await qrService.search(page.querySelector('#qr-query').value.trim());if(disposed||version!==searchVersion)return;searchResults.innerHTML=data.items.length?data.items.map(s=>`<article class="border border-slate-200 rounded-lg p-3"><b class="text-sm">${esc(s.apellidos+', '+s.nombres)}</b><p class="text-xs text-slate-500 mt-1">${esc(s.numero_documento)} · ${esc(s.codigo_estudiante)} · ${esc(s.nivel)} / ${esc(s.grado)} / ${esc(s.seccion)}</p><button type="button" class="student-secondary mt-2" data-student="${s.id}">Registrar ingreso de ${esc(s.nombres)}</button></article>`).join('')+(data.hay_mas?'<p class="text-sm">Hay más coincidencias. Precisa la búsqueda.</p>':''):'No se encontraron estudiantes matriculados que coincidan.';}catch(error){if(!disposed&&version===searchVersion)searchResults.textContent=error.message;}};
  searchResults.onclick=e=>{const button=e.target.closest('[data-student]');if(!button)return;if(!canCapture()||sessionDisabled||offline){page.querySelector('#qr-queue').textContent=status?.aviso||'El ingreso no está habilitado. Revisa la jornada.';return;}enableAttendanceSound();submit(button.dataset.student,'manual');};
  // El lector teclado termina con Enter. Recuperar su primera tecla fuera del campo
  // evita perder lecturas tras tocar controles, sin capturar la búsqueda manual.
  const readerKey=e=>{if(disposed||sessionDisabled||input.disabled||!page.isConnected||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;if(e.target===input)return;if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;if(e.key.length===1&&!e.repeat){e.preventDefault();input.focus({preventScroll:true});input.value+=e.key;}};
  document.addEventListener('keydown',readerKey);window.addEventListener('focus',focusReader);page.mount=focusReader;
  page.querySelector('#qr-start').onclick=start;page.querySelector('#qr-stop').onclick=stop;
  page.querySelector('#qr-reader').onsubmit=e=>{e.preventDefault();enableAttendanceSound();const token=input.value;input.value='';submit(token,'reader');};
  page.querySelector('#qr-logout').onclick=async()=>{stop();try{await authService.logout();}catch(e){page.querySelector('#qr-camera-error').textContent=e.message;}};
  const hide=()=>{if(document.hidden)stop();else{refresh();focusReader();}};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',stop);window.addEventListener('sigae:unauthorized',disableSession);
  page.querySelector('#qr-incidents').onclick=event=>{const b=event.target.closest('[data-dismiss]');if(!b)return;if(window.confirm('¿Retirar esta incidencia de la cola? Comprueba primero que fue revisada.')){try{queue.remove(b.dataset.dismiss);queueStatus();}catch(error){result.textContent=error.message;}}};
  const reconnect=()=>{try{if(queue)queue.commit(queue.entries.map(e=>({...e,next:0})));}catch(error){storageError=error.message;}refresh();process();};window.addEventListener('online',reconnect);
  const timer=setInterval(refresh,30000),queueTimer=setInterval(()=>{if(!canCapture()&&running)stop();process();},1000);
  page.dispose=()=>{if(disposed)return;disposed=true;statusVersion++;stop();releaseStation?.();clearInterval(timer);clearInterval(clockTimer);clearInterval(queueTimer);window.removeEventListener('online',reconnect);document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',stop);window.removeEventListener('sigae:unauthorized',disableSession);document.removeEventListener('keydown',readerKey);window.removeEventListener('focus',focusReader);input.value='';};
  await refresh();return page;
}
export default renderControlQrPage;
