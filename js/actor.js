// 캐릭터 모델·동작: 공용 뼈대 동작 + 무기를 따라가는 팔 IK
import * as THREE from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {V,clamp,lerp,damp,angDiff,sstep} from './util.js';
import {charGLB,json,model,tex} from './assets.js';
import {HM} from './heroes.js';
import {Ribbon,halo} from './beasts.js';
let CL=null;
export async function loadAnims(){const A=await json('chr/anims.json');CL={};for(const k in A){const{d,t}=A[k];const n=t._n,times=[...Array(n)].map((_,i)=>i/(n-1)*d);const tr=[];for(const b in t){if(b[0]==='_')continue;const c=t[b].length/4;tr.push(new THREE.QuaternionKeyframeTrack(b+'.quaternion',c===n?times:[...Array(c)].map((_,i)=>i/(c-1)*d),t[b]))}
  const p=[];for(let i=0;i<n;i++)p.push(0,t._pos[i*3+1],0);tr.push(new THREE.VectorKeyframeTrack('Bip01.position',times,p));CL[k]=new THREE.AnimationClip(k,d,tr)}}
const protoC={};
async function proto(h){return protoC[h.glb+(h.skin??'')]??=(async()=>{const g=await charGLB(h.glb);g.traverse(m=>{if(!m.isMesh)return;const n=m.material.name,op=/opacity/.test(n);const M=new THREE.MeshPhysicalMaterial({name:n,map:/m139_op|m157_op|m158_op/.test(n)?null:tex('chr/'+(h.skin?n.replace(/^[a-z0-9]+_/,h.skin+'_'):n)+'_c',true),roughness:/head/.test(n)?.52:/helmet|equipment|mask|tools/.test(n)?.5:.78,metalness:0,envMapIntensity:.9});
   if(!/opacity/.test(n))M.normalMap=tex('chr/'+n+'_n');if(/head/.test(n)){M.sheen=.25;M.sheenRoughness=.5;M.sheenColor=new THREE.Color(.5,.18,.1)}
   if(op){M.side=THREE.DoubleSide;if(!M.map){M.transparent=true;M.opacity=.35;M.roughness=.08;M.color.set(0x556066);M.depthWrite=false}else{M.alphaTest=.45;M.roughness=.6}}
   // 실루엣을 살리는 가장자리 빛 + 피격/은신 효과
   M.onBeforeCompile=s=>{s.uniforms.uFl=M.userData.fl??={value:new THREE.Vector4(0,0,0,0)};s.uniforms.uDs=M.userData.ds??={value:0};s.fragmentShader='uniform vec4 uFl;uniform float uDs;\n'+s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
     float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);gl_FragColor.rgb+=rim*(vec3(.16,.13,.10)+uFl.rgb*uFl.a*2.5)+uFl.rgb*uFl.a*.35;
     if(uDs>0.){float n=fract(sin(dot(floor(vMapUv*90.),vec2(12.98,78.23)))*43758.5);if(n<uDs)discard;gl_FragColor.rgb+=smoothstep(.12,0.,n-uDs)*vec3(4.,1.4,.3);}`).replace('void main() {',M.map?'void main() {':'\nvoid main() {vec2 vMapUv=gl_FragCoord.xy*.01;')};
   m.material=M;m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false});return g})()}
// ---- 무기 (손잡이가 원점, 앞=-Z가 되도록 정렬)
const steel=(c=0x2a2d31,r=.38,m=.85)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const poly=c=>new THREE.MeshStandardMaterial({color:c,roughness:.62,metalness:.1});
function bx(g,m,x,y,z,sx,sy,sz,rx=0){const b=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);b.position.set(x,y,z);b.rotation.x=rx;b.castShadow=true;g.add(b);return b}
function cy(g,m,x,y,z,r,l,r2=r,seg=14){const b=new THREE.Mesh(new THREE.CylinderGeometry(r,r2,l,seg),m);b.rotation.x=Math.PI/2;b.position.set(x,y,z);b.castShadow=true;g.add(b);return b}
async function mdl(n){return clone(await model(n))}
export async function weapon(k,col){const g=new THREE.Group();g.userData={grip:V(0,0,0),fore:V(0,0,-.35),muz:V(0,.05,-.7)};const u=g.userData,S=steel(),D=poly(0x1b1d1f);
 if(k==='katana'){const m=await mdl('antique_katana_01');const b=new THREE.Box3().setFromObject(m),s=b.getSize(V());m.position.sub(b.getCenter(V()));const h=new THREE.Group();h.add(m);const L=Math.max(s.x,s.y,s.z);if(s.z===L)h.rotation.x=0;else if(s.y===L)h.rotation.x=-Math.PI/2;else h.rotation.y=Math.PI/2;h.position.z=-L/2+.16;g.add(h);h.scale.setScalar(1.08);u.fore.set(0,0,.1);u.tip=V(0,0,-.95);u.base=V(0,0,-.15);u.kflip=h}
 else if(k==='hammer'){const m=await mdl('ornate_war_hammer');const b=new THREE.Box3().setFromObject(m);const h=new THREE.Group();m.position.sub(V((b.min.x+b.max.x)/2,b.min.y,(b.min.z+b.max.z)/2));h.add(m);const s=b.getSize(V());if(s.y<s.z||s.y<s.x){m.position.set(0,0,0).sub(b.getCenter(V()))}h.rotation.x=-Math.PI/2;h.scale.setScalar(2.15);h.position.z=.38;g.add(h);u.fore.set(0,0,.28);u.tip=V(0,0,-1.15);u.base=V(0,0,-.75)}
 else if(k==='sniper'){const m=await mdl('bolt_action_rifle_7_62');const b=new THREE.Box3().setFromObject(m),c=b.getCenter(V());m.position.sub(c);const h=new THREE.Group();h.add(m);h.rotation.y=Math.PI/2;g.add(h);h.position.set(0,-.0,-.3);u.fore.set(0,.0,-.42);u.muz.set(0,.04,-.92);u.flip=h}
 else if(k==='pistol'){const m=await mdl('service_pistol');for(const c of [...m.children])if(/_b$|empty|bullet/.test(c.name))m.remove(c);const b=new THREE.Box3().setFromObject(m),s=b.getSize(V());m.position.sub(b.getCenter(V()));const h=new THREE.Group();h.add(m);h.rotation.y=Math.PI/2;h.scale.setScalar(.24/Math.max(s.x,s.y,s.z)*1.1);h.position.set(0,.04,-.06);g.add(h);u.fore.set(-.02,-.02,.02);u.muz.set(0,.08,-.2);u.flip=h}
 else if(k==='rifle'){const T=poly(0x4b4d3c);bx(g,S,0,.055,-.13,.045,.075,.3);bx(g,T,0,.06,-.41,.05,.06,.28);for(let i=0;i<5;i++)bx(g,D,0,.094,-.31-i*.045,.026,.012,.022);cy(g,S,0,.062,-.66,.011,.26);cy(g,D,0,.062,-.79,.019,.09);bx(g,D,0,-.035,.0,.034,.12,.045,.3);bx(g,D,0,-.075,-.13,.028,.17,.062,-.16);bx(g,S,0,.05,.09,.026,.03,.16);bx(g,T,0,.025,.2,.036,.115,.14);bx(g,D,0,.115,-.1,.02,.02,.2);cy(g,D,0,.15,-.1,.024,.1);const l=cy(g,new THREE.MeshStandardMaterial({color:0x200000,emissive:0xff2200,emissiveIntensity:2}),0,.15,-.152,.017,.003);u.fore.set(0,.02,-.4);u.muz.set(0,.062,-.86)}
 else if(k==='shotgun'){const W=new THREE.MeshStandardMaterial({color:0x5a2f18,roughness:.45});for(const s of[-1,1])cy(g,S,s*.017,.07,-.42,.0155,.62);bx(g,S,0,.055,-.08,.05,.075,.16);bx(g,W,0,.032,-.33,.052,.04,.24);bx(g,W,0,-.02,.03,.036,.11,.05,.5);bx(g,W,0,-.0,.17,.036,.09,.24,-.18);u.fore.set(0,.02,-.33);u.muz.set(0,.07,-.74)}
 else if(k==='nailgun'){const Y=poly(0xd98a12);bx(g,Y,0,.06,-.1,.07,.1,.3);bx(g,D,0,-.04,.0,.04,.13,.05,.2);cy(g,S,0,.06,-.33,.022,.2);bx(g,D,0,-.06,-.17,.03,.15,.07,-.3);bx(g,D,0,-.115,.02,.075,.05,.12);cy(g,S,0,.135,-.08,.03,.2);u.fore.set(0,-.02,-.17);u.muz.set(0,.06,-.45)}
 else if(k==='flamer'){const T=poly(0x8a2b1c);cy(g,S,0,.05,-.25,.028,.66);cy(g,T,-.055,-.03,-.13,.045,.34);cy(g,D,0,.05,-.62,.045,.12,.03);bx(g,D,0,-.04,.03,.036,.12,.045,.25);bx(g,D,0,-.01,-.36,.036,.09,.05);const l=cy(g,new THREE.MeshStandardMaterial({color:0,emissive:0xff6a10,emissiveIntensity:5}),0,.015,-.7,.008,.03);u.fore.set(0,-.03,-.36);u.muz.set(0,.05,-.7)}
 else if(k==='staff'){const W=new THREE.MeshStandardMaterial({color:0x2c1d14,roughness:.55});cy(g,W,0,0,-.1,.016,1.5,.021);const s=steel(0xb08d46,.3,1);for(let i=0;i<4;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(.085,.009,8,20,3.6),s);t.position.set(0,0,-.93);t.rotation.set(Math.PI/2,0,0);t.rotateX(i*.785);t.castShadow=true;g.add(t)}const o=new THREE.Mesh(new THREE.IcosahedronGeometry(.052,2),new THREE.MeshStandardMaterial({color:0x1a0a40,emissive:0x8050ff,emissiveIntensity:6,roughness:.1}));o.position.z=-.93;g.add(o);u.orb=o;u.fore.set(0,0,.36);u.muz.set(0,0,-.98)}
 else if(k==='plasma'){const W=poly(0xc9d2da),E=new THREE.MeshStandardMaterial({color:0x04141a,emissive:0x40d8ff,emissiveIntensity:5});bx(g,W,0,.05,-.16,.06,.1,.36);bx(g,D,0,.055,-.4,.045,.07,.2);for(const s of[-1,1])bx(g,D,s*.026,.055,-.56,.014,.06,.2);cy(g,E,0,.055,-.5,.012,.2);bx(g,E,0,.075,-.16,.064,.012,.22);bx(g,D,0,-.035,0,.034,.12,.045,.3);bx(g,D,0,.04,.13,.04,.09,.22);bx(g,D,0,.125,-.12,.03,.035,.14);u.fore.set(0,0,-.34);u.muz.set(0,.055,-.68)}
 else if(k==='spark'||k==='seal'){u.muz.set(0,.02,-.12);u.bare=true}
 if(!u.tip)u.tip=u.muz.clone();return g}
// 손 자세: 조준 기준 좌표(오른쪽,위,앞=-Z)에서 무기 위치/회전
const POSE={rifle:{p:[.13,-.13,-.24],r:[0,0,0]},sniper:{p:[.12,-.12,-.26],r:[0,0,0]},shotgun:{p:[.14,-.2,-.24],r:[0,0,0]},nailgun:{p:[.17,-.2,-.34],r:[0,0,0]},plasma:{p:[.14,-.15,-.27],r:[0,0,0]},flamer:{p:[.2,-.36,-.16],r:[0,.05,0]},pistol:{p:[.08,-.1,-.5],r:[0,0,0]},katana:{p:[.2,-.42,-.3],r:[.75,.25,.1]},hammer:{p:[.2,-.42,-.26],r:[.85,.55,0]},staff:{p:[.27,-.34,-.3],r:[1.05,.0,-.12],one:1},spark:{p:[.2,-.28,-.36],r:[0,0,0],bare:1},seal:{p:[.2,-.24,-.36],r:[.45,0,0],bare:1}};
// 1인칭에서는 무기가 화면 안에 들어오게 더 높고 앞으로 든다
const FPOSE={shotgun:{p:[.17,-.13,-.34],r:[0,0,0]},nailgun:{p:[.19,-.12,-.42],r:[0,0,0]},flamer:{p:[.21,-.15,-.3],r:[0,.05,0]},pistol:{p:[.17,-.12,-.46],r:[0,0,0]},katana:{p:[.25,-.2,-.44],r:[.75,.3,.1]},spark:{p:[.22,-.1,-.44],r:[0,0,0],bare:1},seal:{p:[.22,-.12,-.44],r:[.45,0,0],bare:1}};
// 힘을 모으는 자세
const HOLD={staff:[.2,.02,-.52,-.05,0,0],seal:[.13,-.1,-.52,1.1,0,0],katana:[-.16,-.4,-.16,.15,2.2,1.3],hammer:[.4,.1,.04,1.3,-1.7,-.5]},BOTH={sealL:'L',open:'B',sky:'B'};
// 휘두르기 키프레임 [t,px,py,pz,rx,ry,rz]
const SW={butt:[[0,.14,-.15,-.27,0,0,0],[.22,.24,-.06,-.08,.25,-.5,.5],[.45,-.04,-.08,-.62,.15,1.25,.35],[.65,-.06,-.1,-.58,.1,1.3,.3],[1,.14,-.15,-.27,0,0,0]],k3:[[0,.3,-.3,-.3,.2,-1.2,1.5],[.2,.36,-.26,-.25,.2,-1.6,1.5],[.55,0,-.24,-.62,0,.2,1.55],[1,-.3,-.26,-.35,0,1.6,1.5]],iai:[[0,-.2,-.4,-.14,.1,2.2,1.3],[.12,.1,-.2,-.6,0,.2,1.45],[.35,.42,-.08,-.35,.1,-1.7,1.4],[1,.42,-.12,-.3,.2,-1.9,1.4]],
 sealR:[[0,.2,-.24,-.34,.5,0,0],[.25,.26,-.14,-.2,1.2,0,0],[.5,.1,-.1,-.6,1.2,0,0],[1,.2,-.24,-.36,.5,0,0]],sealL:[[0,.2,-.24,-.34,.5,0,0],[.25,.26,-.14,-.2,1.2,0,0],[.5,.1,-.1,-.6,1.2,0,0],[1,.2,-.24,-.36,.5,0,0]],open:[[0,.05,-.14,-.36,1.4,0,0],[.22,.04,-.12,-.32,1.5,0,0],[.5,.16,-.08,-.6,1.1,0,0],[.75,.42,-.04,-.44,1,0,0],[1,.22,-.24,-.36,.5,0,0]],sky:[[0,.1,-.3,-.34,.7,0,0],[.3,.2,.2,-.3,1.6,0,0],[.7,.34,.34,-.16,1.7,0,0],[1,.2,-.24,-.36,.5,0,0]],k0:[[0,.32,.02,-.2,1.1,-.9,-.6],[.22,.36,.08,-.12,1.3,-1.2,-.7],[.5,-.12,-.2,-.55,-.1,.7,-.9],[1,-.26,-.34,-.35,-.3,1.5,-1]],k1:[[0,-.26,-.3,-.35,-.1,1.4,1.3],[.22,-.3,-.2,-.3,.1,1.6,1.4],[.5,.2,-.1,-.6,.1,-.5,1.2],[1,.36,-.1,-.35,.3,-1.4,.9]],k2:[[0,.1,.2,-.15,1.9,0,0],[.28,.08,.3,-.06,2.4,0,0],[.52,.04,-.2,-.62,-.25,0,0],[1,.04,-.46,-.45,-.7,0,0]],
 h0:[[0,.34,-.02,-.12,1.0,-1.0,-.4],[.34,.4,.06,.02,1.2,-1.6,-.5],[.6,-.1,-.24,-.56,-.1,.6,-1.1],[1,-.28,-.36,-.3,-.2,1.5,-1.1]],h1:[[0,-.26,-.2,-.2,.3,1.3,1],[.34,-.34,-.1,-.05,.6,1.8,1.1],[.6,.12,-.2,-.58,0,-.4,1.1],[1,.36,-.3,-.3,.1,-1.4,1]],slam:[[0,.1,.25,-.1,2,0,0],[.35,.08,.36,.02,2.6,0,0],[.55,.04,-.45,-.6,-.75,0,0],[1,.04,-.5,-.55,-.85,0,0]],cast:[[0,.27,-.3,-.3,1,0,-.1],[.3,.2,-.02,-.42,.5,0,0],[.6,.14,-.12,-.62,-.05,0,0],[1,.27,-.34,-.3,1.05,0,-.12]],up:[[0,.27,-.3,-.3,1,0,-.1],[.35,.2,.22,-.3,1.5,0,0],[.75,.2,.28,-.3,1.5,0,0],[1,.27,-.34,-.3,1.05,0,-.12]],throw:[[0,.2,-.2,-.3,.4,0,0],[.35,.38,.14,0,1.2,0,0],[.6,.1,0,-.62,-.2,0,0],[1,.2,-.3,-.3,.2,0,0]]};
function kf(K,t,o){let i=0;while(i<K.length-2&&K[i+1][0]<t)i++;const a=K[i],b=K[i+1],f=sstep(0,1,(t-a[0])/(b[0]-a[0]));for(let k=0;k<6;k++)o[k]=lerp(a[k+1],b[k+1],f);return o}
const q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),m1=new THREE.Matrix4(),v1=V(),v2=V(),v3=V(),v4=V(),X=V(1,0,0),Y=V(0,1,0);
const axisQ=(x,y,out)=>{ // x축=뼈 방향, y축 힌트
 v3.copy(x).normalize();v4.copy(y).addScaledVector(v3,-y.dot(v3)).normalize();const z=v3.clone().cross(v4);m1.makeBasis(v3,v4,z);return out.setFromRotationMatrix(m1)};
const setW=(b,q)=>{b.parent.getWorldQuaternion(q2).invert();b.quaternion.copy(q2.multiply(q));b.updateMatrixWorld(true)};
export class Model{
 constructor(){this.root=new THREE.Group();this.t=0;this.lower=0;this.sw=null;this.kick=0;this.flash=0;this.dead=0;this.air=0;this.vis=1;this.fall=V()}
 async load(id){const h=this.h=HM[id];const g=clone(await proto(h));if(this.h!==h)return;this.root.clear();this.body=g;this.mats=[];g.traverse(m=>{if(m.isMesh){const o=m.material;m.material=o.clone();m.material.onBeforeCompile=o.onBeforeCompile;const f={value:new THREE.Vector4()},d={value:0};m.material.onBeforeCompile=s=>{o.onBeforeCompile.call(o,s);s.uniforms.uFl=f;s.uniforms.uDs=d};m.material.customProgramCacheKey=()=>'chr'+(!!o.map);this.mats.push([m.material,f,d,o.transparent,o.opacity])}});
  g.scale.setScalar(.01*(h.scale??1));this.root.add(g);this.B={};g.traverse(b=>{if(b.name.startsWith('Bip01'))this.B[b.name.replace('Bip01_','')]=b});
  this.fing=[];for(const s of['L','R'])for(let i=0;i<5;i++)for(const e of['','1','2']){const b=this.B[s+'_Finger'+i+e];if(b)this.fing.push([b,b.quaternion.clone(),s,i])}
  this.mx=new THREE.AnimationMixer(g);this.act={};for(const k of['idle','walk','jog','run']){const a=this.mx.clipAction(CL[h.sex+'_'+k]);a.play();a.setEffectiveWeight(k==='idle'?1:0);this.act[k]=a}
  if(this.wp)this.root.remove(this.wp);this.wp=await weapon(h.wep,h.col);if(this.h!==h)return;this.root.add(this.wp);this.rb=[];if(h.rib)for(const[c,w,n,s,em]of h.rib){const r=new Ribbon(c,w,n,.12,em);r.side=s;this.rb.push(r);this.root.add(r.m)}this.hl=h.halo?halo(...h.halo):null;if(this.hl)this.root.add(this.hl);this.tipW=V();this.baseW=V();this.ok=true;this._fp=false;this._v=null;this.setVis(1);this.setDs(0)}
 setVis(v){if(this._v===v)return;this._v=v;this.mats?.forEach(([m,,,t,o])=>{const tr=t||v<.99;if(m.transparent!==tr){m.transparent=tr;m.needsUpdate=true}m.opacity=o*v});this.root.traverse(m=>{if(m.isMesh)m.castShadow=v>.5});if(this.wp)this.wp.visible=v>.3;for(const r of this.rb??[])r.m.visible=v>.3;if(this.hl)this.hl.visible=v>.6}
 setDs(v){this.mats?.forEach(m=>m[2].value=v)}
 glow(c,a){const k=new THREE.Color(c);this.mats?.forEach(m=>m[1].value.set(k.r,k.g,k.b,a))}
 swing(n,d){if(SW[n])this.sw={K:SW[n],t:0,d,m:BOTH[n]}}
 // 몸 전체 회전(n바퀴), 공중제비
 spin(n,d){this.spn={n,d,t:0}}
 flip(d=.42){this.flp={d,t:0}}
 palm(s){return this.ok&&!this.dead?this.B[s+'_Hand'].getWorldPosition(V()):this.root.position.clone().add(V(0,1.3,0))}
 // s:{pos,yaw,pitch,vx,vz,gr,dead,dash,stun}
 update(dt,s){if(!this.ok)return;this.t+=dt;let sy=0;if(this.spn){const q=this.spn;q.t+=dt/q.d;if(q.t>=1||s.dead)this.spn=null;else sy=q.n*6.2832*sstep(0,1,q.t)}const yw0=s.yaw;if(sy)s={...s,yaw:yw0+sy};const R=this.root;R.position.copy(s.pos);const sp=Math.hypot(s.vx,s.vz);
  // 다리는 이동 방향, 상체는 조준 방향
  let mv=0,back=1;if(sp>.6){mv=angDiff(s.yaw,Math.atan2(-s.vx,-s.vz));if(Math.abs(mv)>1.9){mv=angDiff(Math.PI,mv);back=-1}mv=clamp(mv,-1.25,1.25)}this.lower+=angDiff(this.lower,mv)*(1-Math.exp(-10*dt));
  const w=clamp(sp/1.6,0,1),wr=sstep(3.4,5.4,sp),wk=1-sstep(1.8,3.6,sp);const W={idle:1-w,walk:w*wk,jog:w*(1-wk)*(1-wr),run:w*(1-wk)*wr};const na=s.gr?1:.12;const nat={walk:1.25,jog:2.9,run:5.6};for(const k in W){const a=this.act[k];a.setEffectiveWeight(Math.max(W[k],1e-4));if(nat[k])a.setEffectiveTimeScale(back*clamp(sp/nat[k],.6,1.7)*na)}
  if(s.dead){this.dead=Math.min(1,this.dead+dt*1.7)}else this.dead=0;this.mx.update(s.dead?dt*.1:dt);
  this.air=damp(this.air,s.gr?0:1,10,dt);const e=this.dead,fe=e<.75?(e/.75)**2:1-.03*Math.sin((e-.75)*12.5);
  R.rotation.set(0,s.yaw+Math.PI,0,'YXZ');if(e>0){R.rotation.x=-fe*1.5;R.position.y+=fe*.16}else if(s.dash&&!(s.ck>.3))R.rotation.x=this.h.wep==='katana'?.62:.3;if(this.flp){const q=this.flp;q.t+=dt/q.d;if(q.t>=1||e>0)this.flp=null;else{const g=sstep(0,1,q.t)*6.2832,h=.95;R.rotation.x+=g;const o=V(0,h,0).applyQuaternion(R.quaternion);R.position.x-=o.x;R.position.y+=h-o.y;R.position.z-=o.z}}
  const ck=e?0:s.ck??0;if(ck)R.position.y-=(this._fp?.68:.5)*ck;const B=this.B,hip=B.Bip01;
  hip.updateMatrixWorld(true);
  const turn=(b,ax,a)=>{b.parent.getWorldQuaternion(q2);v1.copy(ax).applyQuaternion(q2.invert());q1.setFromAxisAngle(v1,a);b.quaternion.premultiply(q1);b.updateMatrixWorld(true)};
  turn(hip,Y,this.lower);const rt=V(1,0,0).applyQuaternion(R.quaternion);
  if(this.air>.02&&!e){const f=V(1,0,0).applyAxisAngle(Y,s.yaw+Math.PI+this.lower);const a=this.air*(1-ck);turn(B.L_Thigh,f,-.75*a);turn(B.L_Calf,f,1.05*a);turn(B.R_Thigh,f,-.15*a);turn(B.R_Calf,f,.75*a)}
  if(ck>.01){const f=V(1,0,0).applyAxisAngle(Y,s.yaw+Math.PI+this.lower);turn(B.L_Thigh,f,-1.3*ck);turn(B.L_Calf,f,2.15*ck);turn(B.R_Thigh,f,-.95*ck);turn(B.R_Calf,f,2.1*ck)}
  if(e){this.wp.visible=e<.5;this.fingers(.4,false);return}
  if(this._v>.3)this.wp.visible=true;
  const sm=['katana','hammer'].includes(this.h.wep);let tw=-this.lower;const off=(this._fp&&FPOSE[this.h.wep]||POSE[this.h.wep]).bare||this.h.wep==='pistol'?.12:sm?.3:.55;let so=-off;
  let K=null;if(this.sw){this.sw.t+=dt/this.sw.d;if(this.sw.t>=1)this.sw=null;else{K=kf(this.sw.K,this.sw.t,this._k??=[]);so=clamp(K[4]*.42,-.7,.7)}}const HP=!K&&this.hold?HOLD[this.hold]:null;if(HP)so=clamp(HP[4]*.42,-.8,.8);
  this._so=damp(this._so??so,so,22,dt);const tot=tw+this._so,p=clamp(s.pitch,-1.2,1.2);
  for(const[n,k]of[['Spine',.3],['Spine1',.35],['Spine2',.35]]){turn(B[n],Y,tot*k);turn(B[n],rt,-p*k*.75-(sm?-.05:0)+(this._fp?0:.75*k*ck))}
  if(this.flash>.6)turn(B.Spine1,rt,-(this.flash-.6)*.35);
  turn(B.Neck,Y,-this._so*.45);turn(B.Head,Y,-this._so*.5);turn(B.Head,rt,-p*.25-(this._fp?0:.6*ck));
  // 조준 기준점 = 목 근처
  const o=B.Neck.getWorldPosition(v1).clone();const aim=new THREE.Quaternion().setFromEuler(new THREE.Euler(p*.95,s.yaw,0,'YXZ'));const P=(this._fp&&FPOSE[this.h.wep]||POSE[this.h.wep]);const c=this._c??=[...P.p,...P.r];const run=sm||P.bare||P.one?0:sstep(7.3,9,sp)*(s.firing?0:1);const br=Math.sin(this.t*1.7)*.006,bob=Math.sin(this.t*sp*1.7)*.012*w;
  const tg=K??HP??[P.p[0]-run*.05,P.p[1]+br+bob-run*.14,P.p[2]+run*.05,P.r[0]-run*.55,P.r[1]+run*.6,P.r[2]];const kk=K?40:HP?16:13;for(let i=0;i<6;i++)c[i]=damp(c[i],tg[i],kk,dt);
  this.kick=damp(this.kick,0,14,dt);const wp=this.wp;const sc=(this.h.scale??1);
  v2.set(c[0],c[1],c[2]+this.kick*.09).multiplyScalar(sc).applyQuaternion(aim).add(o);const wq=aim.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(c[3]+this.kick*.1,c[4],c[5],'YXZ')));
  const iw=R.quaternion.clone().invert();wp.position.copy(v2).sub(R.position).applyQuaternion(iw);wp.quaternion.copy(iw).multiply(wq);wp.updateMatrixWorld(true);
  const f=V(0,0,-1).applyQuaternion(wq),up=V(0,1,0).applyQuaternion(wq),ri=V(1,0,0).applyQuaternion(wq);const gun=!(sm||P.one||P.bare);
  if(P.bare){const a=v2.clone(),bL=V(-.24,-.26+br,-.34+(this.sw?-.1:0)).applyQuaternion(aim).add(o);const md=K?this.sw.m:HP?'B':0,sl=this.h.wep==='seal',fd=x=>sl?V(0,Math.sin(x),-Math.cos(x)).applyQuaternion(aim):V(0,0,-1).applyQuaternion(aim).add(V(0,.45,0)),pn=x=>sl?V(0,-Math.cos(x),-Math.sin(x)).applyQuaternion(aim):null;if(md)bL.set(-c[0],c[1],c[2]).multiplyScalar(sc).applyQuaternion(aim).add(o);if(md==='L')a.set(P.p[0],P.p[1]+br,P.p[2]).multiplyScalar(sc).applyQuaternion(aim).add(o);const xR=md==='L'?.45:c[3],xL=md?c[3]:.45;this.arm('R',a,fd(xR),pn(xR)??V(-.3,0,0).applyQuaternion(aim).add(V(0,-1,0)),aim);this.arm('L',bL,fd(xL),pn(xL)??V(0,-1,0),aim);this.fingers(sl?.18:.35,true)}
  else{ // 손목은 손잡이 뒤쪽에
   const gp=v2.clone();if(gun){this.arm('R',gp.clone().addScaledVector(f,-.075).addScaledVector(up,-.03),f.clone().addScaledVector(up,-.25),ri.clone().negate(),aim);const F=this.wp.userData.fore.clone().applyMatrix4(wp.matrixWorld);this.arm('L',F.clone().addScaledVector(f,-.05).addScaledVector(up,-.05).addScaledVector(ri,-.035),f.clone().addScaledVector(ri,.55).addScaledVector(up,.25),up.clone().addScaledVector(ri,.4),aim)}
   else{const side=up.clone();this.arm('R',gp.clone().addScaledVector(side,-.0).addScaledVector(ri,.075),ri.clone().negate().addScaledVector(f,.35),f.clone().cross(ri).negate(),aim);if(!P.one){const F=this.wp.userData.fore.clone().applyMatrix4(wp.matrixWorld);this.arm('L',F.addScaledVector(ri,-.075),ri.clone().addScaledVector(f,.35),up.clone(),aim)}else{const bL=V(-.26,-.42+br,-.2).applyQuaternion(aim).add(o);if(this.sw)bL.copy(V(-.2,-.12,-.42).applyQuaternion(aim).add(o));this.arm('L',bL,V(.2,this.sw?.6:-.3,-1).applyQuaternion(aim),V(0,-1,0),aim)}}
   this.fingers(1,!P.one)}
  const u=wp.userData;this.tipW.copy(u.tip).applyMatrix4(wp.matrixWorld);this.baseW.copy(u.base??u.grip).applyMatrix4(wp.matrixWorld);
  if(this.rb?.length||this.hl){R.updateMatrixWorld(true);const bk=V(0,0,-1).applyQuaternion(R.quaternion),rs=V(1,0,0).applyQuaternion(R.quaternion);const nk=B.Neck.getWorldPosition(V());for(const r of this.rb){r.m.visible=this._v>.3&&!(this._fp&&!r.side);r.update(dt,nk.clone().addScaledVector(bk,r.side?.13:.085).addScaledVector(rs,r.side*.17).add(V(0,r.side?-.12:.03,0)),bk,R,this.t)}if(this.hl){this.hl.position.copy(nk).addScaledVector(bk,.26).add(V(0,.06,0)).sub(R.position).applyQuaternion(R.quaternion.clone().invert());this.hl.spin(this.t);this.hl.visible=this._v>.6&&!this._fp}}
  this.flash=Math.max(0,this.flash-dt*5)}
 // 1인칭: 머리 뼈를 접어 시야를 가리지 않게
 setFp(v){if(this.ok&&this._fp!==v){this._fp=v;this.B.Head.scale.setScalar(v?.001:1)}}
 fingers(c,left){for(const[b,q,s,i]of this.fing){const a=i===0?c*.35:c*(b.name.length>14?1.25:1.0);if(s==='L'&&!left){b.quaternion.copy(q).multiply(q1.setFromAxisAngle(V(0,0,1),.25));continue}b.quaternion.copy(q).multiply(q1.setFromAxisAngle(V(0,0,1),a*(this.fs??1)))}}
 // 두 관절 IK. fd=손가락 방향, pn=손바닥이 향할 방향
 arm(s,t,fd,pn,aim){const B=this.B,U=B[s+'_UpperArm'],F=B[s+'_Forearm'],H=B[s+'_Hand'];if(!U)return;const a=U.getWorldPosition(V()),k=.01*(this.h.scale??1),l1=F.position.length()*k,l2=H.position.length()*k;const d=t.clone().sub(a);let L=d.length();const mx=(l1+l2)*.995;if(L>mx){d.multiplyScalar(mx/L);L=mx}d.normalize();
  const pole=V(s==='R'?.75:-.75,-1,.25).applyQuaternion(aim);pole.addScaledVector(d,-pole.dot(d)).normalize();const ca=clamp((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1),sa=Math.sqrt(1-ca*ca);const el=a.clone().addScaledVector(d,l1*ca).addScaledVector(pole,l1*sa);const hd=a.clone().addScaledVector(d,L);
  const u1=el.clone().sub(a),u2=hd.clone().sub(el);const hinge=u1.clone().cross(u2).normalize();if(hinge.lengthSq()<.5)hinge.set(1,0,0);const y1=hinge.clone().cross(u1).normalize(),y2=hinge.clone().cross(u2).normalize();const S=this.ys??1;
  setW(U,axisQ(u1,y1.multiplyScalar(S),q1));setW(F,axisQ(u2,y2.multiplyScalar(S),q1));setW(H,axisQ(fd,pn.clone().multiplyScalar(this.ps??-1),q1))}
 muzzle(out=V()){const z=this.mz?.();if(z)return out.copy(z);return this.ok&&!this.dead?out.copy(this.wp.userData.muz).applyMatrix4(this.wp.matrixWorld):out.copy(this.root.position).add(V(0,1.4,0))}
}
