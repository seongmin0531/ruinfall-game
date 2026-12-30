// 부서지는 맵: 벽·상자·집·나무·바위가 폭발에 깨지고 땅이 파인다.
// 무엇이 부서질지는 방장만 정하고, 결과(번호 목록)를 모두에게 보낸다. 시간이 지나면 다시 세워진다.
import * as THREE from 'three';
import {V,rand,clamp,sstep,noise} from './util.js';
import {World} from './world.js';
import {FX} from './fx.js';
import {tex} from './assets.js';
import {play} from './audio.js';
const N=257,S=460,ST=S/(N-1),BACK=50;
const COL={stone:[0xe0d8c8,0xb8ae9c],brick:[0xd0c2ae,0xa89a86],wood:[0xc09058,0x8a6238],conc:[0xe2e0da,0xbcb8b0],metal:[0x8d9398,0x5a6066],rock:[0xc8c2b6,0x9c968a],tree:[0x6b4a2c,0x4a3420]};
const Z0=new THREE.Matrix4().makeScale(0,0,0);
Object.assign(World.prototype,{
 // fn 안에서 만든 충돌체와 모형을 한 덩어리로 묶는다
 brk(kind,hp,fn,o={}){const b={i:this.br.length,kind,hp,mx:hp,cols:[],inst:[],geo:[],off:false,back:0,...o};this.br.push(b);const c=this.cur;this.cur=b;fn(b);this.cur=c;return b},
 _cells(c,f){for(let i=Math.floor((c.x-c.rad)/8);i<=Math.floor((c.x+c.rad)/8);i++)for(let j=Math.floor((c.z-c.rad)/8);j<=Math.floor((c.z+c.rad)/8);j++)f(i*4096+j)},
 // 방장: 폭발이 닿은 것 고르기. 돌려주는 값이 있으면 모두에게 알린다
 hurt(p,r,k=1){const ids=[],seen=new Set();for(const c of this.near(p.x,p.z,r+1)){const b=c.b;if(!b||b.off||seen.has(b))continue;const y=clamp(p.y,c.y0,c.y1);let dx=p.x-c.x,dz=p.z-c.z,d;if(c.r!==undefined)d=Math.max(0,Math.hypot(dx,dz)-c.r);else{const lx=dx*c.c-dz*c.s,lz=dx*c.s+dz*c.c;d=Math.hypot(Math.max(0,Math.abs(lx)-c.hx),Math.max(0,Math.abs(lz)-c.hz))}d=Math.hypot(d,p.y-y);if(d>r)continue;seen.add(b);b.hp-=30*r*k*(1-.55*d/r);if(b.hp<=0)ids.push(b.i)}
  for(const i of[...ids]){const b=this.br[i];if(b.hs===undefined)continue;const L=this.br.filter(q=>q.hs===b.hs);const roof=L.find(q=>q.roof);if(roof&&!roof.off&&!ids.includes(roof.i)&&L.filter(q=>!q.roof&&(q.off||ids.includes(q.i))).length>=3)ids.push(roof.i)}
  let cr=null;if(r>=3.4&&Math.abs(p.y-this.h(p.x,p.z))<1.6&&!this.near(p.x,p.z,r+1.5).some(c=>!c.b&&!c.tree&&Math.hypot(c.x-p.x,c.z-p.z)<(c.r??Math.hypot(c.hx,c.hz))+r*.8)&&!this.pads.some(q=>Math.hypot(q.p.x-p.x,q.p.z-p.z)<r+2)&&this.H0[0]!==undefined&&this.h(p.x,p.z)>-.6)cr=[(this.cn=(this.cn??0)+1),+p.x.toFixed(1),+p.z.toFixed(1),+(r*.95).toFixed(1),+Math.min(.85,r*.14).toFixed(2)];
  return ids.length||cr?{k:'b',b:ids,c:cr,p:[+p.x.toFixed(1),+p.y.toFixed(1),+p.z.toFixed(1)]}:null},
 smash(i,fx,p,t){const b=this.br[i];if(!b||b.off)return;b.off=true;b.back=t+BACK+(i%7);b.hp=0;for(const c of b.cols)this._cells(c,k=>{const g=this.grid.get(k);const n=g?.indexOf(c)??-1;if(n>=0)g.splice(n,1)});
  if(fx)fx.shatter(b,p);for(const[I,n]of b.inst){I.setMatrixAt(n,Z0);I.instanceMatrix.needsUpdate=true}for(const q of b.geo){const a=q.m.geometry.attributes.position;q.sv??=a.array.slice(q.o*3,(q.o+q.n)*3);const x=q.sv[0],y=q.sv[1]-50,z=q.sv[2];for(let k=0;k<q.n;k++)a.setXYZ(q.o+k,x,y,z);a.needsUpdate=true}},
 mend(i,fx){const b=this.br[i];if(!b||!b.off)return;b.off=false;b.hp=b.mx;for(const c of b.cols)this._cells(c,k=>(this.grid.get(k)??this.grid.set(k,[]).get(k)).push(c));for(const[I,n,M]of b.inst){I.setMatrixAt(n,M);I.instanceMatrix.needsUpdate=true}for(const q of b.geo){const a=q.m.geometry.attributes.position;a.array.set(q.sv,q.o*3);a.needsUpdate=true}
  if(fx&&b.cols[0]){const c=b.cols[0],q=V(c.x,this.h(c.x,c.z)+.4,c.z);if(!fx.cam||fx.cam.position.distanceTo(q)<60){fx.smoke(q,5,{r:1,s:.5,s1:1.8,a:.35,c:0x8a7d6c,c1:0xb8ac98});fx.burst(q,14,{c:0xffd890,g:-2,sp:2.5,l:.9,s:.04})}}},
 // 땅 파임: 원본 높이 + 구덩이 목록으로 그 구역만 다시 계산 (순서와 무관하게 모두 같은 결과)
 grade(x,z,r){const R=r*1.45,g=this.terr.geometry,P=g.attributes.position,Q=g.attributes.splat,Nn=g.attributes.normal;const a=v=>clamp(Math.floor((v+S/2)/ST),1,N-2);const i0=a(x-R),i1=a(x+R)+1,j0=a(z-R),j1=a(z+R)+1;const L=this.crs.filter(c=>Math.hypot(c[1]-x,c[2]-z)<R+c[3]*1.45+3);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*N+i,X=i*ST-S/2,Z=j*ST-S/2;let d=0,m=0;for(const c of L){const q=Math.hypot(X-c[1],Z-c[2])/c[3];if(q<1){d-=c[4]*(1-q*q);m=Math.max(m,1-q*.5)}else if(q<1.4)d+=c[4]*.28*Math.sin((q-1)/.4*Math.PI)}d=clamp(d,-1.15,.35);this.H[k]=this.H0[k]+d;P.setY(k,this.H[k]);Q.setY(k,Math.max(this.sp0[k*4+1],m))}
  for(let j=j0-1;j<=j1+1;j++)for(let i=i0-1;i<=i1+1;i++){if(i<1||j<1||i>N-2||j>N-2)continue;const k=j*N+i,ex=this.H[k-1]-this.H[k+1],ez=this.H[k-N]-this.H[k+N],l=Math.hypot(ex,2*ST,ez);Nn.setXYZ(k,ex/l,2*ST/l,ez/l)}P.needsUpdate=Q.needsUpdate=Nn.needsUpdate=true;
  for(const[X,cx,cz]of this.gc??[]){if(Math.abs(cx-x)>10+R||Math.abs(cz-z)>10+R)continue;const A=X.instanceMatrix.array,O=X.userData.o??=A.slice();for(let n=0;n<X.count;n++){const o=n*16,gx=O[o+12],gz=O[o+14];if(Math.hypot(gx-x,gz-z)>R)continue;const hid=this.crs.some(c=>Math.hypot(gx-c[1],gz-c[2])<c[3]*.95);for(let q=0;q<11;q++)A[o+q]=hid?0:O[o+q]}X.instanceMatrix.needsUpdate=true}},
 crater(c,t){if(this.crs.some(q=>q[0]===c[0]))return;c=c.slice(0,5);c[5]=t+BACK;this.crs.push(c);this.cn=Math.max(this.cn??0,c[0]);this.grade(c[1],c[2],c[3])},
 uncrater(id){const i=this.crs.findIndex(c=>c[0]===id);if(i<0)return;const[c]=this.crs.splice(i,1);this.grade(c[1],c[2],c[3])},
 // 방장: 다시 세울 때가 된 것. 사람이 서 있으면 미룬다
 heal(t,ps){const r=[],u=[];for(const b of this.br){if(!b.off||t<b.back)continue;const c=b.cols[0];if(c&&b.cols.some(c=>ps.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<c.rad+1.4))){b.back=t+4;continue}r.push(b.i)}for(const c of this.crs)if(t>c[5]||this.crs.length-u.length>26)u.push(c[0]);return r.length||u.length?{k:'b',r,u}:null},
 ruins(){return[this.br.filter(b=>b.off).map(b=>b.i),this.crs.map(c=>c.slice(0,5))]},
 // 중간 입장·방장 교체·새 경기: 목록과 똑같이 맞춘다
 match(L,t){const s=new Set(L?.[0]??[]);for(const b of this.br)if(b.off!==s.has(b.i))s.has(b.i)?this.smash(b.i,null,null,t):this.mend(b.i);const c=new Set((L?.[1]??[]).map(q=>q[0]));for(const q of[...this.crs])if(!c.has(q[0]))this.uncrater(q[0]);for(const q of L?.[1]??[])if(q.every(Number.isFinite))this.crater(q,t)}
});
// ================= 잔해
const up0=FX.prototype.update;
Object.assign(FX.prototype,{
 chunk(p,v,s,c,l=5){if(this.cks.length>=340)this.cks.shift();this.cks.push({p,v,s,c,l:l*rand(.8,1.3),t:0,q:new THREE.Quaternion().random(),a:V(rand(-1,1),rand(-1,1),rand(-1,1)).normalize(),w:rand(-11,11)})},
 initCk(){const g=new THREE.BoxGeometry(1,1,1,2,2,2),P=g.attributes.position;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),k=n=>Math.sin(x*12.9+y*78.2+z*37.7+n)*.13;P.setXYZ(i,x+k(1),y+k(2),z+k(3))}const G=g.toNonIndexed();G.computeVertexNormals();const m=new THREE.MeshStandardMaterial({map:tex('tex/castle_wall_slates_c',true),roughness:.95});this.CK=new THREE.InstancedMesh(G,m,340);this.CK.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(1020),3);this.CK.frustumCulled=false;this.CK.castShadow=this.CK.receiveShadow=true;this.CK.count=0;this.scene.add(this.CK);this.cks=[]},
 // 덩어리가 산산조각: 크기에 맞춘 조각 + 먼지 + 소리
 shatter(b,o){if(!b.cols.length)return;const c0=b.cols[0],ctr=V(c0.x,(Math.max(c0.y0,this.w.h(c0.x,c0.z))+c0.y1)/2,c0.z);const far=this.cam?this.cam.position.distanceTo(ctr):0;if(far>110)return;const src=o?V(...o):ctr;const K=COL[b.kind]??COL.stone;play(b.kind==='wood'||b.kind==='tree'?'crackw':b.kind==='metal'?'crunchm':'crumble',ctr,b.roof?1.5:1);
  if(b.kind==='tree'&&this.treeGeo)return this.fell(b,src);
  for(const c of b.cols){const y0=Math.max(c.y0,this.w.h(c.x,c.z)),H=Math.max(.2,Math.min(c.y1-y0,6)),hx=c.hx??c.r*.8,hz=c.hz??c.r*.8,vol=hx*hz*4*H;const n=Math.min(b.roof?34:22,5+vol*2.4)*this.q*(far>50?.4:1)|0;
   for(let i=0;i<n;i++){const lx=rand(-hx,hx),lz=rand(-hz,hz),C=c.c??1,Sn=c.s??0,p=V(c.x+lx*C+lz*Sn,y0+rand(H),c.z-lx*Sn+lz*C);const d=p.clone().sub(src),l=Math.max(.8,d.length());d.divideScalar(l);const f=clamp(13/l,2.5,10)*rand(.4,1.1);const s=clamp(Math.cbrt(vol/n),.14,.75)*rand(.45,1.15);this.chunk(p,d.multiplyScalar(f).add(V(rand(-1.6,1.6),rand(1.5,6),rand(-1.6,1.6))),b.kind==='wood'?V(s*.3,s*.25,s*2):b.kind==='metal'?V(s*1.4,s*.15,s):V(s*rand(.7,1.3),s*rand(.5,1),s*rand(.7,1.3)),K[Math.random()*2|0])}
   const m=V(c.x,y0+H*.4,c.z),R=Math.max(hx,hz);this.smoke(m,far>50?3:6+R*2,{r:R,s:.6,s1:2.6,sp:2,l:1.8,a:.5,c:K[1],c1:0xb0a694})}},
 // 나무가 쓰러진다
 fell(b,src){const t=b.tree,x=t[0],z=t[1],y=this.w.h(x,z)-.1,d=V(x-src.x,0,z-src.z);if(d.lengthSq()<.01)d.set(1,0,0);d.normalize();const g=new THREE.Group();const M=new THREE.Matrix4().compose(V(),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,t[3],0)),V(t[2],t[2]*(.9+(t[3]%1)*.3),t[2]));for(const[G,m]of this.treeGeo){const q=new THREE.InstancedMesh(G,m,1);q.setMatrixAt(0,M);q.castShadow=true;q.frustumCulled=false;g.add(q)}g.position.set(x,y,z);this.scene.add(g);(this.falls??=[]).push({g,ax:V(d.z,0,-d.x),d,a:.04,w:.35,t:0,s:t[2]});for(let i=0;i<12;i++)this.chunk(V(x,y+.5+rand(.6),z),V(rand(-4,4),rand(2,6),rand(-4,4)),V(.08,.07,rand(.3,.7)),COL.tree[i&1]);this.smoke(V(x,y+.5,z),4,{s1:1.4})},
 crackFx(c){const p=V(c[1],this.w.h(c[1],c[2])+.1,c[2]),r=c[3];if(this.cam&&this.cam.position.distanceTo(p)>90)return;for(let i=0;i<14*this.q;i++){const a=rand(6.283),k=rand(.7,1.05)*r,q=V(p.x+Math.cos(a)*k,0,p.z+Math.sin(a)*k);q.y=this.w.h(q.x,q.z);this.chunk(q,V(Math.cos(a)*rand(1,4),rand(3,8),Math.sin(a)*rand(1,4)),V(rand(.15,.5),rand(.12,.35),rand(.15,.5)),i%3?0xa8937a:0xb5aa98,9)}for(let i=0;i<8;i++){const a=rand(6.283);this.S.add({p:p.clone(),v:V(Math.cos(a)*rand(3),rand(6,12),Math.sin(a)*rand(3)),l:rand(.7,1.2),s:.3,s1:1.6,c:0x4a3b2a,c1:0x8a7a64,a:.7,k:1,d:2.2,g:9})}},
 update(dt){up0.call(this,dt);if(!this.CK)return;let k=0;const m=this.mt,q=this.qt,C=this._cc??=new THREE.Color(),s=V();this.cks=this.cks.filter(c=>(c.t+=dt)<c.l);for(const c of this.cks){if(!c.z){c.v.y-=22*dt;c.p.addScaledVector(c.v,dt);c.q.multiply(q.setFromAxisAngle(c.a,c.w*dt));const y=this.w.h(c.p.x,c.p.z)+c.s.y*.3;if(c.p.y<y){c.p.y=y;if(c.v.y<-5&&c.s.x>.35)this.S.add({p:c.p.clone(),v:V(0,.8,0),l:.6,s:.2,s1:.8,c:0x8a7d6c,c1:0xb0a694,a:.3,k:1});c.v.y*=-.28;c.v.x*=.55;c.v.z*=.55;c.w*=.5;if(Math.abs(c.v.y)<.7&&c.v.x**2+c.v.z**2<.3)c.z=1}}const f=Math.min(1,(c.l-c.t)*1.2);s.copy(c.s).multiplyScalar(f);this.CK.setMatrixAt(k,m.compose(c.p,c.q,s));this.CK.setColorAt(k++,C.set(c.c))}this.CK.count=k;this.CK.visible=k>0;if(k){this.CK.instanceMatrix.needsUpdate=true;this.CK.instanceColor.needsUpdate=true}
  if(this.falls?.length)this.falls=this.falls.filter(f=>{f.t+=dt;const mx=1.5;if(f.a<mx){f.w+=2.6*Math.sin(f.a)*dt+.3*dt;f.a=Math.min(mx,f.a+f.w*dt);if(f.a>=mx){const e=f.g.position.clone().addScaledVector(f.d,6*f.s);e.y=this.w.h(e.x,e.z)+.3;play('quake',e,.5);for(let i=0;i<7;i++)this.smoke(f.g.position.clone().addScaledVector(f.d,i*1.8*f.s).setY(e.y),2,{s:.5,s1:2.2,a:.4})}}f.g.quaternion.setFromAxisAngle(f.ax,f.a);if(f.t>8)f.g.position.y-=dt*.9;if(f.t<10.5)return true;this.scene.remove(f.g);f.g.children.forEach(c=>c.dispose());return false})}
});
// 폭발은 맵을 때린다 (방장 화면에서만 판정)
const bm=FX.prototype.boom;FX.prototype.boom=function(p,r=4,c,o={}){bm.call(this,p,r,c,o);if(!o.soft)this.crack(p,r*.85,1)};
FX.prototype.crack=function(p,r,k=1){this.onCrack?.(p,r,k)};
