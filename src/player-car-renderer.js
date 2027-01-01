import * as THREE from 'three';
import {createVehicle,animateVehicle} from './vehicles.js';
import {createVehicleDamage} from './vehicle-damage.js';
import {groundPose} from './terrain.js';
import {WEATHER_UNIFORMS} from './weather.js';
const slope={y:0,pitch:0,roll:0};
import {unregisterEnvMaterial} from './environment.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {consolidateCar,finishMaterial,FINISHES} from './car-finishes.js';
import {copenhagenStyle} from './city-style.js';

// A stable scene root follows whichever car is in use. Abandoned cars stay put.
export function createPlayerCarRenderer(scene){
 const active=new THREE.Group(),parked=new THREE.Group();active.name='Current player car';parked.name='Player parked cars';scene.add(active,parked);
 // Terrain pitch/roll are measured in the car's frame, then turned by heading.
 active.rotation.order='YXZ';
 const starter=createVehicle(0,true),entries=new Map();let home=null,current=null;
 // Low-profile green learner-car roof board, matching the supplied Spanish "L prácticas" reference.
 // The board carries a bespoke BuenDia silkscreen on both sides; the blue L panel stays at the right.
 const roofSign=new THREE.Group();roofSign.name='BuenDia green AUTOESCUELA roof board with blue L PRÁCTICAS panel';roofSign.position.set(0,1.91,0);
 const boardW=1.48,boardH=.34,boardD=.46,boardR=.13;
 const boardShape=new THREE.Shape();
 boardShape.moveTo(-boardW/2+boardR,-boardH/2);boardShape.lineTo(boardW/2-boardR,-boardH/2);
 boardShape.quadraticCurveTo(boardW/2,-boardH/2,boardW/2,-boardH/2+boardR);
 boardShape.lineTo(boardW/2,boardH/2-boardR);boardShape.quadraticCurveTo(boardW/2,boardH/2,boardW/2-boardR,boardH/2);
 boardShape.lineTo(-boardW/2+boardR,boardH/2);boardShape.quadraticCurveTo(-boardW/2,boardH/2,-boardW/2,boardH/2-boardR);
 boardShape.lineTo(-boardW/2,-boardH/2+boardR);boardShape.quadraticCurveTo(-boardW/2,-boardH/2,-boardW/2+boardR,-boardH/2);
 const boardBody=new THREE.Mesh(new THREE.ExtrudeGeometry(boardShape,{depth:boardD,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.025,bevelThickness:.018}),new THREE.MeshPhysicalMaterial({color:'#174c35',roughness:.3,metalness:.12,clearcoat:.8}));
 boardBody.position.z=-boardD/2;boardBody.castShadow=true;boardBody.receiveShadow=true;roofSign.add(boardBody);
 let signMaterial;
 if(typeof document!=='undefined'&&document.createElement){
  const signCanvas=document.createElement('canvas');signCanvas.width=1600;signCanvas.height=360;
  const sg=signCanvas.getContext('2d');sg.clearRect(0,0,1200,360);
  // Fine inset keyline and elegant white/gold BuenDia silkscreen on the long green section.
  sg.strokeStyle='rgba(255,255,255,.82)';sg.lineWidth=5;sg.strokeRect(16,16,1568,328);
  sg.fillStyle='#f7f5eb';sg.textAlign='center';sg.textBaseline='middle';
  sg.font='600 74px Arial';sg.fillText('AUTOESCUELA',610,105);
  sg.font='bold 126px Arial';sg.fillStyle='#fffdf5';sg.fillText('BuenDia',610,235);
  sg.fillStyle='#e7b64e';sg.fillRect(400,307,420,7);
  // Conventional blue learner panel and red PRÁCTICAS strip on the right.
  sg.fillStyle='#154caa';sg.fillRect(1290,24,290,312);
  sg.strokeStyle='#fff';sg.lineWidth=9;sg.strokeRect(1300,34,270,292);
  sg.fillStyle='#fff';sg.font='bold 205px Arial';sg.textAlign='center';sg.fillText('L',1435,178);
  sg.fillStyle='#fff';sg.fillRect(1290,252,290,84);
  sg.fillStyle='#d72f2f';sg.font='bold 43px Arial';sg.fillText('PRÁCTICAS',1435,296);
  const signTexture=new THREE.CanvasTexture(signCanvas);signTexture.colorSpace=THREE.SRGBColorSpace;
  signMaterial=new THREE.MeshBasicMaterial({map:signTexture,transparent:true,side:THREE.DoubleSide});
 }else signMaterial=new THREE.MeshBasicMaterial({color:'#f8f8f3',side:THREE.DoubleSide});
 const signFace=new THREE.Mesh(new THREE.PlaneGeometry(1.43,.30),signMaterial);signFace.position.set(0,0,boardD/2+.004);roofSign.add(signFace);
 const reverseFace=signFace.clone();reverseFace.position.z=-boardD/2-.004;reverseFace.rotation.y=Math.PI;roofSign.add(reverseFace);
 starter.add(roofSign);
 const build=(model,owned=false)=>{
  const shared=new Set();model.traverse(m=>{if(m.isMesh)shared.add(m.geometry);});
  if(copenhagenStyle())consolidateCar(model); // Copenhagen: 7 meshes instead of 20: glass, trim and lamps in one, each wheel in one (car-finishes.js)
  const damage=createVehicleDamage(model),privateGeometry=new Set(),materials=new Set();
  model.traverse(m=>{if(m.isMesh){if(!shared.has(m.geometry))privateGeometry.add(m.geometry);if(m.material.name==='paint')materials.add(m.material);}});
  return {model,damage,dispose(){model.removeFromParent();for(const g of privateGeometry)g.dispose();if(owned)for(const m of materials){unregisterEnvMaterial(m);m.dispose();}}};
 };
 const first=build(starter);active.add(starter);active.userData=starter.userData;
 // Headlights after dark (Copenhagen; main.js turns them off for the 1760 coach): two warm lamp glows and a soft beam pool on the road ahead (no real light: a scene
 // light would recompile every material and cost every pixel). Forward is -Z in the car's frame.
 const lights=new THREE.Group();lights.name='Headlights';lights.visible=false;active.add(lights);
 {const c=typeof document!=='undefined'?document.createElement('canvas'):null;let tex=null;
  if(c){c.width=64;c.height=128;const g=c.getContext('2d'),img=g.createImageData(64,128);for(let y=0;y<128;y++)for(let x=0;x<64;x++){const t=1-y/127,w=.18+.82*t,u=(x-31.5)/31.5/w,v=Math.max(0,1-u*u)*(1-t*.5)*Math.min(1,t*4+.25),k=(y*64+x)*4,b=Math.round(255*v);img.data[k]=img.data[k+1]=img.data[k+2]=b;img.data[k+3]=255;}g.putImageData(img,0,0);tex=new THREE.CanvasTexture(c); /* a beam widening and fading away from the car (canvas top = far end) */}
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(7,16).rotateX(-Math.PI/2).translate(0,.22,-10.5),new THREE.MeshBasicMaterial({color:'#fff1d6',alphaMap:tex,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4}));pool.name='Headlight beam';
  const glowMat=new THREE.MeshBasicMaterial({color:'#fff6e4',toneMapped:false});
  for(const x of [-.62,.62]){const m=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),glowMat);m.position.set(x,.72,-2.18);lights.add(m);}
  lights.add(pool);}

 const api={headlights:true,group:active,sync(travel,dt=0){
  if(home!==travel.homeCar){for(const entry of entries.values())if(entry!==first)entry.dispose();entries.clear();home=travel.homeCar;entries.set(home,first);current=null;first.damage.update({damageVersion:-1});}
  for(const car of travel.cars)if(!entries.has(car)){const visual=car.visual||{},model=createVehicle(0,false,visual.type||'sedan');if(visual.paint)model.traverse(m=>{if(m.isMesh&&m.material.name==='paint')m.material.color.set(visual.paint);});entries.set(car,build(model,true));}
  const selected=entries.get(travel.car);
  if(current!==selected){if(current)parked.add(current.model);active.add(selected.model);active.children.splice(active.children.indexOf(selected.model),1);active.children.unshift(selected.model); /* the car model stays the first child (headlights after it) */selected.model.position.set(0,0,0);selected.model.rotation.set(0,0,0);active.userData=selected.model.userData;current=selected;}
  for(const [car,entry]of entries){entry.damage.update(car);if(entry===selected)continue;parked.add(entry.model);groundPose(car.x,car.z,car.heading,1.4,.8,slope);entry.model.position.set(car.x,.12+slope.y,car.z);entry.model.rotation.set(slope.pitch,car.heading,slope.roll,'YXZ');entry.model.visible=Math.hypot(car.x-travel.actor.x,car.z-travel.actor.z)<650;animateVehicle(entry.model,0,0,dt,false);}
  selected.model.visible=true;lights.visible=api.headlights&&copenhagenStyle()&&WEATHER_UNIFORMS.night.value>.5&&travel.car===travel.homeCar;
 },setVisible(visible){active.visible=parked.visible=visible;},
 // Swap the starter's procedural body for a Blender-made one (scripts/blender/player-car.py). Meshes are merged
 // per material name and take the starter's own materials (paint colour, env reflections); wheels stay.
 async upgradeBody(url){
  console.info('[BuenDia Prelude] Starting GLB load',url);
  const gltf=await new GLTFLoader().loadAsync(url),body=starter.userData.body;
  if(!body){console.error('[BuenDia Prelude] Starter body group not found',starter.userData);return false;}
  const glbMaterials=new Set();gltf.scene.traverse(o=>{if(o.isMesh){const list=Array.isArray(o.material)?o.material:[o.material];for(const m of list)if(m)glbMaterials.add(m.name);}});
  console.info('[BuenDia Prelude] GLB loaded', {meshes:glbMaterials.size,materials:[...glbMaterials],bodyChildren:body.children.length});
  const byName=new Map();for(const m of body.children)if(m.isMesh)byName.set(m.material.name,m.material);
  for(const name of FINISHES)if(!byName.has(name))byName.set(name,finishMaterial()); // merged into the palette mesh below (consolidateCar)
  const groups=new Map();gltf.scene.updateMatrixWorld(true);
  // The downloaded Prelude GLB uses its own material labels and dimensions. Fit its body to the
  // existing player-car frame so physics, camera, wheel pivots and collision footprint stay unchanged.
  const sourceBox=new THREE.Box3().setFromObject(gltf.scene),sourceSize=sourceBox.getSize(new THREE.Vector3()),sourceCentre=sourceBox.getCenter(new THREE.Vector3());
  // GLTFLoader delivers glTF assets in the glTF coordinate system (Y-up).
  // Keep the vertical axis as Y and map the model's depth to the game's -Z-forward frame.
  // Fit the downloaded body to the existing sedan envelope; wheel pivots and collision remain untouched.
  const sx=1.81/Math.max(.001,sourceSize.x),sy=1.44/Math.max(.001,sourceSize.y),sz=4.60/Math.max(.001,sourceSize.z);
  const fit=new THREE.Matrix4().set(
   sx,0,0,-sx*sourceCentre.x,
   0,sy,0,.895-sy*sourceCentre.y,
   0,0,-sz, -sz*sourceCentre.z,
   0,0,0,1
  );
  const materialMap={Body:'paint',BlackGlass:'glass',Glass:'glass',Black:'black',Metal:'chrome',FrontLigts:'head',FrontLights:'head',RearLights:'tail',Orange:'tail'};
  gltf.scene.traverse(o=>{if(!o.isMesh)return;const raw=(o.material?.name||'').replace(/\.\d+$/,'');const name=materialMap[raw]||raw;
   // Keep the existing animated wheel assemblies. The GLB's wheel meshes would otherwise sit on top of them.
   if(raw==='Tire'||raw==='Wheel'||o.name.startsWith('Cylinder.004'))return;
   const mat=byName.get(name);if(!mat)return;if(name==='paint')mat.color.set('#f5f5f0');
   const g=o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(fit,o.matrixWorld));for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);
   if(!groups.has(name))groups.set(name,[]);groups.get(name).push(g.index?g.toNonIndexed():g);});
  console.info('[BuenDia Prelude] Mapped geometry groups',[...groups.keys()]);
  if(!groups.has('paint')){console.error('[BuenDia Prelude] No paint group; keeping fallback body',{glbMaterials:[...glbMaterials],availableMaterials:[...byName.keys()]});return false;}
  for(const m of [...body.children]){body.remove(m);m.geometry.dispose();}
  const merged=[];for(const [name,gs] of groups){const mesh=new THREE.Mesh(mergeGeometries(gs),byName.get(name));mesh.name=name;mesh.userData.finish=name;mesh.castShadow=mesh.receiveShadow=true;body.add(mesh);merged.push(mesh.geometry);gs.forEach(g=>g.dispose());}
  // Keep the bespoke BuenDia roof board out of vehicle material consolidation: its canvas silkscreen
  // must retain its own transparent texture and must never be folded into the car-finish palette.
  const roofParent=roofSign.parent,roofIndex=roofParent?roofParent.children.indexOf(roofSign):-1;
  if(roofParent)roofParent.remove(roofSign);
  consolidateCar(starter);
  if(roofParent){roofParent.add(roofSign);if(roofIndex>=0){roofParent.children.splice(roofParent.children.indexOf(roofSign),1);roofParent.children.splice(Math.min(roofIndex,roofParent.children.length),0,roofSign);}}
  const before=[];starter.traverse(o=>{if(o.isMesh&&!merged.includes(o.geometry))before.push(o.geometry);});
  first.damage=createVehicleDamage(starter);const live=new Set();starter.traverse(o=>{if(o.isMesh)live.add(o.geometry);});[...merged,...before].forEach(g=>{if(!live.has(g))g.dispose();}); // damage replaced these with its own clones (the old damage's clones too)
  console.info('[BuenDia Prelude] Body replaced successfully',{meshes:body.children.length,roofSignParent:roofSign.parent?.name,roofSignChildren:roofSign.children.length});
  return true;
 }};
 return api;
}
