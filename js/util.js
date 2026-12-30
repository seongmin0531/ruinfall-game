import * as THREE from 'three';
export const T3=THREE;
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, sstep=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const angDiff=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const r2=v=>Math.round(v*100)/100;
const P=new Uint8Array(512);{const r=rng(77);const p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r()*(i+1)|0;[p[i],p[j]]=[p[j],p[i]]}for(let i=0;i<512;i++)P[i]=p[i&255]}
export function noise(x,y){const X=Math.floor(x),Y=Math.floor(y);x-=X;y-=Y;const a=P[(P[X&255]+Y)&511],b=P[(P[(X+1)&255]+Y)&511],c=P[(P[X&255]+Y+1)&511],d=P[(P[(X+1)&255]+Y+1)&511];const u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10);return(lerp(lerp(a,b,u),lerp(c,d,u),v)/127.5)-1}
export function fbm(x,y,o=4){let s=0,a=.5;for(let i=0;i<o;i++){s+=noise(x,y)*a;x=x*2.03+17.1;y=y*2.03+9.7;a*=.5}return s}
