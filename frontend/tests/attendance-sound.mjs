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
playAttendanceSound('PRESENTE');assert.deepEqual(frequencies,[]);
enableAttendanceSound();playAttendanceSound('PRESENTE');playAttendanceSound('TARDANZA');playAttendanceSound('INVALIDO');
assert.deepEqual(frequencies,[880,220]);assert.equal(resumed,1);
console.log('PASS: sonidos solo con audio habilitado y estados confirmados; puntual y tardanza usan tonos distintos.');
