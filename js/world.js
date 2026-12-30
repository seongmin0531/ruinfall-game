// 맵: 지형, 성채, 마을, 검문소, 석상 숲, 협곡, 호수 + 충돌/레이캐스트
import * as THREE from 'three';
import {V,clamp,lerp,sstep,rng,fbm,noise} from './util.js';
import {tex,pbr,model} from './assets.js';
export const R=150,LAKE={x:-92,z:28,r:34,y:-1.1};
const N=257,S=460,ST=S/(N-1);
const SPOT=[{x:0,z:0,r:36,o:60,h:5},{x:84,z:58,r:30,o:46,h:2.5},{x:78,z:-78,r:26,o:42,h:3.5},{x:-72,z:-82,r:20,o:36,h:6}];
const ROADS=[[[24,0],[45,12],[62,38],[84,58]],[[0,-24],[18,-46],[48,-66],[78,-78]],[[-24,0],[-46,-28],[-62,-58],[-72,-82]],[[-24,0],[-48,14],[-60,26]],[[0,24],[-6,55],[4,88],[0,118]],[[84,58],[96,10],[90,-40],[78,-78]],[[78,-78],[20,-108],[-30,-104],[-72,-82]],[[0,118],[44,104],[84,58]]];
function segD(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1];const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)}
export function roadD(x,z){let m=1e9;for(const r of ROADS)for(let i=0;i<r.length-1;i++)m=Math.min(m,segD(x,z,r[i],r[i+1]));return m}
function hRaw(x,z){const r=Math.hypot(x,z);let h=fbm(x*.011+3,z*.011+8,4)*15+fbm(x*.05,z*.05,3)*1.6+2;
 const cz=sstep(74,92,z)*sstep(150,128,z);const cx=Math.abs(x+Math.sin(z*.06)*6);h=lerp(h,sstep(13,30,cx)*14+1.5,cz*sstep(72,52,Math.abs(x))); // 협곡
 for(const s of SPOT){const d=Math.hypot(x-s.x,z-s.z);h=lerp(s.h,h,sstep(s.r,s.o,d))}
 const l=Math.hypot(x-LAKE.x,(z-LAKE.z)*1.15);h=lerp(-4.5,h,sstep(LAKE.r*.55,LAKE.r*1.5,l+noise(x*.06,z*.06)*5));
 const e=sstep(R-14,R+50,r+noise(x*.03,z*.03)*8);h+=e*(30+Math.abs(fbm(x*.017,z*.017,5))*95);return h}
export class World{
 constructor(scene){this.scene=scene;this.H=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++)this.H[j*N+i]=hRaw(i*ST-S/2,j*ST-S/2);this.grid=new Map();this.cols=[];this.items={};this.pads=[];this.packs=[]}
 h(x,z){const fx=clamp((x+S/2)/ST,0,N-1.001),fz=clamp((z+S/2)/ST,0,N-1.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,H=this.H,a=H[j*N+i],b=H[j*N+i+1],c=H[(j+1)*N+i],d=H[(j+1)*N+i+1];return u+v<1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v)}
 slope(x,z){const e=1;return Math.hypot(this.h(x+e,z)-this.h(x-e,z),this.h(x,z+e)-this.h(x,z-e))/2}
 // ---- 충돌체
 _add(c,rad){c.id=this.cols.length;this.cols.push(c);for(let i=Math.floor((c.x-rad)/8);i<=Math.floor((c.x+rad)/8);i++)for(let j=Math.floor((c.z-rad)/8);j<=Math.floor((c.z+rad)/8);j++){const k=i*4096+j;(this.grid.get(k)??this.grid.set(k,[]).get(k)).push(c)}return c}
 box(x,z,hx,hz,rot,y0,y1,o={}){return this._add({x,z,hx,hz,c:Math.cos(rot),s:Math.sin(rot),y0,y1,...o},Math.hypot(hx,hz))}
 cyl(x,z,r,y0,y1,o={}){return this._add({x,z,r,y0,y1,...o},r)}
 near(x,z,r=0){const o=[];for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){const g=this.grid.get(i*4096+j);if(g)for(const c of g)if(!o.includes(c))o.push(c)}return o}
 top(c,lz){return c.ramp?lerp(c.ramp[0],c.ramp[1],clamp((lz/c.hz+1)/2/(c.rl??1),0,1)):c.y1}
 floor(x,z,y,r=.25,list){let f=this.h(x,z);for(const c of list??this.near(x,z,1)){const dx=x-c.x,dz=z-c.z;let lz=0;if(c.r!==undefined){if(dx*dx+dz*dz>(c.r+r*.5)**2)continue}else{const lx=dx*c.c-dz*c.s;lz=dx*c.s+dz*c.c;if(Math.abs(lx)>c.hx+r*.5||Math.abs(lz)>c.hz+r*.5)continue}const t=this.top(c,lz);if(t<=y+.62&&t>f)f=t}return f}
 move(p,v,dt,r=.42,h=1.75){const n=Math.max(1,Math.ceil(Math.hypot(v.x,v.y,v.z)*dt/.3)),d=dt/n;let gr=false,wall=false;
  for(let k=0;k<n;k++){const ox=p.x,oz=p.z;p.x+=v.x*d;p.z+=v.z*d;const L=this.near(p.x,p.z,1);
   for(const c of L){const dx=p.x-c.x,dz=p.z-c.z;if(c.r!==undefined){if(p.y+.6>=c.y1||p.y+h<=c.y0)continue;const q=Math.hypot(dx,dz),m=c.r+r;if(q<m&&q>1e-4){p.x=c.x+dx/q*m;p.z=c.z+dz/q*m;wall=true}}
    else{const lx=dx*c.c-dz*c.s,lz=dx*c.s+dz*c.c;const px=c.hx+r-Math.abs(lx),pz=c.hz+r-Math.abs(lz);if(px<=0||pz<=0)continue;const t=this.top(c,lz);if(p.y+.6>=t||p.y+h<=c.y0)continue;let ax=0,az=0;if(px<pz)ax=Math.sign(lx||1)*px;else az=Math.sign(lz||1)*pz;p.x+=ax*c.c+az*c.s;p.z+=-ax*c.s+az*c.c;wall=true}}
   const rr=Math.hypot(p.x,p.z);if(rr>R){p.x*=R/rr;p.z*=R/rr;wall=true}
   const tg=this.h(p.x,p.z);if(tg-p.y>.25&&this.slope(p.x,p.z)>1.25&&tg>this.h(ox,oz)){p.x=ox;p.z=oz;wall=true}
   const L2=this.near(p.x,p.z,1),fl=this.floor(p.x,p.z,p.y,r,L2);p.y+=v.y*d;
   if(v.y>0)for(const c of L2){if(c.y0>p.y+.5&&c.y0<p.y+h){const dx=p.x-c.x,dz=p.z-c.z;if(c.r!==undefined?Math.hypot(dx,dz)<c.r:(Math.abs(dx*c.c-dz*c.s)<c.hx&&Math.abs(dx*c.s+dz*c.c)<c.hz)){p.y=c.y0-h;v.y=0}}}
   if(p.y<=fl){p.y=fl;if(v.y<0)v.y=0;gr=true}else if(gr===false&&v.y<=0&&p.y-fl<.35&&this._wg){p.y=fl;v.y=0;gr=true}else gr=false}
  return{gr,wall}}
 // 광선: 지형 + 충돌체. 거리 반환(없으면 max)
 ray(o,d,max,out){let best=max,nx=0,ny=1,nz=0,hit=null;const st=8,vis=new Set();
  for(let t=0;t<best+st;t+=st*.5){const x=o.x+d.x*Math.min(t,max),z=o.z+d.z*Math.min(t,max);const g=this.grid.get(Math.floor(x/8)*4096+Math.floor(z/8));if(g)for(const c of g){if(vis.has(c.id))continue;vis.add(c.id);const q=this._rc(c,o,d,best);if(q){best=q[0];nx=q[1];ny=q[2];nz=q[3];hit=c}}}
  let t=0,pt=0;while(t<best){const y=o.y+d.y*t,g=y-this.h(o.x+d.x*t,o.z+d.z*t);if(g<0){let a=pt,b=t;for(let i=0;i<8;i++){const m=(a+b)/2;(o.y+d.y*m-this.h(o.x+d.x*m,o.z+d.z*m)<0)?b=m:a=m}if(b<best){best=b;const x=o.x+d.x*b,z=o.z+d.z*b;const ex=this.h(x-1,z)-this.h(x+1,z),ez=this.h(x,z-1)-this.h(x,z+1),l=Math.hypot(ex,2,ez);nx=ex/l;ny=2/l;nz=ez/l;hit='ground'}break}pt=t;t+=clamp(g*.5,.35,6)}
  if(out){out.n=V(nx,ny,nz);out.hit=hit}return best}
 _rc(c,o,d,max){const ox=o.x-c.x,oz=o.z-c.z;if(c.r!==undefined){const a=d.x*d.x+d.z*d.z,b=ox*d.x+oz*d.z,q=ox*ox+oz*oz-c.r*c.r;let r=null;if(a>1e-8){const D=b*b-a*q;if(D<0)return;const t=(-b-Math.sqrt(D))/a,y=o.y+d.y*t;if(t>0&&t<max&&y>=c.y0&&y<=c.y1)r=[t,(ox+d.x*t)/c.r,0,(oz+d.z*t)/c.r]}if(!r&&Math.abs(d.y)>1e-5){const t=(c.y1-o.y)/d.y;if(t>0&&t<max&&(ox+d.x*t)**2+(oz+d.z*t)**2<c.r*c.r&&d.y<0)r=[t,0,1,0]}return r}
  const lx=ox*c.c-oz*c.s,lz=ox*c.s+oz*c.c,dx=d.x*c.c-d.z*c.s,dz=d.x*c.s+d.z*c.c;let a=0,b=max,ax=-1,sg=0;const f=(p,q,lo,hi,i)=>{if(Math.abs(q)<1e-8)return p>=lo&&p<=hi;let t1=(lo-p)/q,t2=(hi-p)/q,s=-1;if(t1>t2){[t1,t2]=[t2,t1];s=1}if(t1>a){a=t1;ax=i;sg=s}if(t2<b)b=t2;return a<=b};
  if(!f(lx,dx,-c.hx,c.hx,0)||!f(lz,dz,-c.hz,c.hz,2)||!f(o.y,d.y,c.y0,c.y1,1))return;
  if(c.ramp){for(let t=a;t<=b;t+=.25)if(o.y+d.y*t<this.top(c,lz+dz*t))return[t,0,1,0];return}
  if(ax<0)return;return[a,ax==0?sg*c.c:ax==2?sg*c.s:0,ax==1?sg:0,ax==0?-sg*c.s:ax==2?sg*c.c:0]}
 los(a,b){const d=b.clone().sub(a),l=d.length();return this.ray(a,d.divideScalar(l||1),l)>=l-.3}
 // ---- 배치
 put(m,x,z,ry=0,s=1,dy=0,o={}){const y=(o.y??this.h(x,z))+dy;const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx??0,ry,o.rz??0,'YXZ'));(this.items[o.far?m+'#':m]??=[]).push(new THREE.Matrix4().compose(V(x,y,z),q,V(...(Array.isArray(s)?s:[s,s,s]))));return y}
 async build(grassMul=1,prog=()=>{}){
  this.terrain();this.water();this.fort();this.village();this.checkpoint();this.shrine();this.canyon();this.cover();this.scatter();
  await this.flush();this.trees();this.grass(grassMul);this.nav();return this}
 terrain(){const g=new THREE.BufferGeometry(),p=new Float32Array(N*N*3),sp=new Float32Array(N*N*4),ix=[];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,x=i*ST-S/2,z=j*ST-S/2;p[k*3]=x;p[k*3+1]=this.H[k];p[k*3+2]=z;const sl=this.slope(x,z),n=fbm(x*.04+50,z*.04,3);
    sp[k*4]=sstep(.55,1.0,sl+n*.3);sp[k*4+1]=Math.max(sstep(4.2,1.4,roadD(x,z)+n*2.2),sstep(28,20,Math.hypot(x,z))*.85,sstep(-.2,-1.2,this.H[k])*.9)*(Math.hypot(x,z)<R?1:0);sp[k*4+2]=sstep(-.05,.28,fbm(x*.017+9,z*.017+4,3)+(Math.hypot(x+72,z+82)<48?.35:0));sp[k*4+3]=clamp(n*.5+.5,0,1)}
  for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const a=j*N+i;ix.push(a,a+N,a+1,a+1,a+N,a+N+1)}
  this.sp=sp;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('splat',new THREE.BufferAttribute(sp,4));g.setIndex(ix);g.computeVertexNormals();
  const L=['leafy_grass','rock_face_03','rocky_trail','forest_ground_04'];const m=new THREE.MeshStandardMaterial({roughness:.95,metalness:0});
  m.onBeforeCompile=s=>{L.forEach((n,i)=>{s.uniforms['tc'+i]={value:tex('tex/'+n+'_c',true)};s.uniforms['tn'+i]={value:tex('tex/'+n+'_n')}});
   s.vertexShader='attribute vec4 splat;varying vec4 vS;varying vec3 vW;varying vec3 vWN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvS=splat;vW=position;vWN=normal;');
   s.fragmentShader=`varying vec4 vS;varying vec3 vW;varying vec3 vWN;uniform sampler2D tc0,tc1,tc2,tc3,tn0,tn1,tn2,tn3;vec4 gN;\n`+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 u=vW.xz;vec3 an=abs(vWN);vec2 ur=(an.x>an.z?vW.zy:vW.xy)*.16;if(an.y>.82)ur=u*.16;
    float far=smoothstep(12.,55.,length(vViewPosition));
    vec3 c0=mix(texture2D(tc0,u*.42).rgb,texture2D(tc0,u*.067+.3).rgb,.35+far*.4)*mix(vec3(.72,.78,.62),vec3(1.0,.92,.66),vS.w);
    vec3 c3=mix(texture2D(tc3,u*.36).rgb,texture2D(tc3,u*.06).rgb,.3+far*.4)*.95;vec3 c1=mix(texture2D(tc1,ur).rgb,texture2D(tc1,ur*.23).rgb,.5)*vec3(.78,.86,.93);vec3 c2=mix(texture2D(tc2,u*.3).rgb,texture2D(tc2,u*.05).rgb,.3);
    float l1=dot(c1,vec3(.33)),wr=smoothstep(.3,.7,vS.x+(l1-.3)*.4),wp=smoothstep(.25,.75,vS.y+(dot(c2,vec3(.33))-.25)*.7),wf=smoothstep(.25,.75,vS.z);
    vec3 cc=mix(mix(mix(c0,c3,wf),c2,wp),c1,wr);diffuseColor.rgb*=cc*(.82+vS.w*.36);
    vec3 n0=mix(mix(mix(texture2D(tn0,u*.42).rgb,texture2D(tn3,u*.36).rgb,wf),texture2D(tn2,u*.3).rgb,wp),texture2D(tn1,ur).rgb,wr)*2.-1.;gN=vec4(n0,1.);`)
   .replace('#include <normal_fragment_maps>',`{vec3 wn=normalize(vWN);vec3 tg=normalize(cross(wn,vec3(0.,0.,1.)));vec3 bt=cross(tg,wn);vec3 nn=normalize(tg*gN.x*1.1-bt*gN.y*1.1*-1.+wn*max(gN.z,.3));normal=normalize((viewMatrix*vec4(nn,0.)).xyz);}`)};
  const t=new THREE.Mesh(g,m);t.receiveShadow=true;t.castShadow=false;this.scene.add(t);this.terr=t}
 water(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),im=x.createImageData(256,256);const h=(a,b)=>{let s=0;for(let k=1;k<9;k++){s+=Math.sin((a*Math.round(Math.cos(k*2.1)*k*1.2)+b*Math.round(Math.sin(k*2.1)*k*1.2))/256*6.2832+k*1.7)/k}return s};for(let j=0;j<256;j++)for(let i=0;i<256;i++){const k=(j*256+i)*4;im.data[k]=128+(h(i-1,j)-h(i+1,j))*70;im.data[k+1]=128+(h(i,j-1)-h(i,j+1))*70;im.data[k+2]=255;im.data[k+3]=255}x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(14,14);
  const m=new THREE.MeshStandardMaterial({color:0x0c1c20,roughness:.06,metalness:.25,normalMap:t,normalScale:new THREE.Vector2(.3,.3),transparent:true,opacity:.88});const w=new THREE.Mesh(new THREE.CircleGeometry(62,48).rotateX(-Math.PI/2),m);w.position.set(LAKE.x,LAKE.y,LAKE.z);w.receiveShadow=true;this.scene.add(w);this.wt=t}
 bx(mat,x,z,sx,sy,sz,rot=0,y0,o={}){y0??=this.h(x,z)-.6;const g=new THREE.BoxGeometry(sx,sy,sz);const k=o.uv??.33,u=g.attributes.uv,n=g.attributes.normal,p=g.attributes.position,off=(x*7.3+z*3.1)%5;for(let i=0;i<u.count;i++){const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i));u.setXY(i,(a>.5?p.getZ(i):p.getX(i))*k+off,-(b>.5?p.getZ(i):p.getY(i))*k)}g.applyMatrix4(new THREE.Matrix4().makeRotationY(rot).setPosition(x,y0+sy/2,z));((this.bxs??=new Map()).get(mat)??this.bxs.set(mat,[]).get(mat)).push(g);if(!o.nc)this.box(x,z,sx/2,sz/2,rot,y0,y0+sy,o.col)}
 fort(){const F=5,A='modular_fort_01/',R0=23.5;const tr=(k,lx,lz)=>{const a=k*Math.PI/2,c=Math.cos(a),s=Math.sin(a);return[lx*c+lz*s,-lx*s+lz*c,a]};
  const pc=(n,k,lx,lz,flip)=>{const[x,z,a]=tr(k,lx,lz);this.put(A+n,x,z,a+(flip?Math.PI:0),1,0,{y:F-.05})};
  const col=(k,x0,x1,z0,z1,y0,y1,o)=>{const[x,z,a]=tr(k,(x0+x1)/2,(z0+z1)/2);return this.box(x,z,(x1-x0)/2,(z1-z0)/2,a,F+y0,F+y1,o)};
  for(let k=0;k<4;k++){const X=-R0;pc('wall_thin_straight_01',k,X,-18.5);pc('wall_thin_straight_01',k,X,3.7);pc('wall_thin_gate_01',k,X,-3.7);
   for(const[a,b]of[[-18.5,-3.7],[3.7,18.5]]){col(k,X+.6,X+2.5,a,b,0,7.1);col(k,X+.9,X+1.7,a,b,7.1,7.9)}
   col(k,X+.2,X+2.5,-3.7,-1.55,0,7.1);col(k,X+.2,X+2.5,1.55,3.7,0,7.1);col(k,X+.2,X+2.5,-1.55,1.55,5.2,7.1);col(k,X+.9,X+1.7,-3.7,3.7,7.1,7.9);
   pc('wall_walkway_straight_02',k,X+2.5,-18.4);col(k,X+2.5,X+5.6,-18.4,-3.8,0,7.1);
   const[bxx,bz,ba]=tr(k,X+4.05,0);this.bx(pbr('tex/medieval_blocks_02'),bxx,bz,3.1,.7,7.7,ba,F+6.4);
   pc('wall_stairs_straight_01',k,X+2.5,3.75);col(k,X+2.5,X+6,3.75,18.55,0,7.1,{ramp:[F+.3,F+7.1],rl:.76});
   const[tx,tz]=tr(k,-22.5,-22.5);this.put(A+'tower_round',tx,tz,k*Math.PI/2,1,0,{y:F-.1});this.cyl(tx,tz,6.5,F-3,F+11.5)}
  // 중앙 제단
  const M=pbr('tex/medieval_blocks_02'),C=pbr('tex/castle_brick_07');this.bx(M,0,0,13,1,13,0,F-.45);this.bx(M,0,0,10,1,10,0,F+.05);this.bx(C,0,0,7,1,7,0,F+.55);
  for(const[a,b]of[[5.2,5.2],[-5.2,5.2],[5.2,-5.2],[-5.2,-5.2]]){this.bx(C,a,b,1.5,2.2,1.5,0,F+.2);this.put('gothic_statue',a,b,Math.atan2(a,b),.95,0,{y:F+2.35});this.cyl(a,b,.7,F+2.4,F+4.1)}
  const w=[[13,9,.4],[-13,8,1.2],[12,-11,2],[-11,-13,.2]];for(const[a,b,r]of w){this.bx(C,a,b,5.5,2.4,.8,r,F-.3);this.bx(C,a+Math.cos(r)*2.2,b-Math.sin(r)*2.2,1.2,3.6,1.2,r,F-.3)}
  this.crates(9,14,F);this.crates(-14,2,F);this.crates(15,-3,F);this.relic=V(0,F+1.6,0)}
 crates(x,z,y){const r=rng(x*31+z*7|0);for(let i=0;i<3;i++){const a=r()*6.28,px=x+Math.cos(a)*1.4*i*.7,pz=z+Math.sin(a)*1.4*i*.7,s=1.5+r()*.4,Y=y??this.h(px,pz);this.put('wooden_crate_02',px,pz,a,s,0,{y:Y});this.box(px,pz,.6*s,.27*s,a,Y-.5,Y+.52*s)}const Y=y??this.h(x+1.6,z-1.2);this.put('Barrel_01',x+1.6,z-1.2,0,1.15,0,{y:Y});this.cyl(x+1.6,z-1.2,.36,Y-.5,Y+1.02);this.put('Barrel_01',x+2.3,z-.6,1,1.15,0,{y:Y});this.cyl(x+2.3,z-.6,.36,Y-.5,Y+1.02)}
 house(x,z,w,d,h,rot,o={}){const M=pbr(o.m??'tex/castle_wall_slates'),t=.5,c=Math.cos(rot),s=Math.sin(rot),y=this.h(x,z)-.6;const at=(lx,lz)=>[x+lx*c+lz*s,z-lx*s+lz*c];const W=(lx,lz,sx,sz,H=h,y0=0)=>{const[a,b]=at(lx,lz);this.bx(M,a,b,sx,H+(y0?0:.6),sz,rot,y+y0+(y0?.6:0))};
  const dr=1.1;W(-(w/4+dr/2),d/2,w/2-dr,t);W(w/4+dr/2,d/2,w/2-dr,t);W(0,d/2,dr*2,t,h-2.7,2.7);W(-(w/4+dr/2),-d/2,w/2-dr,t,o.ruin?h*.5:h);W(w/4+dr/2,-d/2,w/2-dr,t);W(-w/2,0,t,d);
  W(w/2,-d/4-.7,t,d/2-1.4);W(w/2,d/4+.7,t,d/2-1.4);W(w/2,0,t,2.8,1);W(w/2,0,t,2.8,h-2.5,2.5);
  if(!o.ruin){const [a,b]=at(0,0);this.bx(pbr('tex/weathered_planks'),a,b,w+.2,.25,d+.2,rot,y+.6+h,{uv:.5});const rh=d*.36,L=Math.hypot(d/2+.5,rh),an=Math.atan2(rh,d/2+.5);for(const sg of[1,-1]){const g=new THREE.BoxGeometry(w+1,.18,L);const u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)*.35,p.getZ(i)*.35);g.applyMatrix4(new THREE.Matrix4().makeRotationX(sg*an).setPosition(0,y+.85+h+rh/2,sg*(d/4+.25)));g.applyMatrix4(new THREE.Matrix4().makeTranslation(-0,0,0));g.applyMatrix4(new THREE.Matrix4().makeRotationY(rot).setPosition(x,0,z));const mt=pbr('tex/grey_roof_tiles');(this.bxs.get(mt)??this.bxs.set(mt,[]).get(mt)).push(g)}
   for(const sx of[1,-1]){const sh=new THREE.BufferGeometry();const X=sx*(w/2-.1),Y=y+.85+h;sh.setAttribute('position',new THREE.Float32BufferAttribute([X,Y,-d/2,X,Y,d/2,X,Y+rh*.95,0],3));sh.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,d*.33,0,d*.16,rh*.33],2));sh.setIndex(sx>0?[0,2,1]:[0,1,2]);sh.computeVertexNormals();sh.applyMatrix4(new THREE.Matrix4().makeRotationY(rot).setPosition(x,0,z));this.bxs.get(M).push(sh)}
   this.box(x,z,w/2,d/4,rot,y+.8+h,y+.85+h+rh*.62)}}
 village(){const X=84,Z=58;this.house(X-12,Z-8,9,7,3.6,.2);this.house(X+11,Z-11,8,7,4.2,-.5,{m:'tex/castle_brick_07'});this.house(X+13,Z+9,10,7,3.6,1.9);this.house(X-9,Z+13,8,8,4.4,2.8,{ruin:1,m:'tex/castle_brick_07'});this.house(X+1,Z+22,7,6,3.4,3.3,{ruin:1});
  this.put('stone_fire_pit',X,Z,0,2);this.cyl(X,Z,1.3,0,this.h(X,Z)+.75);this.fire=[V(X,this.h(X,Z)+.5,Z)];this.crates(X-4,Z-14);this.crates(X+5,Z+14);this.crates(X-17,Z+3);
  for(const[a,b,r]of[[-22,-14,.3],[20,-1,1.5],[-3,-22,.1],[-20,18,2.2]])this.bx(pbr('tex/castle_wall_slates'),X+a,Z+b,7,1.9,.7,r)}
 checkpoint(){const X=78,Z=-78,C=pbr('tex/concrete_wall_008');for(const[a,b,r]of[[-6,-4,.3],[5,6,1.9],[12,-9,2.6]]){const y=this.put('covered_car',X+a,Z+b,r,1.05);this.box(X+a,Z+b,.95,2.3,r,y-1,y+1.35)}
  for(let i=0;i<16;i++){const a=i/16*6.283+.1,r=i%2?17:12,px=X+Math.cos(a)*r,pz=Z+Math.sin(a)*r;if(i%5==4)continue;const y=this.put('concrete_road_barrier_02',px,pz,-a+Math.PI/2,1.5);this.box(px,pz,1.2,.32,-a+Math.PI/2,y-1,y+1.6)}
  const by=this.h(X-14,Z+13);this.bx(C,X-14,Z+13,9,3.6,.5,.4);this.bx(C,X-17,Z+8,.5,3.6,9,.4);this.bx(C,X+14,Z+12,8,5,6,-.3);this.bx(C,X+9.2,Z+13.4,2.2,2.2,3,-.3);this.bx(C,X+11,Z+13,3,3.6,3,-.3);this.bx(pbr('tex/blue_metal_plate'),X+15,Z-14,2.5,2.7,6.2,.5,undefined,{uv:.4});this.bx(pbr('tex/blue_metal_plate',{color:0xd06a3a}),X-15,Z-12,2.5,2.7,6.2,1.7,undefined,{uv:.4});
  for(const[a,b]of[[0,-12],[-9,5],[8,-2],[2,13]]){const y=this.put('old_military_crate',X+a,Z+b,a,1.4);this.box(X+a,Z+b,1.25,.65,a,y-.5,y+.5)}this.crates(X+4,Z-3)}
 shrine(){const X=-72,Z=-82,M=pbr('tex/castle_brick_07');for(let i=0;i<8;i++){const a=i/8*6.283,px=X+Math.cos(a)*13,pz=Z+Math.sin(a)*13;this.bx(M,px,pz,1.7,1.9,1.7,-a);const y=this.h(px,pz)+1.25;this.put('gothic_statue',px,pz,-a-Math.PI/2,1.25,0,{y});this.cyl(px,pz,.8,y,y+2.2)}
  this.bx(pbr('tex/medieval_blocks_02'),X,Z,8,1,8,.4);this.bx(M,X,Z,3,1.4,3,.4,this.h(X,Z)+.3);this.put('stone_fire_pit',X,Z,0,1.6,0,{y:this.h(X,Z)+1.7});(this.fire??=[]).push(V(X,this.h(X,Z)+2.1,Z));
  for(const[a,b,r]of[[8,3,.7],[-6,8,2],[3,-9,1.2],[-9,-5,.2]])this.bx(M,X+a,Z+b,4.5,1.6,.9,r)}
 rock(m,x,z,ry,s,r,h,sink=.2){const y=this.put(m,x,z,ry,s,-sink*h);if(r)this.cyl(x,z,r,y-3,y+h*(1-sink)*.9)}
 canyon(){const r=rng(5);for(let i=0;i<9;i++){const z=84+i*6.4,s=i%2?1:-1,x=-Math.sin(z*.06)*6+s*(17+r()*4);const sc=.8+r()*.5;this.put('namaqualand_cliff_02',x,z,s>0?-Math.PI/2+r()*.4:Math.PI/2+r()*.4,sc,-1.5);this.box(x+s*1.5,z,2.2*sc,8*sc,r()*.1,-5,this.h(x,z)+4.4*sc)}
  for(let i=0;i<9;i++){const z=80+r()*52,x=(r()-.5)*18-Math.sin(z*.06)*6;const s=1+r()*1.1;this.rock('namaqualand_boulder_02',x,z,r()*6,s,1*s,.9*s,.1)}}
 // 엄폐물: 넓은 들판과 길목에 고르게. 낮은 벽(서서 쏨) / 높은 벽(완전히 숨음)을 섞는다
 cover(){const r=rng(77),W=pbr('tex/castle_wall_slates'),B=pbr('tex/castle_brick_07'),M=pbr('tex/medieval_blocks_02'),P=pbr('tex/weathered_planks');this.cv=[];const pads=[[34,30],[-38,-34],[34,-40],[-36,44],[110,22],[-18,-112],[-58,2],[30,112]];
  for(let i=0;i<4000&&this.cv.length<46;i++){const a=r()*6.283,d=34+Math.sqrt(r())*104,x=Math.cos(a)*d,z=Math.sin(a)*d;if(this.slope(x,z)>.42||this.h(x,z)<.1||roadD(x,z)<3.6||SPOT.slice(1).some(s=>Math.hypot(x-s.x,z-s.z)<s.r-2)||(z>74&&Math.abs(x)<32&&r()<.6)||pads.some(p=>Math.hypot(p[0]-x,p[1]-z)<9)||this.cv.some(c=>Math.hypot(c[0]-x,c[1]-z)<16))continue;
   const n=this.cv.length,k=n%6,q=r()*6.283,c=Math.cos(q),s=Math.sin(q),at=(lx,lz)=>[x+lx*c+lz*s,z-lx*s+lz*c];const w=(m,lx,lz,sx,sy,sz)=>{const[X,Z]=at(lx,lz);const y=this.h(X,Z);this.bx(m,X,Z,sx,sy+.9,sz,q,y-.9)};this.cv.push([x,z,k]);
   if(k===0){w(B,0,-3,6.4,2.9,.6);w(B,-3,-.3,.6,2.1,5);w(B,3,-1.9,.6,1.3,2.2);w(B,1.4,2.6,2.6,1.15,.6)}
   else if(k===1){w(W,-2,0,5,1.25,.65);w(W,3.2,2.2,3.4,1.25,.65);w(W,1.2,-3.2,3,2.3,.65)}
   else if(k===2){for(const[u,v,h]of[[-2.6,-2.6,3.4],[2.6,-2.6,2.2],[-2.6,2.6,1.4],[2.6,2.6,3.8]])w(M,u,v,1.15,h,1.15);w(M,0,-2.6,4,.95,.5);w(M,2.6,0,.5,.95,4)}
   else if(k===3){const y=this.h(x,z);this.crates(x,z);const[X,Z]=at(-2.8,1.6);w(P,-2.8,1.6,.28,2,4.4);w(P,.6,-2.6,4.2,1.35,.28)}
   else if(k===4){for(const[u,v]of[[-1.7,0],[1.7,.25],[3.9,2.1]]){const[X,Z]=at(u,v);const y=this.put('concrete_road_barrier_02',X,Z,q,1.5);this.box(X,Z,1.2,.32,q,y-1,y+1.6)}w(W,-3.4,2.2,.65,2.2,3.6)}
   else{w(B,-2.7,0,.6,3.1,5.6);w(B,2.7,0,.6,3.1,5.6);w(B,-1.9,-2.7,2.2,3.1,.6);w(B,1.9,-2.7,2.2,3.1,.6);w(M,0,.4,1.6,1.1,.6)}}}
 scatter(){const r=rng(11);const ok=(x,z,m)=>Math.hypot(x,z)>38+m&&roadD(x,z)>4+m&&!SPOT.slice(1).some(s=>Math.hypot(x-s.x,z-s.z)<s.r-3)&&Math.hypot(x-LAKE.x,z-LAKE.z)>LAKE.r&&!(z>72&&Math.abs(x)<34)&&!this.cv.some(c=>Math.hypot(x-c[0],z-c[1])<6+m);
  let n=0;for(let i=0;i<900&&n<46;i++){const x=(r()-.5)*280,z=(r()-.5)*280;if(Math.hypot(x,z)>146||!ok(x,z,2))continue;n++;const k=r();if(k<.45){const s=1.6+r()*1.8;this.rock('namaqualand_boulder_02',x,z,r()*6,s,1.05*s,.9*s)}else if(k<.62){const s=.9+r()*.6;this.put('rock_face_01',x,z,r()*6,s,-1);this.cyl(x,z,2.7*s,-9,this.h(x,z)+3.4*s)}else if(k<.9){const j=1+(r()*6|0),s=1.3+r()*1.5;this.put('rock_moss_set_01/rock_moss_set_01_rock0'+j,x,z,r()*6,s,-.15*s);this.cyl(x,z,.85*s,-9,this.h(x,z)+.75*s)}else{const s=2+r();const a=r()*3;this.put('dead_tree_trunk',x,z,a,s);this.box(x,z,1.5*s,.14*s,a,this.h(x,z)-1,this.h(x,z)+.28*s)}}
  for(let i=0;i<34;i++){const a=i/34*6.283+r()*.1,R2=R+4+r()*9,x=Math.cos(a)*R2,z=Math.sin(a)*R2;this.put('namaqualand_cliff_02',x,z,-a-Math.PI/2+(r()-.5)*.7,1.3+r()*1.1,-5,{far:1})}
  this.tp=[];n=0;for(let i=0;i<5000&&n<330;i++){const x=(r()-.5)*400,z=(r()-.5)*400,d=Math.hypot(x,z);if(d>178||(d<148&&!ok(x,z,3))||this.h(x,z)<0)continue;const f=fbm(x*.017+9,z*.017+4,3)+(Math.hypot(x+72,z+82)<48?.3:0);if(f<r()*.4-.08&&d<148)continue;if(this.slope(x,z)>(d<148?.6:.8))continue;if(this.tp.some(t=>Math.hypot(t[0]-x,t[1]-z)<3.6))continue;n++;const s=.75+r()*.65;this.tp.push([x,z,s,r()*6.28]);if(d<150)this.cyl(x,z,.34*s,this.h(x,z)-1,this.h(x,z)+11*s,{tree:1})}
  for(let i=0;i<520;i++){const x=(r()-.5)*290,z=(r()-.5)*290;if(!ok(x,z,-1)||this.slope(x,z)>.7||Math.hypot(x,z)>150)continue;const k=r();if(k<.6)this.put('fern_02/fern_02_'+'abcd'[r()*4|0],x,z,r()*6,1.1+r()*.9);else this.put('shrub_03/shrub_03_'+'abcd'[r()*4|0],x,z,r()*6,1.6+r()*1.4)}
  for(const[x,z]of[[34,30],[-38,-34],[34,-40],[-36,44],[110,22],[-18,-112],[-58,2],[30,112]]){const y=this.h(x,z);this.pads.push({p:V(x,y,z),d:V(-x,0,-z).normalize()})}
  for(const[x,z]of[[14,14],[-14,-14],[84,50],[72,66],[78,-70],[90,-84],[-72,-73],[-62,-90],[0,104],[-4,126],[-58,30],[-104,-20],[108,-12],[-40,90],[26,-104],[46,20],[-46,-12]])this.packs.push({p:V(x,this.floor(x,z,99),z),t:0,big:Math.hypot(x,z)<25||[84,78,-72].includes(x)});
  // 엄폐물 두 개 중 하나꼴로 옆에 힐팩
  this.cv.forEach(([x,z,k],i)=>{if(i%2)return;let X=x,Z=z;for(let j=0;j<12;j++){const a=j*.9,d=j?3+j*.25:0,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;if(this.floor(u,v,99)-this.h(u,v)<.1&&!this.near(u,v,1).some(c=>c.r===undefined&&Math.hypot(u-c.x,v-c.z)<1.3)){X=u;Z=v;break}}if(this.packs.every(p=>Math.hypot(p.p.x-X,p.p.z-Z)>11))this.packs.push({p:V(X,this.h(X,Z),Z),t:0,big:false})})}
 async flush(){const merge=(await import('three/addons/utils/BufferGeometryUtils.js')).mergeGeometries;
  for(const[m,g]of this.bxs){const t=new THREE.Mesh(merge(g.map(a=>{if(!a.index)return a;return a.toNonIndexed()})),m);t.castShadow=t.receiveShadow=true;this.scene.add(t)}
  await Promise.all(Object.entries(this.items).map(async([k,L])=>{const far=k.endsWith('#');k=k.replace('#','');const[a,b]=k.split('/');const g=await model(a);const ms=[];g.traverse(m=>{if(m.isMesh&&(!b||m.name===b||m.name===a+'_'+b||(m.name.startsWith((b.startsWith(a)?'':a+'_')+b+'_')&&/_\d$/.test(m.name)&&m.name.length-((b.startsWith(a)?'':a+'_')+b).length===2)))ms.push(m)});if(!ms.length)console.warn('모델 조각 없음',k);
   // 구역별로 나눠 화면 밖은 그리지 않음
   const cell={};for(const M of L){const e=M.elements,c=L.length>12?Math.floor(e[12]/75)+','+Math.floor(e[14]/75):'0';(cell[c]??=[]).push(M)}
   for(const c in cell)for(const m of ms){const I=new THREE.InstancedMesh(m.geometry,m.material,cell[c].length);cell[c].forEach((M,i)=>I.setMatrixAt(i,b?M:M.clone().multiply(m.matrixWorld)));I.castShadow=!far&&!/fern|shrub/.test(k);I.receiveShadow=true;I.computeBoundingSphere();this.scene.add(I)}}))}
 trees(){const P=[],U=[],Nn=[],I=[];const r=rng(3);const H=13;const tw=[[.30,.21,.64,.60],[.62,.17,.98,.59]]; // 가지 텍스처 영역(u0,v0,u1,v1)
  const quad=(o,dir,up,len,w,uv)=>{const s=dir.clone().cross(up).normalize().multiplyScalar(w/2),b=P.length/3,e=o.clone().addScaledVector(dir,len);const n=up.clone().multiplyScalar(.8).add(V(o.x,0,o.z).add(dir).normalize().multiplyScalar(.5)).normalize();for(const[p,u,v]of[[o.clone().sub(s),uv[0],uv[3]],[o.clone().add(s),uv[2],uv[3]],[e.clone().add(s),uv[2],uv[1]],[e.clone().sub(s),uv[0],uv[1]]]){P.push(p.x,p.y,p.z);U.push(u,1-(1-v));Nn.push(n.x,n.y,n.z)}I.push(b,b+1,b+2,b,b+2,b+3)};
  tw.forEach(a=>{a[1]=1-a[1]-.0;a[3]=1-a[3]});tw[0]=[.30,.40,.64,.79];tw[1]=[.62,.42,.98,.84];
  for(let y=1.7;y<H-.2;y+=.34){const f=(y-1.7)/(H-1.7),L=(1-f)**.85*3.1+.35;const n=Math.round(4+(1-f)*3);for(let i=0;i<n;i++){const a=i/n*6.283+y*2.4+r()*.5,dr=-.32+f*.75+r()*.12;const d=V(Math.cos(a),dr,Math.sin(a)).normalize(),up=V(-d.x*d.y,1-d.y*d.y,-d.z*d.y).normalize();const l=L*(.75+r()*.4);const uv=tw[r()*2|0];quad(V(d.x*.05,y,d.z*.05),d,up,l,l*.85,uv);const sd=d.clone().cross(up);quad(V(d.x*l*.15,y,d.z*l*.15),d.clone().addScaledVector(up,-.18).normalize(),up.clone().multiplyScalar(.5).add(sd.multiplyScalar(i%2?.8:-.8)).normalize(),l*.85,l*.6,uv)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setIndex(I);
  const tg=new THREE.CylinderGeometry(.03,.27,H,9,1).translate(0,H/2-.1,0);const u=tg.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*2,u.getY(i)*7);
  const lm=pbr('env/fir_twig',{alpha:.38,noR:1,roughness:.85,metalness:0,color:0xb9c79a}),bm=pbr('env/fir_bark',{noR:1,roughness:.95,metalness:0});this.sway={value:0};lm.onBeforeCompile=s=>{s.uniforms.tm=this.sway;s.vertexShader='uniform float tm;\n'+s.vertexShader.replace('#include <project_vertex>',`{float w=length(transformed.xz)*.045;transformed.x+=sin(tm*1.6+instanceMatrix[3].x+transformed.y)*w;transformed.y+=sin(tm*2.3+instanceMatrix[3].z+transformed.x*2.)*w*.6;}\n#include <project_vertex>`);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);')};
  const cell={};for(const t of this.tp)(cell[Math.floor(t[0]/60)+','+Math.floor(t[1]/60)]??=[]).push(t);
  for(const c in cell)for(const[G,m]of[[g,lm],[tg,bm]]){const X=new THREE.InstancedMesh(G,m,cell[c].length);cell[c].forEach((t,i)=>X.setMatrixAt(i,new THREE.Matrix4().compose(V(t[0],this.h(t[0],t[1])-.1,t[1]),new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t[3])*.04,t[3],Math.cos(t[3])*.04)),V(t[2],t[2]*(.9+(t[3]%1)*.3),t[2]))));X.castShadow=X.receiveShadow=true;X.computeBoundingSphere();this.scene.add(X)}}
 grass(mul){const P=[],U=[],Nn=[],I=[];const uv=[[.03,.88,.17,.985],[.2,.745,.5,.885],[.58,.755,.76,.855],[.24,.885,.46,.985],[.56,.875,.74,.985]];for(let i=0;i<3;i++){const a=i*1.05,c=Math.cos(a)*.62,s=Math.sin(a)*.62,b=P.length/3,q=uv[(i*2+1)%5];P.push(-c,-.04,-s,c,-.04,s,c,.62,s,-c,.62,-s);U.push(q[0],q[3],q[2],q[3],q[2],q[1],q[0],q[1]);for(let k=0;k<4;k++)Nn.push(0,1,0);I.push(b,b+1,b+2,b,b+2,b+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setIndex(I);
  const m=pbr('env/grass',{alpha:.3,noR:1,roughness:.9,metalness:0,color:0xd9d6a0});m.normalMap=null;m.onBeforeCompile=s=>{s.uniforms.tm=this.sway;s.vertexShader='uniform float tm;varying float vH;\n'+s.vertexShader.replace('#include <project_vertex>',`vH=position.y;{vec3 ip=instanceMatrix[3].xyz;float w=max(position.y,0.)*.22;transformed.x+=(sin(tm*2.+ip.x*.4+ip.z*.3)+sin(tm*3.7+ip.x))*w*.6;float f=smoothstep(58.,40.,distance(ip,cameraPosition));transformed*=f;}\n#include <project_vertex>`);s.fragmentShader='varying float vH;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=.6+vH*1.1;').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);')};
  const r=rng(21),cs=20;this.gc=[];for(let i=-8;i<8;i++)for(let j=-8;j<8;j++){const L=[];for(let k=0;k<Math.round(210*mul);k++){const x=(i+r())*cs,z=(j+r())*cs;const w=r();if(Math.hypot(x,z)>R+4||this.h(x,z)<-.5||this.slope(x,z)>.75||roadD(x,z)<2.4+w*1.5||Math.hypot(x,z)<31)continue;const s=.7+w*.9;L.push(new THREE.Matrix4().compose(V(x,this.h(x,z),z),new THREE.Quaternion().setFromAxisAngle(V(0,1,0),r()*6.28),V(s,s*(.7+r()*.6),s)))}if(!L.length)continue;const X=new THREE.InstancedMesh(g,m,L.length);L.forEach((q,n)=>X.setMatrixAt(n,q));X.receiveShadow=true;X.computeBoundingSphere();X.visible=false;this.scene.add(X);this.gc.push([X,(i+.5)*cs,(j+.5)*cs])}}
 // ---- 봇 길찾기용 격자
 nav(){const C=this.navC=3,M=this.navM=Math.floor(2*R/C);this.ng=new Uint8Array(M*M);for(let j=0;j<M;j++)for(let i=0;i<M;i++){const x=(i+.5)*C-R,z=(j+.5)*C-R;let b=Math.hypot(x,z)>R-5||this.slope(x,z)>.95||this.h(x,z)<-2.2;if(!b){const y=this.h(x,z);for(const c of this.near(x,z,1)){if(c.ramp||c.y1<y+.62||c.y0>y+1.7)continue;const dx=x-c.x,dz=z-c.z;if(c.r!==undefined?Math.hypot(dx,dz)<c.r+.9:(Math.abs(dx*c.c-dz*c.s)<c.hx+.9&&Math.abs(dx*c.s+dz*c.c)<c.hz+.9)){b=true;break}}}this.ng[j*M+i]=b?1:0}}
 path(a,b){const C=this.navC,M=this.navM,ix=p=>[clamp((p.x+R)/C|0,0,M-1),clamp((p.z+R)/C|0,0,M-1)];const fr=([i,j])=>{if(!this.ng[j*M+i])return[i,j];for(let r=1;r<5;r++)for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){const I=i+x,J=j+y;if(I>=0&&J>=0&&I<M&&J<M&&!this.ng[J*M+I])return[I,J]}return[i,j]};const s=fr(ix(a)),e=fr(ix(b)),E=e[1]*M+e[0],S0=s[1]*M+s[0];const g=new Map([[S0,0]]),from=new Map(),open=[[0,S0]],done=new Set();const hh=k=>Math.hypot(k%M-e[0],(k/M|0)-e[1]);let it=0,best=S0,bh=hh(S0);
  while(open.length&&it++<2600){const k=open.shift()[1];if(k===E){best=k;break}if(done.has(k))continue;done.add(k);const H=hh(k);if(H<bh){bh=H;best=k}const i=k%M,j=k/M|0;for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){if(!x&&!y)continue;const I=i+x,J=j+y;if(I<0||J<0||I>=M||J>=M||this.ng[J*M+I])continue;if(x&&y&&(this.ng[j*M+I]||this.ng[J*M+i]))continue;const q=J*M+I,c=g.get(k)+Math.hypot(x,y);if(c<(g.get(q)??1e9)){g.set(q,c);from.set(q,k);const f=c+hh(q);let lo=0,hi=open.length;while(lo<hi){const m=lo+hi>>1;open[m][0]<f?lo=m+1:hi=m}open.splice(lo,0,[f,q])}}}
  const o=[];let k=best;while(k!==undefined&&k!==S0){o.push(V((k%M+.5)*C-R,0,((k/M|0)+.5)*C-R));k=from.get(k)}return o.reverse()}
 spawn(av=[]){let b=null,bs=-1;for(let i=0;i<40;i++){const a=Math.random()*6.283,d=42+Math.random()*92,x=Math.cos(a)*d,z=Math.sin(a)*d;const M=this.navM,C=this.navC;if(this.ng[((z+R)/C|0)*M+((x+R)/C|0)]||this.h(x,z)<0||this.slope(x,z)>.6)continue;const s=Math.min(70,...av.map(p=>Math.hypot(p.x-x,p.z-z)));if(s>bs){bs=s;b=V(x,this.h(x,z)+.1,z)}if(s>=70)break}return b??V(60,this.h(60,0)+1,0)}
 update(dt,cam,t){this.wt.offset.set(t*.012,t*.007);this.sway.value=t;for(const[m,x,z]of this.gc)m.visible=Math.hypot(cam.x-x,cam.z-z)<70}
}
