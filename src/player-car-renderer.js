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
 // Low-profile flared green roof board, based on the supplied Spanish "L prácticas" sign.
 // Both long sides carry the same refined BuenDia silkscreen; the blue learner panel stays at the right.
 const roofSign=new THREE.Group();roofSign.name='BuenDia rounded tapered roof sign with blue L PRÁCTICAS panel';roofSign.position.set(0,1.57,.48);
 const boardW=.96,boardH=.32,boardD=.34;
 // Asymmetric side silhouette matching the real triangular roof board:
 // the front edge rises steeply from the roofline, the crown is rounded,
 // and the rear edge falls on a shorter, steeper return.
 const sideShape=new THREE.Shape();
 sideShape.moveTo(boardD*.50,-boardH*.48);
 sideShape.lineTo(-boardD*.50,-boardH*.48);
 sideShape.lineTo(-boardD*.44,boardH*.05);
 sideShape.quadraticCurveTo(-boardD*.40,boardH*.46,-boardD*.18,boardH*.50);
 sideShape.lineTo(-boardD*.08,boardH*.50);
 sideShape.quadraticCurveTo(boardD*.10,boardH*.48,boardD*.20,boardH*.30);
 sideShape.closePath();
 const boardBody=new THREE.Mesh(new THREE.ExtrudeGeometry(sideShape,{depth:boardW,bevelEnabled:true,bevelSegments:7,steps:1,bevelSize:.018,bevelThickness:.012}),new THREE.MeshPhysicalMaterial({color:'#101214',roughness:.3,metalness:.08,clearcoat:.65,clearcoatRoughness:.24}));
 boardBody.rotation.y=Math.PI/2;boardBody.position.x=-boardW/2;boardBody.castShadow=true;boardBody.receiveShadow=true;roofSign.add(boardBody); // A slim darker lower lip gives the sign its broad roof-contacting foot.
 const lowerLip=new THREE.Mesh(new THREE.BoxGeometry(boardW,.025,boardD),new THREE.MeshPhysicalMaterial({color:'#080a0b',roughness:.36,metalness:.06,clearcoat:.45}));
 lowerLip.position.y=-boardH*.46;lowerLip.castShadow=true;roofSign.add(lowerLip);
 let signMaterial;
 if(typeof document!=='undefined'&&document.createElement){
  const signCanvas=document.createElement('canvas');signCanvas.width=1800;signCanvas.height=420;
  const sg=signCanvas.getContext('2d');
  // Transparent silk-screen decal: only lettering and learner L are printed on the black board.
  // No second rectangular panel, green fill, border or backing plate.
  sg.clearRect(0,0,1800,420);
  sg.textAlign='center';sg.textBaseline='middle';
  // GTA-inspired bold italic silk-screen typography, sized to fill the left area.
  sg.lineJoin='round';
  sg.font='italic 900 96px Arial Black, Arial, sans-serif';
  sg.lineWidth=7;sg.strokeStyle='#17191c';sg.strokeText('AUTOESCUELA',650,98);
  sg.fillStyle='#fffdf4';sg.fillText('AUTOESCUELA',650,98);
  sg.font='italic 900 196px Arial Black, Arial, sans-serif';
  sg.lineWidth=10;sg.strokeStyle='#17191c';sg.strokeText('BuenDia',650,254);
  sg.fillStyle='#fffdf4';sg.fillText('BuenDia',650,254);
  // Slim gold accent under the brand, still printed directly on the black board.
  sg.strokeStyle='#d9b66f';sg.lineWidth=6;sg.beginPath();sg.moveTo(330,354);sg.quadraticCurveTo(650,378,970,354);sg.stroke();
  // Tall learner panel starts near the top edge and is inset well inside the sign perimeter.
  sg.fillStyle='#154caa';sg.fillRect(1300,8,300,404);
  sg.strokeStyle='#fff';sg.lineWidth=9;sg.strokeRect(1310,18,280,384);
  sg.fillStyle='#fff';sg.font='bold 292px Arial, sans-serif';sg.fillText('L',1450,180);
  sg.fillStyle='#fff';sg.fillRect(1300,300,300,102);
  sg.fillStyle='#c92e32';sg.font='bold 42px Arial, sans-serif';sg.fillText('PRÁCTICAS',1450,351);
  const signTexture=new THREE.CanvasTexture(signCanvas);signTexture.colorSpace=THREE.SRGBColorSpace;signTexture.anisotropy=4;
  signMaterial=new THREE.MeshBasicMaterial({map:signTexture,transparent:true,alphaTest:0.02,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 }else signMaterial=new THREE.MeshBasicMaterial({color:'#101214',side:THREE.DoubleSide,toneMapped:false});
 const signFace=new THREE.Mesh(new THREE.PlaneGeometry(.92,.27),signMaterial);
 signFace.rotation.y=Math.PI/2;signFace.position.set(boardW/2+.014,0,0);roofSign.add(signFace);
 const reverseFace=signFace.clone();reverseFace.rotation.y=-Math.PI/2;reverseFace.position.x=-boardW/2-.014;roofSign.add(reverseFace);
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
  const glbMaterials=new Set(),sourceMeshes=[];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o=>{if(o.isMesh){sourceMeshes.push(o);for(const m of(Array.isArray(o.material)?o.material:[o.material]))if(m)glbMaterials.add(m.name);}});
  console.info('[BuenDia Prelude] GLB inspected',{meshCount:sourceMeshes.length,materials:[...glbMaterials],bodyChildren:body.children.length});
  const paintMaterial=body.children.find(m=>m.isMesh&&m.material?.name==='paint')?.material;
  if(!paintMaterial){console.error('[BuenDia Prelude] Starter paint material not found');return false;}
  const paletteMaterial=finishMaterial();
  const sourceBox=new THREE.Box3().setFromObject(gltf.scene),sourceSize=sourceBox.getSize(new THREE.Vector3()),sourceCentre=sourceBox.getCenter(new THREE.Vector3());
  if(!sourceMeshes.length||sourceSize.x<.001||sourceSize.y<.001||sourceSize.z<.001){console.error('[BuenDia Prelude] Invalid GLB bounds',{sourceSize:sourceSize.toArray(),meshCount:sourceMeshes.length});return false;}
  // glTF is Y-up and +Z-forward; the game is Y-up and -Z-forward.
  // A 180-degree Y rotation flips X and Z together (no mirror reflection).
  const sx=1.81/sourceSize.x,sy=1.44/sourceSize.y,sz=4.60/sourceSize.z;
  const fit=new THREE.Matrix4().set(
   -sx,0,0,sx*sourceCentre.x,
   0,sy,0,.745-sy*sourceCentre.y,
   0,0,-sz,-sz*sourceCentre.z,
   0,0,0,1
  );
  const materialMap={Body:'paint',BlackGlass:'glass',Glass:'glass',Black:'black',Metal:'chrome',FrontLigts:'head',FrontLights:'head',RearLights:'tail',Orange:'tail'};
  const replacementMeshes=[];
  for(const source of sourceMeshes){
   const rawName=(source.name||'').replace(/\.\d+$/,'');
   const sourceMats=Array.isArray(source.material)?source.material:[source.material];
   if(sourceMats.some(m=>['Tire','Wheel'].includes((m?.name||'').replace(/\.\d+$/,'')))||/wheel|tire/i.test(rawName))continue;
   const sourceGeometry=source.geometry.clone();
   sourceGeometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(fit,source.matrixWorld));
   for(const key of Object.keys(sourceGeometry.attributes))if(key!=='position'&&key!=='normal')sourceGeometry.deleteAttribute(key);
   // GLB meshes may carry morph-target buffers; the player renderer does not use them.
   // Strip them explicitly so Three.js cannot attempt to upload incomplete morph attributes.
   sourceGeometry.morphAttributes={};sourceGeometry.morphTargetsRelative=false;
   if(!sourceGeometry.attributes.normal)sourceGeometry.computeVertexNormals();
   const sourceGroups=sourceGeometry.groups.length?sourceGeometry.groups:[{start:0,count:sourceGeometry.index?sourceGeometry.index.count:sourceGeometry.attributes.position.count,materialIndex:0}];
   for(const group of sourceGroups){
    const original=sourceMats[group.materialIndex]||sourceMats[0],raw=(original?.name||'').replace(/\.\d+$/,''),finish=materialMap[raw]||raw;
    if(finish!=='paint'&&!FINISHES.includes(finish))continue;
    const geometry=sourceGeometry.clone();geometry.morphAttributes={};geometry.morphTargetsRelative=false;geometry.clearGroups();
    if(sourceGeometry.index){const sourceIndex=sourceGeometry.index.isBufferAttribute?sourceGeometry.index.array:sourceGeometry.index;geometry.setIndex(new THREE.BufferAttribute(sourceIndex.slice(group.start,group.start+group.count),1));}
    else {const attrs={};for(const [key,a] of Object.entries(sourceGeometry.attributes)){const arr=a.array.slice(group.start*a.itemSize,(group.start+group.count)*a.itemSize);attrs[key]=new THREE.BufferAttribute(arr,a.itemSize,a.normalized);}for(const [key,a] of Object.entries(attrs))geometry.setAttribute(key,a);}
    const material=finish==='paint'?paintMaterial:paletteMaterial;
    if(finish!=='paint'){
     const slot=FINISHES.indexOf(finish),u=(slot+.5)/8,uv=new Float32Array(geometry.attributes.position.count*2);
     for(let k=0;k<uv.length;k+=2){uv[k]=u;uv[k+1]=.5;}
     geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    }else material.color.set('#f5f5f0');
    const mesh=new THREE.Mesh(geometry,material);mesh.name='Prelude '+finish;mesh.userData.finish=finish;mesh.castShadow=mesh.receiveShadow=true;body.add(mesh);replacementMeshes.push(mesh);
   }
   sourceGeometry.dispose();
  }
  const geometryDiagnostics=replacementMeshes.map((mesh,i)=>{
   const g=mesh.geometry,attributes={};
   for(const [name,a] of Object.entries(g.attributes||{})){
    const storage=a.isInterleavedBufferAttribute?a.data?.array:a.array;
    attributes[name]={type:a.constructor?.name,itemSize:a.itemSize,count:a.count,storageType:storage?.constructor?.name,byteLength:storage?.byteLength,hasStorage:!!storage};
   }
   const index=g.index,indexStorage=index?.array;
   return {i,name:mesh.name,finish:mesh.userData.finish,attributes,index:index?{type:index.constructor?.name,count:index.count,storageType:indexStorage?.constructor?.name,byteLength:indexStorage?.byteLength,hasStorage:!!indexStorage}:null,groups:g.groups?.length||0,drawRange:g.drawRange};
  });
  const invalidGeometry=geometryDiagnostics.filter(d=>Object.values(d.attributes).some(a=>!a.hasStorage||!Number.isFinite(a.byteLength))||(d.index&&!d.index.hasStorage));
  console.info('[BuenDia Prelude] Geometry buffer diagnostics',JSON.stringify({meshCount:geometryDiagnostics.length,invalid:invalidGeometry,meshes:geometryDiagnostics}));
  console.info('[BuenDia Prelude] Prepared source meshes',{count:replacementMeshes.length,materials:[...glbMaterials]});
  if(!replacementMeshes.some(m=>m.userData.finish==='paint')){for(const m of replacementMeshes){body.remove(m);m.geometry.dispose();}console.error('[BuenDia Prelude] No paint geometry found; fallback retained',{materials:[...glbMaterials]});return false;}
  for(const m of [...body.children])if(!replacementMeshes.includes(m)){body.remove(m);m.geometry.dispose();}
  // Keep every imported body mesh separate during the first runtime integration.
  // Non-paint finishes use the engine's palette material with an explicit finish UV,
  // so this works whether the starter car was already consolidated or not.
  // The roof sign and wheel hierarchy remain untouched.
  first.damage={update(){}}; // Imported GLB geometry is not yet enrolled in procedural panel deformation; avoid cloning imported buffer attributes during setup.
  // Prelude II wheelbase is shorter than the generic sedan donor chassis.
  // Reposition all four retained wheel pivots to sit centrally in the imported arches.
  for(const [i,w] of (starter.userData.wheels||[]).entries()){
   const side=w.pivot.position.x<0?-1:1;
   w.pivot.position.set(side*.79,w.radius,i%2===0?-1.48:1.55);
  }
  console.info('[BuenDia Prelude] Body replaced successfully',{meshes:body.children.length,roofSignParent:roofSign.parent?.name,roofSignChildren:roofSign.children.length});
  return true;
 }};
 return api;
}
