// 들어가서 싸우는 건물(성채·집·예배당·벙커·망루·선착장)과 호수·폭포·깃발
import * as THREE from 'three';
import {V,rand,clamp,lerp,sstep} from './util.js';
import {World,LAKE} from './world.js';
import {FX} from './fx.js';
import {pbr} from './assets.js';
import {play} from './audio.js';
const TRIM=new THREE.Color(1.75,1.55,1.3);
const M={get brick(){return pbr('tex/castle_brick_07')},get block(){return pbr('tex/castle_brick_07',{color:TRIM})},get slate(){return pbr('tex/castle_wall_slates')},get plank(){return pbr('tex/weathered_planks')},get roof(){return pbr('tex/grey_roof_tiles')},get conc(){return pbr('tex/concrete_wall_008')},get plas(){return pbr('env/modular_fort_01_plaster_1')},get cob(){return pbr('tex/grassy_cobblestone')},get beam(){return pbr('tex/weathered_planks',{color:0x6b4a30})}};
const WP=World.prototype;
Object.assign(WP,{
 _push(mat,g){g.brk=this.cur;((this.bxs??=new Map()).get(mat)??this.bxs.set(mat,[]).get(mat)).push(g)},
 // 건물 자리인가 (나무·풀·엄폐물이 안에 생기지 않게)
 inB(x,z,m=0){return(this.lifts??[]).some(L=>Math.hypot(x-L.x,z-L.z)<L.r+m)},
 // 건물 좌표계: lx=옆, lz=앞. b(재질, x, z, 바닥높이, 가로, 높이, 세로)
 site(x,z,y,rot=0){const c=Math.cos(rot),s=Math.sin(rot),W=this;const at=(lx,lz)=>[x+lx*c+lz*s,z-lx*s+lz*c];const S={x,z,y,rot,at,
  b(m,lx,lz,y0,sx,sy,sz,o={}){const[a,b]=at(lx,lz);W.bx(m,a,b,sx,sy,sz,rot+(o.r??0),y+y0,o)},
  // 문·창이 뚫린 벽. ax: 'x'면 x축을 따라, op: [중심, 폭, 아래, 위]
  wall(m,ax,fix,a0,a1,y0,y1,th,op=[],o={}){op=[...op].sort((p,q)=>p[0]-q[0]);let u=a0;const pc=(p,q,l,h)=>{if(q-p<.02||h-l<.02)return;const f=()=>ax==='x'?S.b(m,(p+q)/2,fix,l,q-p,h-l,th):S.b(m,fix,(p+q)/2,l,th,h-l,q-p);o.brk?W.brk(o.brk[0],o.brk[1],f,o.brk[2]):f()};for(const[c,w,l,h]of op){if(l>0){const[p,q]=ax==='x'?at(c,fix):at(fix,c),e=ax==='x'?at(c,fix+1):at(fix+1,c);(W.wins??=[]).push({x:p,z:q,nx:e[0]-p,nz:e[1]-q,y:y+y0+l,h:h-l,w,sill:l})}pc(u,c-w/2,y0,y1);pc(c-w/2,c+w/2,y0,y0+l);pc(c-w/2,c+w/2,y0+h,y1);u=c+w/2}pc(u,a1,y0,y1)},
  // 계단: 보이는 것은 디딤판, 부딪히는 것은 비탈
  stair(m,lx,lz,w,len,y0,y1,dir,o={}){const n=Math.ceil((y1-y0)/.29),x90=o.ax==='x';for(let i=0;i<n;i++){const t=(i+.5)/n-.5,q=t*len*dir,h=(i+1)/n*(y1-y0),bt=o.open?Math.max(0,h-.34):0;S.b(m,lx+(x90?q:0),lz+(x90?0:q),y0+bt,x90?len/n+.02:w,h-bt,x90?w:len/n+.02,{nc:1,uv:.5})}const[a,b]=at(lx,lz);W.box(a,b,w/2,len/2,rot+(x90?Math.PI/2:0),y+(o.open?y0-.05:y0-.3),y+y1,{ramp:dir>0?[y+y0,y+y1]:[y+y1,y+y0],nm:1,...(o.open?{thin:.5}:{})})},
  cyl(m,lx,lz,r,y0,y1,seg=18,r2=r){const[a,b]=at(lx,lz),g=new THREE.CylinderGeometry(r2,r,y1-y0,seg,1);const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*r*2.1,u.getY(i)*(y1-y0)*.33);g.translate(a,y+(y0+y1)/2,b);W._push(m,g);W.cyl(a,b,r,y+y0,y+y1)},
  cone(m,lx,lz,r,y0,h,seg=18,t=0){const[a,b]=at(lx,lz),g=new THREE.ConeGeometry(r,h,seg,1);const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*r*2.2,u.getY(i)*h*.4);g.rotateY(rot+t).translate(a,y+y0+h/2,b);W._push(m,g);W.cyl(a,b,r*.5,y+y0,y+y0+h*.45)},
  // 맞배지붕
  gable(m,wm,lx,lz,w,d,y0,rise){const L=Math.hypot(d/2+.5,rise),an=Math.atan2(rise,d/2+.5),[X,Z]=at(lx,lz);for(const sg of[1,-1]){const g=new THREE.BoxGeometry(w+1,.18,L),u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)*.35,p.getZ(i)*.35);g.applyMatrix4(new THREE.Matrix4().makeRotationX(sg*an).setPosition(0,y+y0+rise/2,sg*(d/4+.25)));g.applyMatrix4(new THREE.Matrix4().makeRotationY(rot).setPosition(X,0,Z));W._push(m,g)}
   for(const sx of[1,-1])for(const f of[0,1]){const g=new THREE.BufferGeometry(),Q=sx*(w/2-.02-f*.3),Y=y+y0;g.setAttribute('position',new THREE.Float32BufferAttribute([Q,Y,-d/2,Q,Y,d/2,Q,Y+rise*.97,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,d*.33,0,d*.16,rise*.33],2));g.setIndex((sx>0)!==!!f?[0,2,1]:[0,1,2]);g.computeVertexNormals();g.applyMatrix4(new THREE.Matrix4().makeRotationY(rot).setPosition(X,0,Z));W._push(wm,g)}
   for(let i=0;i<4;i++)W.box(X,Z,w/2+.4,(d/2+.4)*(1-i/4.4),rot,y+y0+i*rise/4+(i?0:.05),y+y0+(i+.72)*rise/4,{nm:1})},
  merl(m,ax,fix,a0,a1,y0,th=.5){S.b(m,ax==='x'?(a0+a1)/2:fix,ax==='x'?fix:(a0+a1)/2,y0,ax==='x'?a1-a0:th,.62,ax==='x'?th:a1-a0);const n=Math.max(1,Math.round((a1-a0)/2));for(let i=0;i<n;i++){const q=a0+(i+.5)*(a1-a0)/n;S.b(m,ax==='x'?q:fix,ax==='x'?fix:q,y0+.62,ax==='x'?1.05:th,.75,ax==='x'?th:1.05)}},
  torch(lx,lz,y0){const[a,b]=at(lx,lz);(W.torch??=[]).push(V(a,y+y0,b));S.b(M.beam,lx,lz,y0-.6,.09,.6,.09,{nc:1})},
  flag(lx,lz,y0,w,h,o={}){const[a,b]=at(lx,lz);(W.flags??=[]).push({p:V(a,y+y0,b),r:rot+(o.r??0),w,h,pole:o.pole})},
  pack(lx,lz,y0,big){const[a,b]=at(lx,lz);(W.pk2??=[]).push({p:V(a,y+y0,b),t:0,big:!!big})},
  // 층 정보: 봇이 계단으로 오르내리게
  lift(r,lv){(W.lifts??=[]).push({x,z,r,lv:lv.map(([h,...p])=>({y:y+h,p:p.map(q=>{const[a,b]=at(q[0],q[1]);return V(a,y+q[2],b)})}))})}};return S},
 // ================= 성채 본관: 1층 대전당, 2층 회랑(성벽과 다리로 이어짐), 옥상, 큰 탑
 keep(){const F=5,S=this.site(0,0,F),H=9.5,h1=5.7,h2=10.5,B=M.brick,C=M.block,P=M.plank;
  S.b(C,0,0,-1,20.4,1.12,20.4);const gate=[0,3.6,0,4.3];
  S.wall(B,'x',H,-H,H,0,h1-.4,1,[gate,[-6,.9,1.5,3.7],[6,.9,1.5,3.7]]);S.wall(B,'x',-H,-H,H,0,h1-.4,1,[gate,[-6,.9,1.5,3.7],[6,.9,1.5,3.7]]);
  S.wall(B,'z',H,-H+.5,H-.5,0,h1-.4,1,[[5,.9,1.5,3.7],[0,2.8,0,3.5],[-5,.9,1.5,3.7]]);S.wall(B,'z',-H,-H+.5,H-.5,0,h1-.4,1,[[7.4,.9,1.5,3.7]]);
  for(const s of[1,-1])for(const q of[-2.3,2.3])S.b(C,q,s*(H+.15),0,.9,4.9,1.4);for(const s of[1,-1])S.b(C,0,s*(H+.15),4.3,5.5,.7,1.4,{nc:1});
  // 2층 바닥 (계단 구멍 + 가운데 뚫린 난간)
  const sl=(m,x0,x1,z0,z1,y0,t=.4)=>S.b(m,(x0+x1)/2,(z0+z1)/2,y0,x1-x0,t,z1-z0,{uv:.45,col:{nm:1}});const y1=h1-.4;
  sl(P,-H,-6.2,3.4,H,y1);sl(P,-H,-6.2,-H,-5.6,y1);sl(P,-6.2,-2.9,-H,H,y1);sl(P,2.9,H,-H,H,y1);sl(P,-2.9,2.9,2.9,H,y1);sl(P,-2.9,2.9,-H,-2.9,y1);
  for(const s of[1,-1]){S.b(C,0,s*2.95,h1,6.2,.85,.25);S.b(C,s*2.95,0,h1,.25,.85,5.7)}S.b(C,-6.15,-1.1,h1,.22,.85,9);S.b(C,-7.7,3.45,h1,3,.85,.22);
  S.stair(C,-7.75,0,2.3,11.2,.1,h1,-1);
  for(const[a,b]of[[4.4,4.4],[-4.4,4.4],[4.4,-4.4],[-4.4,-4.4]]){S.b(C,a,b,0,1.1,h1-.4,1.1);S.b(C,a,b,0,1.6,.5,1.6,{nc:1});S.b(C,a,b,h1-1,1.7,.6,1.7,{nc:1});S.b(C,a,b,h1,.9,h2-h1-.4,.9);S.torch(a+(a>0?-.75:.75),b,2.7);S.flag(a,b+(b>0?-.6:.6),4.7,1.1,2.9)}
  S.b(C,0,0,0,3.4,.45,3.4);S.b(B,0,0,.45,2,.55,2);this.relic=V(0,F+1.6,0);
  // 2층 벽
  const w2=[[0,2.8,0,3.3],[-5.6,1.8,.95,3],[5.6,1.8,.95,3]];S.wall(B,'x',H,-H,H,h1,h2-.4,.9,w2);S.wall(B,'x',-H,-H,H,h1,h2-.4,.9,w2);S.wall(B,'z',H,-H+.4,H-.4,h1,h2-.4,.9,[[6.8,1.4,.95,3],[-7,1.4,.95,3]]);S.wall(B,'z',-H,-H+.4,H-.4,h1,h2-.4,.9,[[0,1.8,.95,3],[6,1.8,.95,3],[-6.8,1.4,.95,3]]);
  // 옥상 (동쪽 계단)
  const y2=h2-.4;S.stair(C,7.75,0,2.3,11.2,h1,h2,1);sl(C,-H-.6,6.2,-H-.6,H+.6,y2);sl(C,6.2,H+.6,5.6,H+.6,y2);sl(C,6.2,H+.6,-H-.6,-3.4,y2);S.b(C,6.15,1.1,h2,.25,.85,9);S.b(C,7.7,-3.45,h2,3,.85,.25);
  for(const s of[1,-1]){S.merl(B,'x',s*(H+.35),-H+1.4,H-1.4,h2);S.merl(B,'z',s*(H+.35),-H+1.4,H-1.4,h2)}
  // 모서리 작은 탑, 큰 탑
  for(const[a,b]of[[H,H],[-H,H],[H,-H],[-H,-H]]){S.cyl(B,a,b,1.75,-1,14.4);S.cyl(C,a,b,2.05,13.7,14.6);S.cone(M.roof,a,b,2.5,14.6,5.4)}
  S.b(B,-4.4,-4.4,h2,6.4,12.5,6.4);S.b(C,-4.4,-4.4,h2+11.6,7.4,1.1,7.4);for(const s of[1,-1]){S.merl(B,'x',-4.4+s*3.4,-7.9,-.9,h2+12.7);S.merl(B,'z',-4.4+s*3.4,-7.9,-.9,h2+12.7)}S.cone(M.roof,-4.4,-4.4,4.3,h2+12.7,9.5,4,Math.PI/4);S.flag(-4.4,-4.4,h2+25.6,3.4,1.7,{pole:4});
  for(const[a,b]of[[H,H],[-H,H],[H,-H]])S.flag(a,b,21.6,1.8,.9,{pole:2});
  for(let i=0;i<3;i++){S.b(M.slate,-4.4,-1.18,h2+3+i*3,.7,1.5,.1,{nc:1});S.b(M.slate,-1.18,-4.4,h2+3+i*3,.1,1.5,.7,{nc:1})}
  // 성벽으로 건너가는 다리
  for(const s of[1,-1]){const z0=H+.45,z1=17.95,L=z1-z0,m=(z0+z1)/2;const n=14;for(let i=0;i<n;i++){const t=(i+.5)/n;S.b(P,0,s*(z0+t*L),h1-.18+t*1.4,2.9,.16,L/n*.94,{nc:1,uv:.5})}for(const q of[-1.5,1.5])for(let i=0;i<5;i++){const t=(i+.5)/5;S.b(M.beam,q,s*(z0+t*L),h1+t*1.4,.12,.95,.12,{nc:1});S.b(M.beam,q,s*(z0+t*L),h1+.85+t*1.4,.1,.1,L/5+.05,{nc:1})}this.box(0,s*m,1.5,L/2,0,F+h1-.5,F+h1+1.4,{ramp:s>0?[F+h1,F+h1+1.4]:[F+h1+1.4,F+h1],nm:1});for(const q of[-1.5,1.5])S.b(C,q,s*(H+4.2),0,.55,h1+.35,.7)}
  for(const s of[1,-1])for(const q of[-3.6,3.6]){this.brk('stone',190,()=>{S.b(C,q,s*(H+1.6),0,1.3,1.1,1.3);this.put('gothic_statue',q,s*(H+1.6),s>0?0:Math.PI,1.05,0,{y:F+1.1});this.cyl(q,s*(H+1.6),.7,F+1,F+3)});S.torch(q*.62,s*(H+1.05),3.1)}
  for(const s of[1,-1])for(const q of[-6,6])S.flag(q,s*(H+.52),9.2,1.7,3.6,{r:s>0?0:Math.PI});
  S.pack(5,-7,h1,1);S.pack(4,6,h2,1);S.pack(-3,7,.12);S.lift(H,[[h1,[-7.75,6.9,.1],[-7.75,-6.6,h1]],[h2,[7.75,-6.6,h1],[7.75,6.7,h2]]]);
  this.brk('wood',45,()=>{S.b(M.plank,4.6,.2,.12,1.2,.9,3.4,{uv:.7})});this.brk('wood',45,()=>{S.b(M.plank,-3.6,-6.8,.12,3.2,.9,1.1,{uv:.7})})},
 // ================= 2층 집: 1층 벽을 네 군데 부수면 위층이 통째로 무너진다
 inn(x,z,w,d,rot,o={}){const y=this.h(x,z),S=this.site(x,z,y,rot),hs=this.hn=(this.hn??0)+1,W=w/2,D=d/2,h1=3.5,h2=6.5,m=M[o.m??'slate'],k=['stone',115,{hs}];
  S.b(M.cob,0,0,-1.2,w+.5,1.3,d+.5,{col:{nm:1}});const dr=o.dr??-W+4.2;S.wall(m,'x',D,-W,W,.1,h1-.3,.45,[[dr,2.7,0,2.9],[dr+4,1.7,.9,2.3]],{brk:k});S.wall(m,'x',-D,-W,W,.1,h1-.3,.45,[[W-2.3,2.7,0,2.9],[-.8,1.5,.9,2.3]],{brk:k});S.wall(m,'z',W,-D+.2,D-.2,.1,h1-.3,.45,[[0,1.9,.9,2.3]],{brk:k});S.wall(m,'z',-W,-D+.2,D-.2,.1,h1-.3,.45,[[D-1.3,1,1,2.3]],{brk:k});
  this.brk('wood',520,()=>{const P=M.plank,sx=-W+1.35,L=6.2,z0=D-.75;const sl=(x0,x1,a,b)=>S.b(P,(x0+x1)/2,(a+b)/2,h1-.28,x1-x0,.28,b-a,{uv:.5,col:{nm:1}});S.stair(P,sx,z0-L/2,1.7,L,.1,h1,-1,{open:1});const hz0=z0-L,hz1=z0-1.9;sl(-W+2.25,W+.3,-D-.3,D+.3);sl(-W-.3,-W+2.25,-D-.3,hz0);sl(-W-.3,-W+2.25,hz1,D+.3);S.b(M.beam,-W+2.3,(hz0+hz1)/2+.3,h1,.1,.9,hz1-hz0-.6);
   const pl=M.plas,bd=o.bal??2;S.wall(pl,'x',D+.1,-W-.1,W+.1,h1,h2,.26,[[bd,2.6,0,2.55],[-W+2.6,1.4,.85,2.1]]);S.wall(pl,'x',-D-.1,-W-.1,W+.1,h1,h2,.26,[[-1.6,1.5,.85,2.1],[W-2,1.5,.85,2.1]]);S.wall(pl,'z',W+.1,-D,D,h1,h2,.26,[[-1.6,1.4,.85,2.1],[1.6,1.4,.85,2.1]]);S.wall(pl,'z',-W-.1,-D,D,h1,h2,.26,[[0,1.5,.85,2.1]]);
   // 바깥 나무 뼈대
   const t=.16,bm=M.beam;for(const s of[1,-1]){for(const q of[-W-.1,-W/2+.35,W+.1])S.b(bm,q,s*(D+.22),h1,t,h2-h1,t,{nc:1});for(const q of[h1,h2-.16])S.b(bm,0,s*(D+.24),q,w+.4,.17,t,{nc:1});for(const q of[-D-.1,0+.0,D+.1])S.b(bm,s*(W+.22),q===0?.0:q,q===0?h2-.75:h1,t,q===0?.7:h2-h1,t,{nc:1});for(const q of[h1,h2-.16])S.b(bm,s*(W+.24),0,q,t,.17,d+.4,{nc:1})}
   // 발코니
   S.b(P,bd,D+1.1,h1-.28,3.8,.28,1.9,{uv:.5,col:{nm:1}});S.b(bm,bd,D+2,h1,3.8,.9,.12);for(const s of[1,-1]){S.b(bm,bd+s*1.85,D+1.2,h1,.12,.9,1.7);S.b(bm,bd+s*1.7,D+1.85,.0,.18,h1-.28,.18)}
   S.gable(M.roof,pl,0,0,w+.4,d+.5,h2,d*.36)},{hs,roof:1});
  S.torch(dr+1.75,D+.32,2.3);if(o.pack!==0)S.pack(W-1.6,-D+1.8,h1);this.brk('wood',35,()=>S.b(M.plank,W-1.6,D-1.9,.1,1.5,.85,1.1,{uv:.8}));S.lift(Math.max(W,D),[[h1,[-W+1.35,D-.55,.1],[-W+1.35,-D+.75,h1]]])},
 // ================= 예배당: 높은 외칸, 2층 성가대석, 종탑
 chapel(x,z,rot){const y=this.h(x,z),S=this.site(x,z,y,rot),W=6,D=10,hh=7.2,B=M.brick,C=M.block;S.b(C,0,0,-1.2,2*W+.8,1.32,2*D+.8,{col:{nm:1}});
  S.wall(B,'x',D,-W,W,.1,hh,.7,[[0,3.2,0,4]]);S.wall(B,'x',-D,-W,W,.1,hh,.7,[[0,2.2,2.4,6],[-4.2,2.7,0,3]]);for(const s of[1,-1])S.wall(B,'z',s*W,-D+.35,D-.35,.1,hh,.7,[[-6,1.2,2,5.2],[-2,1.2,2,5.2],[2,s>0?2.7:1.2,s>0?0:2,s>0?3:5.2],[6,1.2,2,5.2]]);
  for(const s of[1,-1])for(const q of[-4,0,4])S.b(C,s*(W+.55),q,-.5,.6,5.4,.9);for(const s of[1,-1])for(const q of[-4.5,-.5]){S.b(C,s*3.3,q,0,.8,hh,.8);S.torch(s*2.75,q,2.6)}
  // 성가대석
  S.b(M.plank,1.1,7.1,3.6,9.1,.3,5.1,{uv:.5,col:{nm:1}});S.b(M.beam,1.1,4.6,3.9,9.1,.9,.14);S.stair(M.plank,-4.75,5.3,1.7,7.4,.1,3.9,1,{open:1});S.b(M.plank,-4.55,9.3,3.6,2.3,.3,.7,{col:{nm:1}});
  S.b(C,0,-7.4,0,5,.5,3.4);S.b(C,0,-7.8,.5,2.4,1,1.1);this.brk('stone',150,()=>{const[a,b]=S.at(0,-8.9);this.put('gothic_statue',a,b,rot,1.2,0,{y:y+.1});this.cyl(a,b,.6,y,y+2.1)});for(const s of[1,-1])for(let i=0;i<3;i++)this.brk('wood',30,()=>S.b(M.plank,s*1.75,-3.6+i*2.2,.1,1.9,.75,.6,{uv:.8}));
  S.pack(3.8,7.6,3.9,1);
  const S2=this.site(x,z,y,rot+Math.PI/2);S2.gable(M.roof,B,0,0,2*D+.3,2*W+.6,hh,4.6);
  for(const s of[1,-1]){S.b(B,s*2.1,D+1.9,-1,.9,15,3.4)}S.b(B,0,D+1.9,4.1,3.4,9.9,3.4);S.b(C,0,D+1.9,14,5.8,.6,4.4);for(const s of[1,-1])for(const q of[.3,3.5])S.b(C,s*2.4,D+q,14.6,.6,2.4,.6);S.cone(M.roof,0,D+1.9,3.9,17,8,4,Math.PI/4);S.flag(-2.2,D+3.66,12.6,1.5,3.6);S.flag(2.2,D+3.66,12.6,1.5,3.6);S.lift(11,[[3.9,[-4.75,1.2,.1],[-4.75,9.2,3.9]]])},
 // ================= 콘크리트 벙커: 방 둘, 총구멍, 걸어 올라가는 옥상
 bunker(x,z,rot){const y=this.h(x,z),S=this.site(x,z,y,rot),C=M.conc,W=7,D=5,h=3.4;S.b(C,0,0,-1.2,2*W+.4,1.3,2*D+.4,{col:{nm:1}});S.wall(C,'x',D,-W,W,.1,h,.6,[[-4,2.7,0,3],[2.6,4,1.1,2.35]]);S.wall(C,'x',-D,-W,W,.1,h,.6,[[4,2.7,0,3],[-3,4,1.1,2.35]]);S.wall(C,'z',W,-D+.3,D-.3,.1,h,.6,[[0,3.6,1.1,2.35]]);S.wall(C,'z',-W,-D+.3,D-.3,.1,h,.6,[[-1.4,3.4,1.1,2.35]]);S.wall(C,'z',.4,-D+.3,D-.3,.1,h,.4,[[-.6,2.8,0,2.9]]);
  S.b(C,0,0,h,2*W+1,.4,2*D+1,{col:{nm:1}});S.wall(C,'x',D+.3,-W-.5,W+.5,h+.4,h+1.3,.35,[[3,2.4,0,.9]]);S.wall(C,'x',-D-.3,-W-.5,W+.5,h+.4,h+1.3,.35);S.wall(C,'z',-W-.3,-D,D,h+.4,h+1.3,.35);S.wall(C,'z',W+.3,-D,D,h+.4,h+1.3,.35,[[2.8,2.6,0,.9]]);S.stair(C,W+1.7,-1.4,2.3,8.2,0,h+.4,1);S.b(C,W+1.7,3.5,h,2.3,.4,1.7,{col:{nm:1}});
  S.b(M.conc,-4.6,-3.4,.1,2.6,.9,1);this.brk('wood',45,()=>S.b(M.plank,3.8,1.6,.1,1.3,1.1,1.3,{uv:.7}));S.pack(-5.6,2.6,.1,1);S.pack(-4,0,h+.4);S.lift(8.5,[[h+.4,[W+1.7,-6.2,0],[W+1.7,3.4,h+.4]]])},
 // ================= 망루: 3층 높이의 저격 자리
 watch(x,z,rot){const y=this.h(x,z),S=this.site(x,z,y,rot),W=3.6,B=M.slate,h1=4.2,h2=8.2,P=M.plank;S.b(M.cob,0,0,-1.6,8,1.7,8,{col:{nm:1}});S.wall(B,'x',W,-W,W,.1,h1-.3,.55,[[.6,2.7,0,3]]);S.wall(B,'x',-W,-W,W,.1,h1-.3,.55,[[-.4,2.7,0,3]]);for(const s of[1,-1])S.wall(B,'z',s*W,-W+.27,W-.27,.1,h1-.3,.55,[[0,.8,1.3,2.8]]);
  const sl=(x0,x1,a,b,q)=>S.b(P,(x0+x1)/2,(a+b)/2,q-.3,x1-x0,.3,b-a,{uv:.5,col:{nm:1}});sl(-W+1.85,W,-W,W,h1);sl(-W,-W+1.85,-W,-2.5,h1);sl(-W,-W+1.85,1.6,W,h1);S.stair(P,-W+1.1,.1,1.4,5.2,.1,h1,-1,{open:1});
  S.wall(B,'x',W,-W,W,h1,h2-.3,.45,[[0,2,.95,2.8]]);S.wall(B,'x',-W,-W,W,h1,h2-.3,.45,[[0,2,.95,2.8]]);for(const s of[1,-1])S.wall(B,'z',s*W,-W+.2,W-.2,h1,h2-.3,.45,[[0,1.6,.95,2.8]]);sl(-W-.5,W-1.85,-W-.5,W+.5,h2);sl(W-1.85,W+.5,2.5,W+.5,h2);sl(W-1.85,W+.5,-W-.5,-1.6,h2);S.stair(P,W-1.1,-.1,1.4,5.2,h1,h2,1,{open:1});S.b(M.beam,W-1.9,.4,h2,.1,.9,4);
  for(const s of[1,-1]){S.merl(B,'x',s*(W+.3),-W-.5,W+.5,h2,.35);S.merl(B,'z',s*(W+.3),-W-.1,W+.1,h2,.35);for(const q of[1,-1])S.b(M.beam,s*(W+.25),q*(W+.25),h2,.3,3.6,.3)}S.cone(M.roof,0,0,6.6,h2+3.5,3.6,4,Math.PI/4);S.flag(0,0,h2+9.4,2.2,1.1,{pole:2.4});S.torch(2.6,W+.4,2.5);S.pack(0,0,h2);
  S.lift(5,[[h1,[-W+1.1,2.9,.1],[-W+1.1,-2.9,h1]],[h2,[W-1.1,-2.9,h1],[W-1.1,2.9,h2]]])},
 // ================= 선착장과 물 위의 뱃집
 pier(){const z=32;let x0=LAKE.x+20;while(this.h(x0,z)<LAKE.y+.75&&x0<-30)x0+=.5;const T=LAKE.y+.85,P=M.plank,S=this.site(0,0,0),x1=-82;for(let x=x0+1.2;x>x1;x-=.62)S.b(P,x,z,T-.14,.56,.14,2.9,{nc:1,uv:.6});this.box((x0+1.2+x1)/2,z,(x0+1.2-x1)/2,1.45,0,T-.3,T,{nm:1});for(let x=x0-3;x>x1;x-=5)for(const s of[1,-1]){const b=this.h(x,z+s*1.5);S.b(M.beam,x,z+s*1.5,b-.5,.24,T-b+1.3,.24)}
  const c=x1-3.6;S.b(P,c,z,T-.2,8.4,.2,9.4,{uv:.5,col:{nm:1}});for(const a of[-3.9,3.9])for(const b of[-4.3,0,4.3]){const g=this.h(c+a,z+b);S.b(M.beam,c+a,z+b,g-.5,.26,T-g+3.8,.26)}const B=this.site(c,z,T,Math.PI/2);B.wall(P,'z',4.3,-3.9,3.9,0,3,.16,[[-1,1.8,.9,2.2]],{brk:['wood',70]});B.wall(P,'z',-4.3,-3.9,3.9,0,3,.16,[[1,1.8,.9,2.2]],{brk:['wood',70]});B.wall(P,'x',-3.9,-4.2,4.2,0,3,.16,[[0,3,0,2.8]],{brk:['wood',70]});B.gable(M.roof,P,0,0,9.6,8.8,3.3,2.6);B.pack(0,1,0,1);B.torch(2,3.95,2.2);this.crates(c+1.6,z-2.8,T)},
 // ================= 호수
 water(){const G=96,sz=128,g=new THREE.PlaneGeometry(sz,sz,G,G).rotateX(-Math.PI/2),p=g.attributes.position,dp=new Float32Array(p.count);for(let i=0;i<p.count;i++)dp[i]=LAKE.y-this.h(clamp(p.getX(i)+LAKE.x,-225,225),p.getZ(i)+LAKE.z);const ix=[];const I=g.index.array;for(let i=0;i<I.length;i+=3)if(Math.max(dp[I[i]],dp[I[i+1]],dp[I[i+2]])>-.4)ix.push(I[i],I[i+1],I[i+2]);g.setIndex(ix);g.setAttribute('dep',new THREE.BufferAttribute(dp,1));
  this.rp=[...Array(12)].map(()=>new THREE.Vector4(0,0,-99,0));this.rpi=0;this.wtm={value:0};const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.05,metalness:0,transparent:true,envMapIntensity:1.5});
  m.onBeforeCompile=s=>{s.uniforms.tm=this.wtm;s.uniforms.rp={value:this.rp};s.vertexShader='attribute float dep;varying float vD;varying vec3 vW;uniform float tm;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvD=dep;vW=(modelMatrix*vec4(position,1.)).xyz;transformed.y+=(sin(vW.x*.5+tm*1.1)+sin(vW.z*.63-tm*.9))*.035*smoothstep(.1,1.2,dep);');
   s.fragmentShader=`varying float vD;varying vec3 vW;uniform float tm;uniform vec4 rp[12];float fo;
    float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+vec2(1.,1.)),f.x),f.y);}
    float wv(vec2 p){mat2 r=mat2(.8,.6,-.6,.8);float a=ns(p*.55+vec2(tm*.32,tm*.14))*.55;p=r*p;a+=ns(p*1.25-vec2(tm*.4,-tm*.22))*.3;p=r*p;a+=ns(p*2.9+vec2(tm*.5,tm*.63))*.13;p=r*p;a+=ns(p*6.3-vec2(tm*.9,tm*.4))*.05;return a;}
    \n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float dd=max(vD,0.);fo=0.;float e1=ns(vW.xz*2.2+vec2(tm*.25,0.)),e2=ns(vW.xz*7.+vec2(0.,tm*.4));fo+=smoothstep(.5+.16*sin(tm*1.1+e1*5.),0.,vD)*smoothstep(.25,.75,e1*.6+e2*.55);
     for(int i=0;i<12;i++){float t=tm-rp[i].z;if(t<2.6&&t>0.){float d=distance(vW.xz,rp[i].xy),R=t*2.6*sqrt(rp[i].w)+.2;fo+=exp(-abs(d-R)*7.)*(1.-t/2.6)*.75*min(rp[i].w,1.4)*(.45+.55*e2);}}
     vec3 wc=mix(vec3(.11,.24,.22),vec3(.012,.05,.07),smoothstep(.1,2.6,dd));diffuseColor.rgb=mix(wc,vec3(.86,.93,.95),clamp(fo,0.,1.));diffuseColor.a=clamp(smoothstep(-.02,.25,vD)*mix(.5,.94,smoothstep(.1,1.7,dd))+fo,0.,1.);`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.045,.7,clamp(fo,0.,1.));')
    .replace('#include <normal_fragment_maps>',`{float L=length(vViewPosition),k=.09,am=mix(1.,.28,smoothstep(8.,70.,L));vec2 q=vW.xz;float a=wv(q),b=wv(q+vec2(k,0.)),c=wv(q+vec2(0.,k));vec2 gr=vec2(b-a,c-a)/k*.34*am;for(int i=0;i<12;i++){float t=tm-rp[i].z;if(t<2.6&&t>0.){vec2 dl=q-rp[i].xy;float d=length(dl)+.001,R=t*2.6*sqrt(rp[i].w);gr+=dl/d*sin((d-R)*9.)*exp(-abs(d-R)*1.9)*(1.-t/2.6)*.5*rp[i].w;}}normal=normalize((viewMatrix*vec4(normalize(vec3(-gr.x,1.,-gr.y)),0.)).xyz);}`)};
  const w=new THREE.Mesh(g,m);w.position.set(LAKE.x,LAKE.y,LAKE.z);w.receiveShadow=true;w.renderOrder=2;this.scene.add(w);this.falls0()},
 ripple(x,z,k=1){this.rp[this.rpi=(this.rpi+1)%12].set(x,z,this.wtm.value,k)},
 // 물 깊이 (0이면 물 밖). y를 주면 그 높이에서 잠긴 정도
 wet(x,z,y){const dx=x-LAKE.x,dz=z-LAKE.z;if(dx*dx+dz*dz>3800)return 0;const h=this.h(x,z);if(h>=LAKE.y)return 0;return Math.max(0,LAKE.y-Math.max(h,y??h))},
 // 산에서 호수로 흘러내리는 물줄기: 지형을 따라간다
 falls0(){const P=[],U=[],I=[],n=70,x0=-186,x1=-121;this.mist=[];let py=null;for(let i=0;i<=n;i++){const t=i/n,x=lerp(x0,x1,t),z=20+Math.sin(t*5)*4,w=lerp(3,6.5,t);for(let k=0;k<=4;k++){const q=z+(k/4-.5)*w*2;const y=Math.max(LAKE.y-.1,Math.max(this.h(x,q),this.h(x,z)+.1)+.32-Math.abs(k-2)*.12);P.push(x,y,q);U.push(k/4,t*12)}const y=this.h(x,z);if(py!==null&&(py-y>1.25)&&i%4===0)this.mist.push([V(x,Math.max(y,LAKE.y)+.4,z),w]);py=y;if(i<n)for(let k=0;k<4;k++){const a=i*5+k;I.push(a,a+1,a+5,a+1,a+6,a+5)}}this.mist.push([V(x1-3,LAKE.y+.2,20),6]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.25,transparent:true,depthWrite:false,side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.tm=this.wtm;s.vertexShader='varying vec2 vU;varying vec3 vN2;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvU=uv;vN2=normal;');s.fragmentShader=`varying vec2 vU;varying vec3 vN2;uniform float tm;float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+vec2(1.,1.)),f.x),f.y);}\n`+s.fragmentShader.replace('#include <color_fragment>',`float st=1.-abs(vN2.y);float a=ns(vec2(vU.x*14.,vU.y*2.2-tm*2.6)),b=ns(vec2(vU.x*34.,vU.y*4.-tm*4.2));float f=smoothstep(.35,.85,a*.65+b*.5+st*.45);diffuseColor.rgb=mix(vec3(.10,.20,.22),vec3(.88,.94,.97),f);diffuseColor.a=smoothstep(0.,.16,vU.x+a*.05)*smoothstep(1.,.84,vU.x-a*.05)*mix(.62,.96,f);`)};const w=new THREE.Mesh(g,m);w.renderOrder=1;this.scene.add(w)},
 // 깃발과 휘장
 cloth(){if(!this.flags)return;const c=document.createElement('canvas');c.width=128;c.height=192;const x=c.getContext('2d');x.fillStyle='#7c1420';x.fillRect(0,0,128,192);for(let i=0;i<900;i++){x.fillStyle=`rgba(${Math.random()<.5?'0,0,0':'255,190,150'},.05)`;x.fillRect(Math.random()*128,Math.random()*192,Math.random()*26,1)}x.strokeStyle='#d9a94e';x.lineWidth=6;x.strokeRect(7,7,114,178);x.lineWidth=5;x.beginPath();x.moveTo(64,46);x.lineTo(92,96);x.lineTo(64,146);x.lineTo(36,96);x.closePath();x.stroke();x.fillStyle='#d9a94e';x.beginPath();x.moveTo(64,70);x.lineTo(78,96);x.lineTo(64,122);x.lineTo(50,96);x.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  const mk=pole=>{const m=new THREE.MeshStandardMaterial({map:t,roughness:.85,side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.tm=this.sway;s.vertexShader='uniform float tm;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\n{vec3 o=modelMatrix[3].xyz;float k=${pole?'uv.x':'(1.-uv.y)'};float a=tm*${pole?'5.5':'1.7'}+o.x*.7+o.z*.4;transformed.z+=(sin(a-k*${pole?'7.':'3.'})*.16+sin(a*1.7-k*4.)*.05)*k${pole?'*1.6':''};}`)};m.customProgramCacheKey=()=>'cl'+pole;return m};const A=mk(0),B=mk(1),bm=M.beam;
  for(const f of this.flags){const g=new THREE.PlaneGeometry(f.w,f.h,f.pole?10:2,f.pole?2:8);const m=new THREE.Mesh(g,f.pole?B:A);m.position.copy(f.p);if(f.pole)m.translateX(f.w/2);else m.position.y-=f.h/2;m.rotation.y=f.r;m.castShadow=!!f.pole;this.scene.add(m);if(f.pole){const q=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,f.pole+f.h,8),bm);q.position.copy(f.p).y+=f.h/2-(f.pole+f.h)/2;this.scene.add(q)}}
  // 성 위를 도는 새
  const n=22,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.3,-.9,0,.1,0,0,.25,0,0,-.3,0,0,.25,.9,0,.1],3));const bmat=new THREE.MeshBasicMaterial({color:0x0c0a08,side:THREE.DoubleSide});bmat.onBeforeCompile=s=>{s.uniforms.tm=this.sway;s.vertexShader='uniform float tm;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y+=abs(position.x)*sin(tm*8.+float(gl_InstanceID)*2.1)*.55;')};this.birds=new THREE.InstancedMesh(g,bmat,n);this.birds.frustumCulled=false;this.scene.add(this.birds)},
 deco(dt,cam,t,fx){this.wtm.value=t;if(this.birds){const m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=V(1,1,1);for(let i=0;i<this.birds.count;i++){const g=i%3,a=t*(.16+g*.03)*(g===1?-1:1)+i*.5+g*2,r=24+g*16+Math.sin(i*3.1+t*.2)*5;q.setFromEuler(new THREE.Euler(0,-a+(g===1?Math.PI:0),.25));this.birds.setMatrixAt(i,m.compose(V(Math.cos(a)*r,36+g*7+Math.sin(t*.5+i)*2.5,Math.sin(a)*r),q,s))}this.birds.instanceMatrix.needsUpdate=true}
  if(!fx)return;for(const p of this.torch??[]){const d=cam.distanceToSquared(p);if(d>1500||Math.random()>.4)continue;fx.A.add({p:p.clone().add(V(rand(-.05,.05),rand(.05),rand(-.05,.05))),v:V(rand(-.1,.1),rand(.6,1.3),rand(-.1,.1)),l:rand(.3,.5),s:.2,s1:.03,c:0xffc060,c1:0xff3a00,k:1,a:.8,m:2.4})}
  for(const[p,w]of this.mist??[])if(Math.random()<.3&&cam.distanceToSquared(p)<13000)fx.S.add({p:p.clone().add(V(rand(-1.5,1.5),rand(.6),rand(-w,w)*.8)),v:V(rand(.2,1.6),rand(.6,2),rand(-.4,.4)),l:rand(1.4,2.6),s:1.1,s1:4,c:0xdfe8ec,c1:0xeef4f6,a:.22,k:1})}
});
// 계단 길찾기: 층이 다르면 계단 지점을 이어 붙인다
const path0=WP.path;WP.path=function(a,b){const lv=p=>{for(const L of this.lifts??[]){if(Math.hypot(p.x-L.x,p.z-L.z)>L.r*1.45)continue;let n=0;for(const q of L.lv)if(p.y>q.y-.9)n++;if(n)return[L,n]}return null};const A=lv(a),B=lv(b);if(!A&&!B)return path0.call(this,a,b);if(A&&B&&A[0]===B[0]){const o=[];if(A[1]<B[1])for(let i=A[1];i<B[1];i++)o.push(...A[0].lv[i].p);else for(let i=A[1]-1;i>=B[1];i--)o.push(...[...A[0].lv[i].p].reverse());return[...o.map(q=>q.clone()),V(b.x,b.y,b.z)]}
 let o=[],s=a;if(A){for(let i=A[1]-1;i>=0;i--)o.push(...[...A[0].lv[i].p].reverse());s=o[o.length-1]}if(B){const u=[];for(let i=0;i<B[1];i++)u.push(...B[0].lv[i].p);return[...o,...path0.call(this,s,u[0]),...u,V(b.x,b.y,b.z)].map(q=>q.clone())}return[...o.map(q=>q.clone()),...path0.call(this,s,b)]};
// ================= 첨벙
Object.assign(FX.prototype,{
 splash(x,z,k=1){const w=this.w,p=V(x,LAKE.y+.05,z);w.ripple(x,z,Math.min(2.2,.5+k));const far=this.cam?this.cam.position.distanceTo(p):0;if(far>90)return;play(k>.75?'splash':'wade',p,clamp(k,.35,1.5));const n=(10+k*34)*this.q|0;for(let i=0;i<n;i++){const a=rand(6.283),r=rand(.1,.45)*(1+k*.5),out=rand(.6,2.6)*(.5+k*.6);this.S.add({p:V(x+Math.cos(a)*r,p.y,z+Math.sin(a)*r),v:V(Math.cos(a)*out,rand(1.6,5.4)*(.45+k*.55),Math.sin(a)*out),l:rand(.45,.95),s:rand(.05,.12)*(.8+k*.4),s1:.03,c:0xeaf4f6,c1:0xbfd4da,a:.85,g:11})}
  for(let i=0;i<4+k*8;i++){const a=rand(6.283);this.S.add({p:V(x+Math.cos(a)*.3*k,p.y+rand(.2),z+Math.sin(a)*.3*k),v:V(Math.cos(a)*rand(.4,1.4)*k,rand(.8,2.6)*k,Math.sin(a)*rand(.4,1.4)*k),l:rand(.5,1),s:.25*k+.1,s1:.95*k+.3,c:0xe6f0f3,c1:0xf2f7f8,a:.34,k:1,g:3})}}
});
// 폭발이나 총알이 물에 닿으면 물기둥
const bm=FX.prototype.boom,im=FX.prototype.impact;
FX.prototype.boom=function(p,r=4,c,o){bm.call(this,p,r,c,o);if(this.w?.wet&&p.y<LAKE.y+r*.45&&this.w.wet(p.x,p.z)>.15){this.splash(p.x,p.z,clamp(r*.42,.8,2.6));this.w.ripple(p.x,p.z,2.2)}};
FX.prototype.impact=function(p,n,h){if(h!=='flesh'&&p.y<LAKE.y-.05&&this.w?.wet?.(p.x,p.z)>.1){this.splash(p.x,p.z,.28);return}im.call(this,p,n,h)};
