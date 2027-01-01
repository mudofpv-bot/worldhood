import './mobile-controls.css';
import {createTouchInput,thumbSteering} from './mobile-input.js';

const arrow=(direction)=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${direction==='up'?'M12 19V5m-6 6 6-6 6 6':direction==='down'?'M12 5v14m-6-6 6 6 6-6':direction==='left'?'M19 12H5m6-6-6 6 6 6':'M5 12h14m-6-6 6 6-6 6'}"/></svg>`;
const pedalIcon=(kind)=>kind==='brake'?'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 8h28l4 31H6L10 8Z" fill="#fff" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/><g fill="#111" stroke="none"><circle cx="16" cy="17" r="2.5"/><circle cx="24" cy="17" r="2.5"/><circle cx="32" cy="17" r="2.5"/><circle cx="15" cy="25" r="2.5"/><circle cx="24" cy="25" r="2.5"/><circle cx="33" cy="25" r="2.5"/><circle cx="14" cy="33" r="2.5"/><circle cx="24" cy="33" r="2.5"/><circle cx="34" cy="33" r="2.5"/></g></svg>':'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M19 5h17l8 38H10L19 5Z" fill="#fff" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/><g fill="#111" stroke="none"><circle cx="24" cy="14" r="2.5"/><circle cx="33" cy="14" r="2.5"/><circle cx="22" cy="23" r="2.5"/><circle cx="32" cy="23" r="2.5"/><circle cx="20" cy="32" r="2.5"/><circle cx="30" cy="32" r="2.5"/></g></svg>';
const menuIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>';

export function createMobileControls({keys,canPlay=()=>true,onMenuChange=()=>{},actions={},notify=()=>{},doc=document,win=window}){
 const controls=doc.getElementById('touch-controls'),aux=doc.getElementById('touch-aux');
 const input=createTouchInput(keys),captures=new Map(),listeners=new win.AbortController();
 let state={started:false,paused:false,mapOpen:false,busted:false,mode:'car',speed:0},steering='thumb',afterClose=null,backdropPointer=null,neutral=null,motionSeen=false,motionTimer=null,disposed=false,steerX=0,steerY=0;
 const on=(target,type,handler,options={})=>target.addEventListener(type,handler,{...options,signal:listeners.signal});
 const touch=()=>doc.body.classList.contains('touch'),allowed=()=>touch()&&state.started&&!state.paused&&!state.mapOpen&&!state.busted&&!menu.open&&canPlay();
 controls.innerHTML=`<div class="mobile-steering"><div id="touch-steer" class="mobile-steer" role="slider" tabindex="0" aria-label="Joystick de dirección. Desliza para girar." aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" aria-orientation="horizontal"><span class="mobile-steer-ring"></span><span class="mobile-steer-thumb"><i></i><i></i><i></i></span></div><div class="mobile-steer-buttons" hidden><button type="button" data-key="ArrowLeft" aria-label="Girar a la izquierda">${arrow('left')}</button><button type="button" data-key="ArrowRight" aria-label="Girar a la derecha">${arrow('right')}</button></div><span class="mobile-tilt-hint" hidden>Inclina para girar</span></div><div class="mobile-pedals"><button id="touch-brake" class="mobile-pedal" type="button" data-key="ArrowDown" aria-label="Freno y marcha atrás">${pedalIcon('brake')}<span>Freno<small>Marcha atrás</small></span></button><button id="touch-go" class="mobile-pedal mobile-go" type="button" data-key="ArrowUp" aria-label="Acelerar">${pedalIcon('go')}<span>Acelerar<small>Avanzar</small></span></button></div>`;
 aux.innerHTML=`<button id="touch-menu" type="button" aria-label="Abrir menú del juego" aria-haspopup="dialog" aria-controls="mobile-menu" aria-expanded="false">${menuIcon}<span>Menú</span></button>`;
 const pad=doc.getElementById('touch-steer'),menuButton=doc.getElementById('touch-menu'),pedals=[...controls.querySelectorAll('[data-key]')],steerButtons=controls.querySelector('.mobile-steer-buttons'),tiltHint=controls.querySelector('.mobile-tilt-hint');
 const menu=doc.createElement('dialog');menu.id='mobile-menu';menu.setAttribute('aria-labelledby','mobile-menu-title');
 menu.innerHTML=`<div class="mobile-menu-head"><h2 id="mobile-menu-title">Menú</h2><button class="mobile-menu-close" type="button" aria-label="Reanudar partida">×</button></div><p id="mobile-menu-status" class="mobile-menu-status"></p><div class="mobile-menu-actions"><button type="button" data-action="map"><span>Mapa de la ciudad</span><small>Busca un lugar</small></button><button type="button" data-action="camera"><span>Cámara</span><small id="mobile-camera-value">Conducción</small></button><button type="button" data-action="weather"><span>Hora y tiempo</span><small id="mobile-weather-value">Mediodía</small></button><button type="button" data-action="sound"><span>Sonido</span><small id="mobile-sound-value">Desactivado</small></button><button type="button" data-action="era" hidden><span>Viajar en el tiempo</span><small id="mobile-era-value">1760</small></button></div><fieldset class="mobile-steering-options"><legend>Dirección</legend><div><button type="button" data-steering="thumb" aria-pressed="true">Joystick</button><button type="button" data-steering="buttons" aria-pressed="false">Botones</button><button type="button" data-steering="tilt" aria-pressed="false">Inclinación</button></div></fieldset><p id="mobile-steering-note" role="status">Desliza a izquierda o derecha suavemente para girar. Suelta para enderezar.</p><div class="mobile-menu-secondary"><button type="button" data-action="help">Cómo jugar</button><button type="button" data-action="reset">Reiniciar posición</button><button type="button" data-action="sources">Sobre esta ciudad</button></div><button class="mobile-menu-resume" type="button">Volver a la ciudad <span aria-hidden="true">→</span></button>`;
 doc.getElementById('app').append(menu);
 doc.body.classList.add('mobile-controls-ready');
 const note=doc.getElementById('mobile-steering-note');
 function paintSteering(value=keys.tilt||0){
  const half=Math.max(1,(Math.min(pad.clientWidth,pad.clientHeight)-52)/2);
  pad.style.setProperty('--steer-offset-x',`${steerX*half}px`);
  pad.style.setProperty('--steer-offset-y',`${steerY*half}px`);
  pad.setAttribute('aria-valuenow',String(Math.round(-value*100)));
  pad.setAttribute('aria-valuetext',value===0?'Recto':`${Math.round(Math.abs(value)*100)}% ${value>0?'izquierda':'derecha'}`);
 }
 function refreshPressed(){for(const b of pedals)b.classList.toggle('pressed',input.held(b.dataset.key));pad.classList.toggle('pressed',input.steering!==null&&steering==='thumb');paintSteering();}
 function release(){
  const changed=input.size>0||keys.tilt||captures.size;
  input.clear();keys.tilt=0;neutral=null;steerX=0;steerY=0;
  const held=[...captures];captures.clear();for(const [id,element] of held){try{if(element.hasPointerCapture(id))element.releasePointerCapture(id);}catch{/* A cancelled OS gesture may have already released it. */}}
  if(changed)refreshPressed();
 }
 function capture(e,element){captures.set(e.pointerId,element);try{element.setPointerCapture(e.pointerId);}catch{/* Synthetic events and interrupted native contacts can have no capture. */}}
 function end(e){input.release(e.pointerId);captures.delete(e.pointerId);refreshPressed();}
 for(const b of pedals){
  on(b,'pointerdown',e=>{if(!allowed()||e.button>0)return;e.preventDefault();if(input.press(e.pointerId,b.dataset.key)){capture(e,b);refreshPressed();}});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(b,type,end);
  on(b,'keydown',e=>{if(!['Space','Enter'].includes(e.code)||!allowed())return;e.preventDefault();e.stopPropagation();input.press(`key:${b.dataset.key}`,b.dataset.key);refreshPressed();});
  on(b,'keyup',e=>{if(!['Space','Enter'].includes(e.code))return;e.preventDefault();input.release(`key:${b.dataset.key}`);refreshPressed();});
  on(b,'blur',()=>{input.release(`key:${b.dataset.key}`);refreshPressed();});
  on(b,'contextmenu',e=>e.preventDefault());
 }
 function steerAt(e){
  const box=pad.getBoundingClientRect(),half=Math.max(1,(Math.min(box.width,box.height)-52)/2);
  let x=(e.clientX-(box.left+box.width/2))/half,y=(e.clientY-(box.top+box.height/2))/half;
  const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}
  steerX=x;steerY=y;
  if(input.steer(e.pointerId,thumbSteering(e.clientX,box.left,box.width)))refreshPressed();
 }
 on(pad,'pointerdown',e=>{if(!allowed()||e.button>0||steering!=='thumb')return;e.preventDefault();if(input.steering!==null)return;steerAt(e);capture(e,pad);});
 on(pad,'pointermove',e=>{if(input.steering!==e.pointerId)return;if(!allowed()){release();return;}e.preventDefault();steerAt(e);});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])on(pad,type,end);
 on(pad,'keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.code)||!allowed())return;e.preventDefault();e.stopPropagation();input.steer('keyboard',e.code==='ArrowLeft'?.65:-.65);refreshPressed();});
 on(pad,'keyup',e=>{if(['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();e.stopPropagation();input.release('keyboard');refreshPressed();}});
 on(pad,'blur',()=>{input.release('keyboard');refreshPressed();});on(pad,'contextmenu',e=>e.preventDefault());
 on(win,'pointerup',end);on(win,'pointercancel',end);
 for(const event of ['blur','pagehide','orientationchange','resize'])on(win,event,release);
 on(doc,'visibilitychange',()=>{if(doc.hidden)release();});

 function refreshMenu(){
  const battery=doc.getElementById('battery-value')?.textContent||'100%';
  doc.getElementById('mobile-menu-status').textContent=state.mode==='car'?(doc.body.classList.contains('no-battery')?'Conduciendo':`Coche · Batería ${battery}`):state.mode==='walk'?'A pie':state.mode==='bike'?'En bicicleta':'En patinete';
  doc.getElementById('mobile-camera-value').textContent=doc.getElementById('view-label')?.textContent||'Conducción';
  doc.getElementById('mobile-weather-value').textContent=doc.getElementById('look-label')?.textContent||'Mediodía';
  doc.getElementById('mobile-sound-value').textContent=doc.getElementById('sound-btn')?.getAttribute('aria-label')==='Silenciar sonido'?'Activado':'Desactivado';
 }
 function openMenu(){
  if(!touch()||!state.started||state.busted||state.paused||state.mapOpen||disposed)return;
  release();backdropPointer=null;refreshMenu();menu.showModal();menuButton.setAttribute('aria-expanded','true');onMenuChange(true);
 }
 function closeMenu(next=null){afterClose=next;release();if(menu.open)menu.close();else{afterClose=null;next?.();}}
 on(menuButton,'click',openMenu);
 on(menu.querySelector('.mobile-menu-close'),'click',()=>closeMenu());on(menu.querySelector('.mobile-menu-resume'),'click',()=>closeMenu());
 on(menu,'close',()=>{
  menuButton.setAttribute('aria-expanded','false');onMenuChange(false);
  const next=afterClose;afterClose=null;next?.();if(!next)doc.getElementById('world')?.focus();
 });
 const outsideMenu=e=>{const r=menu.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
 // A finger already holding Go may be lifted after the modal opens. Its
 // retargeted click did not begin on this backdrop and must not dismiss it.
 on(menu,'pointerdown',e=>{backdropPointer=e.target===menu&&outsideMenu(e)?e.pointerId:null;});
 on(menu,'click',e=>{if(e.target===menu&&backdropPointer===e.pointerId&&outsideMenu(e))closeMenu();backdropPointer=null;});
 for(const button of menu.querySelectorAll('[data-action]'))on(button,'click',()=>{
  const name=button.dataset.action,action=actions[name];if(!action)return;
  if(['camera','weather','sound'].includes(name)){action();refreshMenu();}
  else closeMenu(action);
 });
 function applySteering(mode){
  release();steering=mode;controls.dataset.steering=mode;pad.hidden=mode!=='thumb';steerButtons.hidden=mode!=='buttons';tiltHint.hidden=mode!=='tilt';
  for(const b of menu.querySelectorAll('[data-steering]'))b.setAttribute('aria-pressed',String(b.dataset.steering===mode));
  note.textContent=mode==='thumb'?'Desliza a izquierda o derecha suavemente para girar. Suelta para enderezar.':mode==='buttons'?'Mantén pulsado izquierda o derecha para girar. Suelta para enderezar.':'Sujeta el móvil cómodamente al reanudar. Inclínalo suavemente para girar.';
 }
 async function chooseSteering(mode){
  if(mode==='tilt'){
   const motion=win.DeviceMotionEvent;
   if(!motion){note.textContent='Este navegador no permite controlar la dirección inclinando el móvil. Puedes usar el joystick o los botones.';return;}
   try{if(motion.requestPermission&&await motion.requestPermission()!=='granted'){note.textContent='No se ha permitido el acceso al movimiento. Puedes usar el joystick o los botones.';return;}}
   catch{note.textContent='El control por inclinación no está disponible. Prueba el joystick o los botones.';return;}
   if(disposed)return;
   motionSeen=false;win.clearTimeout(motionTimer);motionTimer=win.setTimeout(()=>{if(steering==='tilt'&&!motionSeen){applySteering('thumb');note.textContent='No se reciben datos de movimiento. Se ha activado el joystick.';notify('No se reciben datos de movimiento. Se ha activado el joystick.');}},3500);
  }
  applySteering(mode);
 }
 for(const b of menu.querySelectorAll('[data-steering]'))on(b,'click',()=>chooseSteering(b.dataset.steering));
 const ios=/iP(hone|ad|od)/.test(win.navigator.userAgent)||win.navigator.platform==='MacIntel'&&win.navigator.maxTouchPoints>1;
 on(win,'devicemotion',e=>{
  const g=e.accelerationIncludingGravity;if(steering!=='tilt'||!g||g.x==null)return;motionSeen=true;if(!allowed())return;
  const a=(win.screen.orientation?.angle??win.orientation??0)*Math.PI/180,across=(ios?-1:1)*(g.x*Math.cos(a)-g.y*Math.sin(a));
  const roll=Math.asin(Math.max(-1,Math.min(1,across/9.81)))*180/Math.PI;neutral??=roll;
  const value=roll-neutral,dead=3;input.steer('tilt',Math.abs(value)<dead?0:(value-Math.sign(value)*dead)/25);
 });
 applySteering('thumb');
 return {
  release,openMenu,closeMenu,
  update(next){
   const previousMode=state.mode;state={...state,...next};
   if(previousMode!==state.mode||!allowed())release();
   const visible=touch()&&state.started&&!state.paused&&!state.mapOpen&&!state.busted;
   controls.hidden=!visible;aux.hidden=!visible;
   if(menu.open)refreshMenu();
   if(previousMode!==state.mode){
    const walk=state.mode==='walk',brake=doc.getElementById('touch-brake'),go=doc.getElementById('touch-go');
    brake.setAttribute('aria-label',walk?'Caminar hacia atrás':'Freno y marcha atrás');brake.querySelector('span').firstChild.textContent=walk?'Atrás':'Freno';brake.querySelector('small').textContent=walk?'':'Marcha atrás';
    go.setAttribute('aria-label',walk?'Caminar hacia delante':state.mode==='bike'?'Pedalear':state.mode==='scooter'?'Avanzar':'Acelerar');
    controls.setAttribute('aria-label',walk?'Controles táctiles para caminar':'Controles táctiles de conducción');
   }
   if((state.busted||!state.started)&&menu.open)closeMenu();
  },
  snapshot(){return {steering,contacts:input.size,turn:keys.tilt||0,menuOpen:menu.open};},
  dispose(){disposed=true;release();win.clearTimeout(motionTimer);if(menu.open)menu.close();listeners.abort();menu.remove();doc.body.classList.remove('mobile-controls-ready');},
 };
}
