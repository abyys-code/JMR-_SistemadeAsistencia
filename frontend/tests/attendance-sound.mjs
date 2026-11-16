import assert from 'node:assert/strict';
const clips=[],played=[];let reject=false,release=null;
class AudioMock {
  currentTime=0;muted=false;paused=true;listeners={};
  constructor(src){this.src=src;clips.push(this);}
  addEventListener(event,fn){this.listeners[event]=fn;}
  play(){this.paused=false;if(!this.muted)played.push(this.src);if(reject)return Promise.reject(new Error('Reproducción bloqueada'));if(release!==null)return new Promise(resolve=>release.push(resolve));return Promise.resolve();}
  pause(){this.paused=true;}
}
globalThis.window={Audio:AudioMock};
const audio=await import('../src/utils/attendanceSound.js');
await audio.playAttendanceSound('PRESENTE');assert.equal(played.length,0);
await audio.enableAttendanceSound();assert.equal(played.length,0,'Activación silenciosa');assert.equal(clips.length,3);
for(const [state,file] of [['PRESENTE','presente'],['TARDANZA','tardanza'],['ERROR','error']]){await audio.playAttendanceSound(state);assert.ok(played.at(-1).endsWith('/'+file+'_registro.mp3'));assert.equal(clips.filter(c=>!c.paused).length,1);}
const count=played.length;await audio.playAttendanceSound('PENDIENTE');await audio.playAttendanceSound('PRESENTE',()=>false);assert.equal(played.length,count);
const active=clips.find(c=>!c.paused);active.currentTime=3;active.listeners.timeupdate();assert.ok(clips.every(c=>c.paused));
audio.stopAttendanceSound();reject=true;await audio.playAttendanceSound('ERROR');assert.equal(audio.attendanceAudioState().state,'blocked');assert.match(audio.attendanceAudioState().error,/bloqueada/);
reject=false;release=[];const enabling=audio.enableAttendanceSound();let enabled=true;const pending=audio.playAttendanceSound('PRESENTE',()=>enabled);enabled=false;const before=played.length;release.forEach(fn=>fn());release=null;await enabling;await pending;assert.equal(played.length,before);
let notices=0;const stopObserving=audio.observeAttendanceAudio(()=>notices++);reject=true;await audio.playAttendanceSound('ERROR');assert.ok(notices>0);stopObserving();
audio.stopAttendanceSound();
console.log('PASS: MP3 exactos por estado, activación silenciosa, sin éxito pendiente, sin superposición, límite 3 s, bloqueo visible y silencio durante activación.');
