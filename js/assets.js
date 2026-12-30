import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
export const B=new URL('../assets/',import.meta.url).href;
export const mgr=new THREE.LoadingManager();
const tl=new THREE.TextureLoader(mgr),gl=new GLTFLoader(mgr);
const tc={};export let ANISO=4;
export function tex(p,srgb,rep=true){const k=p+(srgb?1:0);if(tc[k])return tc[k];const t=tl.load(B+p+'.webp');t.flipY=p.startsWith('chr/');if(srgb)t.colorSpace=THREE.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;return tc[k]=t}
const mc={};
// Poly Haven 질감 묶음(색/노멀/arm) → PBR 재질
export function pbr(p,o={}){const k=p+JSON.stringify(o);if(mc[k])return mc[k];const {alpha,noR,...r}=o;
 const m=new THREE.MeshStandardMaterial({map:tex(p+'_c',true),normalMap:tex(p+'_n'),...r});
 if(!noR){const a=tex(p+'_r');m.roughnessMap=a;m.metalnessMap=a;m.roughness=o.roughness??1;m.metalness=o.metalness??1}
 if(alpha){m.alphaTest=alpha;m.side=THREE.DoubleSide}
 return mc[k]=m}
const models={};
const ALPHA={fern_02:.35,shrub_03:.35};
export async function model(n){if(models[n])return models[n];return models[n]=(async()=>{const g=(await gl.loadAsync(B+'env/'+n+'.glb')).scene;g.updateMatrixWorld(true);g.traverse(m=>{if(m.isMesh){const nm=m.material.name;m.material=/glass/.test(nm)?new THREE.MeshStandardMaterial({color:0x223344,roughness:.05,metalness:.9}):pbr('env/'+nm,ALPHA[nm]?{alpha:ALPHA[nm]}:{});m.castShadow=m.receiveShadow=true}});return g})()}
const chars={};
export async function charGLB(n){return chars[n]??=gl.loadAsync(B+'chr/'+n+'.glb').then(g=>g.scene)}
export const json=p=>fetch(B+p).then(r=>r.json());
export const hdr=()=>new HDRLoader(mgr).loadAsync(B+'sky/sky.hdr');
export const readyTex=()=>Promise.all(Object.values(tc).map(t=>new Promise(r=>{const c=()=>t.image?.width?r():setTimeout(c,60);setTimeout(r,25000);c()})));
