// Every deploy gets its own data URLs (?v=<build id>), so a browser never mixes a new game with
// city files it cached from an older build.
const BUILD=typeof __BUILD_ID__!=='undefined'?__BUILD_ID__:'dev';
const BASE=import.meta.env.BASE_URL||'/';
const DATA=/^\/(cities|data|models|materials)\//;
const LOCAL=/^\/(cities|data|models|materials)\//;
const native=globalThis.fetch.bind(globalThis);
const HASHES=typeof __DATA_HASHES__!=='undefined'?__DATA_HASHES__:null;
function version(url){
 if(!HASHES)return BUILD;
 const p=url.split('?')[0].replace(/^\//,''),parts=p.split('/');
 const key=parts[0]==='cities'&&parts.length>3?parts.slice(0,3).join('/')+'/':parts[0]==='data'&&parts.length>2?parts.slice(0,2).join('/')+'/':p;
 return HASHES[key]||BUILD;
}
function withVersion(url,originalPath){
 if(DATA.test(originalPath)&&BUILD!=='dev')url.searchParams.set('v',version(originalPath));
 return url;
}
globalThis.fetch=(input,init)=>{
 // Three.js FileLoader passes a Request object to fetch in current releases. Rewriting
 // only string URLs leaves those requests at the domain root on GitHub project pages.
 if(typeof input==='string'){
  if(!LOCAL.test(input))return native(input,init);
  const originalPath=input.split('?')[0];
  const url=new URL(input,globalThis.location?.href||'http://localhost/');
  if(BASE!=='/')url.pathname=BASE.replace(/\/$/,'')+url.pathname;
  withVersion(url,originalPath);
  return native(url.href,init);
 }
 if(typeof Request!=='undefined'&&input instanceof Request){
  const url=new URL(input.url);
  if(url.origin!==globalThis.location?.origin||!LOCAL.test(url.pathname))return native(input,init);
  const originalPath=url.pathname;
  if(BASE!=='/')url.pathname=BASE.replace(/\/$/,'')+url.pathname;
  withVersion(url,originalPath);
  return native(new Request(url.href,input),init);
 }
 if(typeof URL!=='undefined'&&input instanceof URL){
  if(input.origin!==globalThis.location?.origin||!LOCAL.test(input.pathname))return native(input,init);
  const originalPath=input.pathname,url=new URL(input.href);
  if(BASE!=='/')url.pathname=BASE.replace(/\/$/,'')+url.pathname;
  withVersion(url,originalPath);
  return native(url,init);
 }
 return native(input,init);
};
