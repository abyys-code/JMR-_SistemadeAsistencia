import workerUrl from './attendanceWorker.js?worker&url';
import {authService} from './authService.js';
import {read,write,records,prefix,enqueue,synchronize} from './attendanceOffline.js';
export {read,write,prefix};
let registration,running=false;
export const apiUrl=()=>new URL((import.meta.env.VITE_API_URL||'/api').replace(/\/?$/,'/'),location.href).href;
export async function jobs(user){return (await records()).filter(r=>r.key.startsWith(prefix(user)+'job:'));}
export async function queue(user,body){await enqueue(user,body,apiUrl());try{await registration?.sync?.register('sigae-attendance');}catch{/* Foreground recovery remains available. */}}
export async function cached(user,key,fetcher){try{const value=await fetcher();try{
  const minimal=key.startsWith('list:')?{...value,items:value.items.map(row=>Object.fromEntries(['matricula_id','nombres','apellidos','numero_documento','estudiante_estado','matricula_estado','estado','justificacion_id','revision'].map(k=>[k,row[k]])))}:value;
  await write(prefix(user)+key,minimal);
}catch{/* Online reads must remain usable if storage is unavailable. */}return value;}catch(error){if(!error.retryable)throw error;const value=await read(prefix(user)+key);if(value)return value;throw error;}}
export async function run(){const user=authService.getCurrentUser();if(running||user?.rol!=='DOCENTE')return;running=true;try{await synchronize(user.id);}catch{/* Storage errors are reported by the attendance indicator. */}finally{running=false;window.dispatchEvent(new Event('sigae:attendance-sync'));}}
export function installAttendanceSync(){
  if('serviceWorker' in navigator&&window.isSecureContext&&new URL(apiUrl()).origin===location.origin){const url=new URL(workerUrl,location.href);navigator.serviceWorker.register(url,{type:'module',scope:new URL('.',url).pathname}).then(r=>{registration=r;return r.sync?.register('sigae-attendance');}).catch(()=>{});}
  window.addEventListener('online',run);window.addEventListener('sigae:authenticated',run);document.addEventListener('visibilitychange',()=>{if(!document.hidden)run();});setInterval(()=>{if(!document.hidden)run();},30000);run();
}
