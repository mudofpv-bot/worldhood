// Road geometry profile shared by city builds. Explicit OSM widths always win;
// city-specific profiles then override safe defaults. Widths are total carriageway
// widths in metres, not per-lane widths.
const validWidth=v=>Number.isFinite(v)&&v>=2&&v<=30;
export function roadWidth(tags={},profile={},car={},walk={}){
 const explicit=typeof tags.width==='number'?tags.width:typeof tags.width==='string'?Number.parseFloat(tags.width):NaN;
 if(validWidth(explicit))return explicit;
 const configured=profile?.[tags.highway];
 if(validWidth(configured))return configured;
 return car[tags.highway]??walk[tags.highway]??null;
}
export function trafficLaneOffset(width,oneway=false){
 if(!validWidth(width))return 1.45;
 // Keep the traffic graph's lane centre inside its generated carriageway.
 return Math.max(1.45,Math.min(3.2,width/4));
}
