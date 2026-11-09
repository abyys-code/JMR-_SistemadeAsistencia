import assert from 'node:assert/strict';
let frequencies=[],resumed=0;
class AudioMock {
 state='running';currentTime=1;destination={};
 resume(){resumed++;return Promise.resolve();}
 createOscillator(){return {frequency:{setValueAtTime(v){frequencies.push(v);},exponentialRampToValueAtTime(){}},connect(){},start(){},stop(){}};}
 createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
}
globalThis.window={AudioContext:AudioMock};
const {enableAttendanceSound,playAttendanceSound}=await import('../src/utils/attendanceSound.js');
await playAttendanceSound('PRESENTE');assert.deepEqual(frequencies,[]);
enableAttendanceSound();await playAttendanceSound('PRESENTE');await playAttendanceSound('TARDANZA');await playAttendanceSound('INVALIDO');
assert.deepEqual(frequencies,[880,220]);assert.equal(resumed,1);
console.log('PASS: sonidos solo con audio habilitado y estados confirmados; puntual y tardanza usan tonos distintos.');

await playAttendanceSound('ERROR');assert.equal(frequencies.at(-1),150);console.log('PASS: error terminal diferenciado');
// Audio resume is asynchronous in real browsers; wait instead of losing fast USB confirmations.
let unblock;
class SuspendedAudio extends AudioMock {state='suspended';resume(){return new Promise(resolve=>{unblock=()=>{this.state='running';resolve();};});}}
window.AudioContext=SuspendedAudio;
const delayed=await import('../src/utils/attendanceSound.js?resume-case');delayed.enableAttendanceSound();const before=frequencies.length;const pending=delayed.playAttendanceSound('PRESENTE');assert.equal(frequencies.length,before);unblock();await pending;assert.equal(frequencies.length,before+1);
console.log('PASS: confirmación espera a resume asíncrono sin perder ni duplicar tono.');
// Muting while resume is pending must prevent a delayed tone.
let enabled=true;delayed.enableAttendanceSound();const mutedBefore=frequencies.length;const mutedPending=delayed.playAttendanceSound('ERROR',()=>enabled);enabled=false;unblock();await mutedPending;assert.equal(frequencies.length,mutedBefore);
assert.equal(delayed.attendanceAudioState().state,'running');
let notices=0;const unobserve=delayed.observeAttendanceAudio(()=>notices++);delayed.enableAttendanceSound();unblock();await Promise.resolve();await Promise.resolve();assert.ok(notices>0);unobserve();
class RejectedAudio extends AudioMock {state='suspended';resume(){return Promise.reject(new Error('Audio bloqueado ficticio'));}}
window.AudioContext=RejectedAudio;const blocked=await import('../src/utils/attendanceSound.js?blocked-case');await blocked.enableAttendanceSound();assert.equal(blocked.attendanceAudioState().state,'suspended');assert.match(blocked.attendanceAudioState().error,/bloqueado/);const count=frequencies.length;await blocked.playAttendanceSound('PRESENTE');assert.equal(frequencies.length,count);
console.log('PASS: silencio durante resume, observación del estado y rechazo de audio sin falso éxito.');
