let context=null,resuming=Promise.resolve(),lastError='';
const listeners=new Set();
export const attendanceAudioState=()=>({state:context?.state||'idle',error:lastError});
const notify=()=>{for(const listener of listeners)listener(attendanceAudioState());};
export function observeAttendanceAudio(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
export function enableAttendanceSound(){
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio){lastError='Este navegador no dispone de audio compatible.';notify();return Promise.resolve();}
    if(!context||context.state==='closed'){context=new Audio();context.addEventListener?.('statechange',notify);}
    lastError='';
    resuming=Promise.resolve(context.resume()).then(notify).catch(error=>{lastError=error?.message||'El navegador no permitió activar el sonido.';notify();});
    notify();return resuming;
  }catch(error){lastError=error?.message||'No se pudo iniciar el audio.';notify();return Promise.resolve();}
}
export async function playAttendanceSound(state,allowed=()=>true){
  await resuming;
  if(!allowed()||!context||context.state!=='running'||!['PRESENTE','TARDANZA','ERROR'].includes(state))return;
  try{
    const now=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(state==='ERROR'?150:state==='PRESENTE'?880:220,now);
    osc.frequency.exponentialRampToValueAtTime(state==='ERROR'?75:state==='PRESENTE'?1320:110,now+0.18);
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(0.12,now+0.015);gain.gain.exponentialRampToValueAtTime(0.001,now+0.28);
    osc.connect(gain);gain.connect(context.destination);osc.start(now);osc.stop(now+0.3);
  }catch{/* Visual confirmation remains available if the audio device is unavailable. */}
}
