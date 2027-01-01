// Original, procedural instrumental soundtrack for GTA Móstoles.
// A relaxed 92 BPM urban-electronic loop: warm pads, soft bass and a restrained plucked motif.
// No external audio files, samples or third-party music are used.
export function createMostolesMusic(ac){
 const master=ac.createGain();master.gain.value=0;master.connect(ac.destination);
 const delay=ac.createDelay(1);delay.delayTime.value=.28;
 const feedback=ac.createGain();feedback.gain.value=.18;
 const wet=ac.createGain();wet.gain.value=.16;
 const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1800;
 delay.connect(lp);lp.connect(feedback);feedback.connect(delay);lp.connect(wet);wet.connect(master);
 const bpm=92,beat=60/bpm,bar=beat*4;
 const chords=[[45,52,55,59,64],[41,48,52,55,60],[48,55,59,62,67],[43,50,53,57,62]];
 const melody=[64,67,71,69,67,64,62,64,60,64,67,71,69,67,64,62,59,62,64,67,64,62,59,57,55,59,62,64,67,64,62,59];
 const hz=n=>440*Math.pow(2,(n-69)/12);
 let next=ac.currentTime+.12,step=0,barNo=0,enabled=false,disposed=false;
 function envelope(o,g,t,d,peak){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.start(t);o.stop(t+d+.04);}
 function pad(notes,t){
  for(const n of notes){const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter();o.type='triangle';o.frequency.value=hz(n);f.type='lowpass';f.frequency.value=760;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.012,t+.28);g.gain.setValueAtTime(.012,t+bar*.72);g.gain.linearRampToValueAtTime(.0001,t+bar);o.connect(f);f.connect(g);g.connect(master);o.start(t);o.stop(t+bar+.05);o.onended=()=>{o.disconnect();f.disconnect();g.disconnect();};}
 }
 function bass(n,t){const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=hz(n-12);envelope(o,g,t,beat*1.7,.045);o.connect(g);g.connect(master);o.onended=()=>{o.disconnect();g.disconnect();};}
 function pluck(n,t){const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter();o.type='triangle';o.frequency.value=hz(n);f.type='lowpass';f.frequency.setValueAtTime(2600,t);f.frequency.exponentialRampToValueAtTime(700,t+.42);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.026,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.48);o.connect(f);f.connect(g);g.connect(master);g.connect(delay);o.start(t);o.stop(t+.52);o.onended=()=>{o.disconnect();f.disconnect();g.disconnect();};}
 function schedule(){
  const horizon=ac.currentTime+1.1;
  while(next<horizon){
   const b=barNo%chords.length,ch=chords[b];
   if(step%16===0)pad(ch,next);
   if(step%4===0)bass(ch[0],next);
   if(step%2===0){const ix=(step+Math.floor(barNo/4)*3)%melody.length;pluck(melody[ix],next+.012);}
   next+=beat/2;step++;
   if(step%8===0)barNo++;
  }
 }
 function update(on){if(disposed)return;enabled=!!on;master.gain.setTargetAtTime(enabled?.62:0,ac.currentTime,.25);if(enabled)schedule();else next=Math.max(next,ac.currentTime+.08);}
 function dispose(){if(disposed)return;disposed=true;master.gain.setTargetAtTime(0,ac.currentTime,.05);setTimeout(()=>{master.disconnect();delay.disconnect();feedback.disconnect();wet.disconnect();lp.disconnect();},250);}
 return {update,dispose};
}
