let context=null;
export function enableAttendanceSound(){
  try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;context??=new Audio();context.resume().catch(()=>{});}catch{context=null;}
}
export function playAttendanceSound(state){
  if(!context||context.state!=='running'||!['PRESENTE','TARDANZA'].includes(state))return;
  try{
    const now=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(state==='PRESENTE'?880:220,now);
    osc.frequency.exponentialRampToValueAtTime(state==='PRESENTE'?1320:110,now+0.18);
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(0.12,now+0.015);gain.gain.exponentialRampToValueAtTime(0.001,now+0.28);
    osc.connect(gain);gain.connect(context.destination);osc.start(now);osc.stop(now+0.3);
  }catch{/* Visual confirmation remains available if the audio device is unavailable. */}
}
