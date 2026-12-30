import * as THREE from 'three';
import {hdr} from './assets.js';
import {Post} from './post.js';
export async function setupRender(canvas){
 const r=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});r.setPixelRatio(Math.min(devicePixelRatio,1.5));r.setSize(innerWidth,innerHeight);if(!canvas)document.body.append(r.domElement);
 r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.toneMapping=THREE.NoToneMapping;r.info.autoReset=true;r.shadowMap.autoUpdate=false;let sn=0;
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.12,700);scene.add(cam);
 const h=await hdr();const d=h.image.data,W=h.image.width,H=h.image.height,hf=h.type===THREE.HalfFloatType;let b=-1,bi=0;for(let i=0;i<W*H;i++){const v=hf?THREE.DataUtils.fromHalfFloat(d[i*4+1]):d[i*4+1];if(v>b){b=v;bi=i}}
 const u=(bi%W+.5)/W,v=(Math.floor(bi/W)+.5)/H,ph=v*Math.PI,th=(u-.5)*2*Math.PI;let sun=new THREE.Vector3(Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th));
 h.mapping=THREE.EquirectangularReflectionMapping;scene.background=h;scene.backgroundIntensity=.85;const pm=new THREE.PMREMGenerator(r);scene.environment=pm.fromEquirectangular(h).texture;scene.environmentIntensity=.75;
 const skySun=sun.clone();const el=Math.max(sun.y,.36);const f=Math.sqrt(1-el*el)/Math.hypot(sun.x,sun.z);const ld=new THREE.Vector3(sun.x*f,el,sun.z*f);
 const L=new THREE.DirectionalLight(0xffc890,4.2);L.castShadow=true;L.shadow.mapSize.set(2048,2048);const c=L.shadow.camera;c.left=c.bottom=-46;c.right=c.top=46;c.near=1;c.far=260;L.shadow.bias=-.0004;L.shadow.normalBias=.06;scene.add(L,L.target);
 scene.add(new THREE.HemisphereLight(0x9db8e0,0x4a4030,.55));
 const post=new Post(r,skySun);
 addEventListener('resize',()=>{if(!innerWidth||!innerHeight)return;r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();post.resize()});
 const shadowAt=p=>{if(sn++%2)return;r.shadowMap.needsUpdate=true;const q=92/L.shadow.mapSize.x*4;L.target.position.set(Math.round(p.x/q)*q,Math.round(p.y/q)*q,Math.round(p.z/q)*q);L.position.copy(L.target.position).addScaledVector(ld,120)};
 const quality=k=>{const Q={low:[.62,1,1024,0,0,0],mid:[.8,1.25,1536,1,0,0],high:[1,1.5,2048,1,1,0],ultra:[1,2,3072,1,1,4]}[k];post.base=Q[0];post.scale=Q[0];r.setPixelRatio(Math.min(devicePixelRatio,Q[1]));if(L.shadow.mapSize.x!==Q[2]){L.shadow.mapSize.set(Q[2],Q[2]);L.shadow.map?.dispose();L.shadow.map=null}post.q={ao:!!Q[3],rays:!!Q[4],msaa:Q[5]};post.resize()};
 return{r,scene,cam,post,sun:skySun,light:L,shadowAt,quality,sunLum:b}}
