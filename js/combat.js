// 전투: 모든 능력은 모든 화면에서 재생되고, 판정은 시전자 쪽(auth)만 한다
import * as THREE from 'three';
import {V,rand,clamp,lerp,sstep,angDiff,r2} from './util.js';
import {HM,MAG,RELOAD} from './heroes.js';
import {play} from './audio.js';
const UP=V(0,1,0);const arr=v=>[r2(v.x),r2(v.y),r2(v.z)],vec=a=>V(a[0],a[1],a[2]);
export class Combat{
 constructor(G){this.G=G;this.pr=[];this.zn=[];this.tm=[];this.geo=new THREE.SphereGeometry(1,14,10)}
 get now(){return this.G.t}
 clear(){for(const p of this.pr){p.m&&this.G.scene.remove(p.m);p.g&&this.G.scene.remove(p.g)}for(const z of this.zn)this.endZone(z);this.pr=[];this.zn=[];this.tm=[]}
 after(t,f,a){this.tm.push([this.now+t,f,a])}
 eye(a){return V(a.pos.x,a.pos.y+1.52*(a.H.scale??1),a.pos.z)}
 on(a,s){return(a.st[s]??0)>this.now}
 // ---- 판정 도구
 rayActors(o,d,max,src,pad=0,all){const out=[];for(const b of this.G.actors.values()){if(b===src||b.dead||!b.hero)continue;const s=b.H.scale??1,ox=b.pos.x-o.x,oz=b.pos.z-o.z;const cy=b.pos.y+.9*s-o.y;const tc=ox*d.x+cy*d.y+oz*d.z;if(tc<-1||tc>max+1)continue;
   const hc=V(ox,b.pos.y+1.63*s-o.y,oz),th=hc.dot(d),h2=hc.lengthSq()-th*th;let hit=null;if(th>0&&h2<(.25*s+pad*.45)**2)hit={a:b,t:th,head:true};
   else{let best=1e9,bt=0;for(let i=0;i<=5;i++){const c=V(ox,b.pos.y+lerp(.3,1.4,i/5)*s-o.y,oz),t=Math.max(0,c.dot(d)),q=c.lengthSq()-2*t*c.dot(d)+t*t;if(q<best){best=q;bt=t}}if(best<(.52*s+pad)**2&&bt<max)hit={a:b,t:bt,head:false}}if(hit)out.push(hit)}
  for(const z of this.zn)if(z.hp>0&&z.src!==src){const c=z.p.clone().add(V(0,.6,0)).sub(o),t=c.dot(d);if(t>0&&t<max&&c.lengthSq()-t*t<(.5+pad)**2)out.push({z,t})}
  out.sort((a,b)=>a.t-b.t);return all?out:out[0]}
 hit(src,h,dmg,o={}){if(h.z){this.G.hitTurret(src,h.z,dmg);return}if(this.on(src,'boost'))dmg*=1.3;dmg*=src.H?.atk??1;if(src.bot)dmg*=[.6,.72,1][src.diff??this.G.opt.diff]??1;this.G.hit(src,h.a??h,Math.round(dmg),o)}
 aoe(src,p,r,dmg,o={}){for(const b of this.G.actors.values()){if(b.dead||!b.hero||(b===src&&!o.self))continue;const c=V(b.pos.x,b.pos.y+.9,b.pos.z),d=c.distanceTo(p);if(d>r+.4)continue;if(!o.wall&&!this.G.world.los(p.clone().add(V(0,.5,0)),c))continue;const f=o.flat?1:lerp(1,.45,clamp(d/r,0,1));const k=o.kb?c.clone().sub(p).setY(0).normalize().multiplyScalar(o.kb*f).setY(o.ky??o.kb*.55):null;this.hit(src,b,dmg*f*(b===src?.35:1),{st:o.st,k,dot:o.dot,w:o.w})}
  for(const z of this.zn)if(z.hp>0&&z.src!==src&&z.p.distanceTo(p)<r+.5)this.G.hitTurret(src,z,dmg)}
 // 총알. 끝점 목록을 이벤트에 실어 다른 화면에서도 같은 궤적을 그림
 shots(a,dirs,range,fn){const o=this.eye(a),ends=[];const acc=new Map();for(const d of dirs){const out={};let w=a.pierce?range:this.G.world.ray(o,d,range,out);const hs=this.rayActors(o,d,w,a,0,true);let end=w,k=out.hit?1:0;const L=a.pierce?hs:hs.slice(0,1);for(const h of L){if(!a.pierce){end=h.t;k=2}const r=fn(h);if(r){const key=h.z??h.a,e=acc.get(key)??{h,n:0,o:{}};e.n+=r[0];if(r[1])Object.assign(e.o,r[1]);acc.set(key,e)}}const p=o.clone().addScaledVector(d,end);ends.push([...arr(p),k])}for(const e of acc.values())this.hit(a,e.h,e.n,e.o);return ends}
 spread(d,s){return d.clone().add(V(rand(-s,s),rand(-s,s),rand(-s,s))).normalize()}
 proj(o){const m=new THREE.Mesh(this.geo,new THREE.MeshBasicMaterial({color:new THREE.Color(o.c).multiplyScalar(o.glow??5)}));m.scale.setScalar(o.sz??.08);if(o.mesh){m.visible=false;o.g=o.mesh;this.G.scene.add(o.g)}m.position.copy(o.p);this.G.scene.add(m);o.m=m;o.t=0;o.life??=4;o.r??=.12;o.grav??=0;this.pr.push(o);return o}
 zone(z){z.t=0;z.hid=z.src.hero;z.next=0;this.zn.push(z);return z}
 endZone(z){if(z.ring)z.ring.kill=true;if(z.g)this.G.scene.remove(z.g);z.end?.()}
 // ---- 시전
 can(a,s){if(a.dead||this.on(a,'stun'))return false;if(s==='q')return a.ult>=100;if(this.on(a,'root')&&s==='shift')return false;return(a.cd[s]??0)<=this.now}
 cast(a,s,x={}){if(!this.can(a,s))return false;const H=a.H,inf=H[s];const e={k:'c',i:a.id,s,o:arr(this.eye(a)),d:[+a.aim.x.toFixed(4),+a.aim.y.toFixed(4),+a.aim.z.toFixed(4)],p:arr(a.aimP),...x};if(s==='q')a.ult=0;else a.cd[s]=this.now+inf[1];a.sawC=this.now;if(s==='shift'&&a.id&&!a.bot){const m=a.wish;e.m=m&&m.lengthSq()>.01?arr(m.clone().normalize()):null}a.breakStealth?.();this.play(e,true);this.G.send(e);a.combat=this.now;return true}
 play(e,auth){const a=this.G.actors.get(e.i);if(!a||a.dead||!a.hero)return;const f=this[a.hero+'_'+e.s];if(e.s==='q'){play('ult',a.pos,.9);this.G.fx.flash(this.eye(a),a.H.col,40,.5,14);a.model?.glow(a.H.col,.8);this.after(.5,()=>a.model?.glow(a.H.col,0));this.G.ultCall?.(a)}f?.call(this,a,vec(e.o),vec(e.d),vec(e.p),auth,e)}
 // ---- 기본공격 (매 프레임, 시전자만)
 attack(a,down,dt){const G=this.G,H=a.H,w=H.wep,t=this.now;a.rofT??=0;if(a.reT&&t>=a.reT){a.reT=0;a.mag=MAG[w]}if(a.dead||this.on(a,'stun'))return;if(!down||a.reT){a.firing=a.firing&&t-a.rofT<.05;return}if(t<a.rofT)return;
  if(MAG[w]&&a.mag<=0&&!this.on(a,'free')){this.reload(a);return}
  a.firing=true;a.combat=t;const strong=a.sneak&&this.on(a,'stealth')||(a.amb??0)>t;const d=a.aim;const ev={k:'a',i:a.id};
  if(w==='katana'){const q=this.on(a,'blade');a.combo=t-a.lastS<.95?(a.combo+1)%4:0;a.lastS=t;const n=a.combo,D=(q?.25:.36)*(n===3?1.3:1);a.rofT=t+D;ev.n=n;ev.q=q;ev.d=D;this.after(D*.42,()=>{if(a.dead)return;this.melee(a,q?5.2:3.9,n===3?1.7:q?1.1:.95,(n===3?74:48)*(q?1.55:1)*(strong?1.8:1),{w:'lmb'})},a);a.lunge=.12}
  else if(w==='hammer'){a.combo=((a.combo??0)+1)%2;a.rofT=t+.85;ev.n=a.combo;this.after(.42,()=>{if(!a.dead)this.melee(a,3.9,1.2,68,{w:'lmb',kb:2.5})},a)}
  else if(w==='rifle'){a.rofT=t+.1;a.mag--;const s=(a.zoom?.004:.013)+Math.min(.02,(a.heat??0)*.02)+(a.gr?0:.012);a.heat=Math.min(1,(a.heat??0)+.12);ev.e=this.shots(a,[this.spread(d,s)],130,h=>[(h.head?34:19)*sstep(90,28,h.t)*.55+(h.head?34:19)*.45,{h:h.head,w:'lmb'}])}
  else if(w==='sniper'){a.rofT=t+1.05;a.mag--;a.pierce=this.on(a,'pierce');const z=a.zoom&&a.zoomT>.18;ev.z=a.pierce;ev.e=this.shots(a,[this.spread(d,z?.0004:.028)],320,h=>[(z?90:50)*(h.head?1.8:1)*(a.pierce?1.15:1),{h:h.head,w:'lmb'}]);a.pierce=false}
  else if(w==='shotgun'){const u=this.on(a,'free');a.rofT=t+(u?.36:.78);if(!u)a.mag--;ev.u=u?1:0;const D=[];for(let i=0;i<9;i++){const an=i*2.4,r=Math.sqrt(i/9)*.062;const s=d.clone().cross(UP).normalize(),v=s.clone().cross(d);D.push(d.clone().addScaledVector(s,Math.cos(an)*r+rand(-.008,.008)).addScaledVector(v,Math.sin(an)*r+rand(-.008,.008)).normalize())}ev.e=this.shots(a,D,60,h=>[(h.head?14:11.5)*lerp(1,.25,sstep(9,27,h.t)),{h:h.head,w:'lmb'}])}
  else if(w==='pistol'){a.rofT=t+.24;a.mag--;ev.e=this.shots(a,[this.spread(d,.006)],90,h=>[(h.head?48:29)*lerp(1,.6,sstep(30,60,h.t)),{h:h.head,w:'lmb',ls:.3}])}
  else if(w==='nailgun'){const u=this.on(a,'free');a.rofT=t+(u?.06:.115);if(!u)a.mag--;ev.v=arr(this.spread(d,.014).multiplyScalar(10))}
  else if(w==='flamer'){a.rofT=t+.1;const q=this.on(a,'hell');ev.q=q;const R=q?14:11,o=this.eye(a);for(const b of G.actors.values()){if(b===a||b.dead||!b.hero)continue;const c=V(b.pos.x,b.pos.y+.95,b.pos.z).sub(o),l=c.length();if(l>R)continue;const fd=c.normalize().dot(d);if(fd<(l<2.5?.75:.93))continue;const F=l<1.6?1:lerp(.5,1.25,sstep(.94,.99,fd));if(!G.world.los(o,V(b.pos.x,b.pos.y+1,b.pos.z)))continue;this.hit(a,b,(q?19:11.5)*lerp(1,.75,l/R)*F,{dot:['burn',5,5],w:'lmb'})}for(const z of this.zn)if(z.hp>0&&z.src!==a&&z.p.distanceTo(o)<R)G.hitTurret(a,z,10)}
  else if(w==='staff'){a.rofT=t+.52}
  else if(w==='seal'){const f=this.on(a,'bird');a.rofT=t+(f?.2:.42);if(f)ev.f=1}
  else if(w==='spark'){a.rofT=t+.14;const o=this.eye(a);const hs=[];let from=o,dir=d,ex=new Set([a]);for(let j=0;j<3;j++){let b=null,bs=j?7:15,bv=null,bF=1;for(const c of G.actors.values()){if(ex.has(c)||c.dead||!c.hero||c.invis)continue;const p=V(c.pos.x,c.pos.y+1.1,c.pos.z),q=p.clone().sub(from),l=q.length();if(l>(j?7:15))continue;const fd=q.clone().normalize().dot(dir);if(!j&&fd<(l<3?.8:.965))continue;if(l<bs&&G.world.los(from,p)){bs=l;b=c;bv=p;bF=j?1:l<2?1:lerp(.45,1.3,sstep(.97,.9965,fd))}}if(!b)break;ex.add(b);hs.push(b.id);this.hit(a,b,[13,6,4][j]*bF,{w:'lmb'});from=bv}ev.h=hs;if(!hs.length){const w2=G.world.ray(o,d,13);const z=this.rayActors(o,d,w2,a);if(z?.z)G.hitTurret(a,z.z,14);ev.v=arr(o.clone().addScaledVector(d,Math.min(w2,13)))}}
  if(ev.d===undefined)ev.d=0;ev.r=[+d.x.toFixed(4),+d.y.toFixed(4),+d.z.toFixed(4)];a.breakStealth?.();this.atkFx(ev,true);G.send(ev,true);if(MAG[w]&&a.mag<=0&&!this.on(a,'free'))this.after(.25,()=>this.reload(a),a)}
 reload(a){const w=a.H.wep;if(!MAG[w]||a.reT||a.mag>=MAG[w]||a.dead)return;a.reT=this.now+RELOAD[w];a.reS=this.now;play('reload',a.pos,.5)}
 melee(a,R,arc,dmg,o){const e=this.eye(a);let n=0;for(const b of this.G.actors.values()){if(b===a||b.dead||!b.hero)continue;const c=V(b.pos.x,b.pos.y+1,b.pos.z).sub(e),l=c.length();if(l>R+.4)continue;const f=V(a.aim.x,a.aim.y*.5,a.aim.z).normalize();const fd=f.dot(c.normalize());if(l>1.1&&fd<Math.cos(arc))continue;const F=l<1.1?1:lerp(.6,1.3,sstep(.8,.985,fd));if(!this.G.world.los(e,V(b.pos.x,b.pos.y+1.1,b.pos.z)))continue;n++;this.hit(a,b,dmg*F,{...o,h:F>1.15?1:0,k:o.kb?f.clone().setY(0).normalize().multiplyScalar(o.kb).setY(3):null})}for(const z of this.zn)if(z.hp>0&&z.src!==a&&z.p.distanceTo(a.pos)<R+.5){this.G.hitTurret(a,z,dmg);n++}}
 atkFx(e,auth){const a=this.G.actors.get(e.i);if(!a?.model||!a.hero)return;const fx=this.G.fx,M=a.model,w=a.H.wep,m=M.muzzle(),d=vec(e.r);a.fireT=this.now;
  if(w==='katana'){M.swing('k'+e.n,e.d);if(e.n===3)M.spin(1,Math.max(.26,e.d*.8));fx.trail(M,e.q?0xff3018:0xff6070,e.d*.8,e.q?2:1.45);{const c=this.eye(a).addScaledVector(d,.9).add(V(0,-.3,0));fx.crescent(()=>c,d.clone(),e.q?0xff2030:e.n===3?0xffffff:0xc83848,e.n===3?1.75:1.25,.16,[.6,-.6,1.2,0][e.n])}play('slash',a.pos,.8);return}
  if(w==='hammer'){M.swing('h'+e.n,.8);fx.trail(M,0xffd9a0,.6);play('heavy',a.pos,.9);return}
  M.kick=w==='sniper'||w==='shotgun'?1.6:w==='flamer'?.15:.6;if(M._v>.3&&w!=='flamer'&&w!=='spark')play(w,a.pos,.8);
  if(e.e){const big=w==='sniper'||w==='shotgun';fx.muzzle(m,d,w==='pistol'?0x80ffc0:0xffb050,big?1.6:.8);for(const q of e.e){const p=vec(q);const c=w==='pistol'?0x50ffa8:e.z?0xff4030:0xffc070;if(w==='sniper'){fx.B.add(m,p,c,e.z?.05:.022,.35,{m:e.z?6:3})}else fx.B.add(m,p,c,.013,.3,{sp:330,len:w==='shotgun'?3:7,m:4});if(q[3]===2)fx.impact(p,null,'flesh');else if(q[3])fx.impact(p,d.clone().negate())}}
  else if(w==='nailgun'){fx.muzzle(m,d,0xffd080,.4);this.proj({src:a,auth,...this.st0(a,m,vec(e.v).normalize()),sp:95,sz:.022,c:0xffc060,glow:6,life:1.3,r:.17,trail:0xffa040,hit:h=>this.hit(a,h,h.head?24:14,{h:h.head,w:'lmb'})})}
  else if(w==='flamer'){for(let i=0;i<(e.q?4:3);i++)fx.fire(m.clone().addScaledVector(d,.1),this.spread(d,.07),e.q?1.5:1,e.q?0xffe0a0:0xffb040,e.q?0xff1000:0xff3208);fx.flash(m.clone().addScaledVector(d,2),0xff7020,20,.16,12)}
  else if(w==='staff'){M.swing('cast',.42);this.proj({src:a,auth,...this.st0(a,m,d),sp:58,sz:.1,c:0x9a70ff,glow:6,life:2,r:.36,home:.5,glowT:0x7040ff,hit:h=>this.hit(a,h,h.head?66:50,{h:h.head,w:'lmb'}),boom:p=>{fx.burst(p,10,{c:0xb090ff,c1:0x4010c0,sp:5,l:.4});fx.flash(p,0x8050ff,18,.15,8)}});fx.flash(m,0x8050ff,30,.14,10);fx.sigil(m,.55,0x9a60ff,.3,{dir:d,c2:0x70f0ff,sp:9,n:6,k:2})}
  else if(w==='spark'){M.sw??=null;if(!M.sw||M.sw.t>.6)M.swing('cast',.35);let f=m;for(const id of e.h??[]){const b=this.G.actors.get(id);if(!b)continue;const p=V(b.pos.x,b.pos.y+1.1,b.pos.z);fx.bolt(f,p,0x80d4ff,.03,.12,.3);fx.burst(p,3,{c:0xa0e0ff,sp:4,l:.25});f=p}if(e.v){fx.bolt(m,vec(e.v),0x60b8ff,.018,.09,.4)}fx.flash(m,0x60b0ff,10,.08,8)}
 }
 // 판정은 조준선 그대로 날아가고, 눈에 보이는 탄만 총구에서 시작해 합쳐진다
 st0(a,m,d){const p=this.eye(a).addScaledVector(d,.6);return{p,d:d.clone(),vo:m?.isVector3&&m.distanceTo(p)<3?m.clone().sub(p):null}}
 // ---- 무영
 dash(a,d,sp,t,o={}){a.dashT=this.now+t;a.dashV=d.clone().normalize().multiplyScalar(sp);a.dashO=o}
 // ---- 세라
 // ---- 강혁
 // ---- 서린
 seorin_shift(a,o,d,p,A){play('hook',a.pos);const w=this.G.world,t=w.ray(o,d,48);const q=o.clone().addScaledVector(d,t);this.G.fx.B.add(a.model?.muzzle()??o,q,0xd0c090,.02,.6,{m:1.5});if(!A)return;if(t>=47.5){a.cd.shift=this.now+1.2;return}const D=q.clone().sub(a.pos);const l=D.length();a.hookP=q;a.hookT=this.now+Math.min(1.3,l/26)}
 // ---- 태산
 // ---- 이그니스
 pool(a,c,r,dur,A,w){this.zone({src:a,p:c,r,d:dur,every:.4,auth:A,ring:this.G.fx.ring(c,r,0xff5010,dur,{zone:1,m:1.2}),vis:()=>{for(let i=0;i<2;i++){const n=rand(6.28),q=Math.sqrt(Math.random())*r;const x=c.x+Math.cos(n)*q,z=c.z+Math.sin(n)*q;this.G.fx.A.add({p:V(x,this.G.world.floor(x,z,c.y+1)+.1,z),v:V(0,rand(1.2,2.8),0),l:rand(.4,.8),s:.35,s1:.12,c:0xffb050,c1:0xff2000,k:1,a:.6,m:2})}},tick:()=>{for(const b of this.G.actors.values())if(b!==a&&!b.dead&&b.hero&&Math.hypot(b.pos.x-c.x,b.pos.z-c.z)<r&&Math.abs(b.pos.y-c.y)<2)this.hit(a,b,17,{dot:['burn',5,4],w})}})}
 // ---- 윤슬
 yunseul_shift(a,o,d,p,A,e){a.st.evade=this.now+.34;play('dash',a.pos);if(A){const f=e.m?vec(e.m):V(-d.x,0,-d.z).normalize();a.vel.set(f.x*17,6.2,f.z*17);a.gr=false;a.air=this.now+.4}}
 // ---- 도겸
 turret(a,c,A,yaw){const g=new THREE.Group();const M=(c,r=.5,m=.6)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});const add=(G,ge,m,x,y,z,rx=0)=>{const q=new THREE.Mesh(ge,m);q.position.set(x,y,z);q.rotation.x=rx;q.castShadow=true;G.add(q);return q};for(let i=0;i<3;i++){const n=i*2.094,l=add(g,new THREE.CylinderGeometry(.03,.045,.62,6),M(0x222426),Math.sin(n)*.2,.27,Math.cos(n)*.2);l.rotation.set(Math.cos(n)*-.7,0,Math.sin(n)*.7)}const h=new THREE.Group();h.position.y=.72;g.add(h);add(h,new THREE.BoxGeometry(.32,.26,.42),M(0xd98a12,.55,.2),0,0,0);add(h,new THREE.CylinderGeometry(.035,.035,.5,8),M(0x222426),.07,0,-.4,Math.PI/2);add(h,new THREE.CylinderGeometry(.035,.035,.5,8),M(0x222426),-.07,0,-.4,Math.PI/2);add(h,new THREE.SphereGeometry(.05,10,8),new THREE.MeshStandardMaterial({color:0,emissive:0xff3010,emissiveIntensity:6}),0,.1,-.21);g.position.copy(c);this.G.scene.add(g);play('place',c);const mine=this.zn.filter(z=>z.tur&&z.src===a&&!z.dying);if(mine.length>=(this.on(a,'free')?3:2))mine[0].d=0;
  return this.zone({tur:1,src:a,p:c,r:22,d:20,every:.2,hp:110,auth:A,g,h,uid:a.id+'-'+(a.tn=(a.tn??0)+1),tick:z=>{let b=null,bd=22;const o=c.clone().add(V(0,.85,0));for(const x of this.G.actors.values()){if(x===a||x.dead||!x.hero||x.invis)continue;const q=V(x.pos.x,x.pos.y+1.1,x.pos.z),D=q.distanceTo(o);if(D<bd&&this.G.world.los(o,q)){bd=D;b=x}}z.tg=b;if(b&&!a.dead||b){const q=V(b.pos.x,b.pos.y+1.1,b.pos.z);this.hit(a,b,this.on(a,'free')?7:4.4,{w:'e'});const e={k:'t',i:a.id,u:z.uid,p:arr(q)};this.turFx(e);this.G.send(e,true)}}})}
 turFx(e){const z=this.zn.find(q=>q.uid===e.u);if(!z)return;const q=vec(e.p),o=z.p.clone().add(V(0,.72,0));z.h.lookAt(q);z.h.rotateY(Math.PI);const d=q.clone().sub(o).normalize();o.addScaledVector(d,.65);this.G.fx.muzzle(o,d,0xffb050,.5);this.G.fx.B.add(o,q,0xffc070,.012,.15,{sp:300,len:5});play('nailgun',z.p,.7)}
 dogyeom_e(a,o,d,p,A){const f=V(d.x,0,d.z).normalize();const w=this.G.world;const t=Math.min(1.8,w.ray(o,f,2.4)-.4);const c=a.pos.clone().addScaledVector(f,t);c.y=w.floor(c.x,c.z,a.pos.y+1);this.turret(a,c,A)}
 // ---- 아린
 // ---- 레드
 red_e(a,o,d,p,A){play('place',a.pos);const c=a.pos.clone();const g=new THREE.Group();const m=new THREE.MeshStandardMaterial({color:0x3a3c40,roughness:.4,metalness:.9});const t=new THREE.Mesh(new THREE.TorusGeometry(.42,.035,6,20),m);t.rotation.x=Math.PI/2;g.add(t);for(let i=0;i<12;i++){const k=new THREE.Mesh(new THREE.ConeGeometry(.03,.16,5),m),n=i/12*6.28;k.position.set(Math.cos(n)*.42,.08,Math.sin(n)*.42);g.add(k)}g.position.copy(c).add(V(0,.05,0));g.traverse(q=>q.castShadow=true);this.G.scene.add(g);const mine=this.zn.filter(z=>z.trap&&z.src===a);if(mine.length>=2)mine[0].d=0;this.zone({trap:1,src:a,p:c,r:1.3,d:40,every:.1,auth:A,g,uid:a.id+'t'+(a.tr=(a.tr??0)+1),tick:z=>{if(z.t<.6)return;for(const b of this.G.actors.values())if(b!==a&&!b.dead&&b.hero&&b.pos.distanceTo(c)<1.35){this.hit(a,b,65,{st:{root:.9,reveal:3},w:'e'});z.d=0;const e={k:'y',i:a.id,u:z.uid};this.G.send(e);this.G.fx.impact(c);play('hook',c,1.4);break}}})}
 // ---- 매 프레임
 update(dt){const t=this.now,G=this.G,fx=G.fx;if(this.tm.length){const r=this.tm.filter(x=>x[0]<=t);this.tm=this.tm.filter(x=>x[0]>t);for(const x of r)if(!x[2]?.gone)x[1]()}
  for(const p of this.pr){if(p.done)continue;p.t+=dt;if(p.stuck){if(p.stuck!==1){if(p.stuck.dead||p.stuck.gone)p.stuck=1;else p.p.set(p.stuck.pos.x,p.stuck.pos.y+1.1,p.stuck.pos.z)}p.m.position.copy(p.p);p.m.scale.setScalar(p.sz*(1+.5*Math.sin(p.t*40)));if(t>=p.fuse){p.done=1;p.boom?.(p.p)}continue}
   if(p.home&&p.src){let b=null,bs=.965;for(const a of G.actors.values()){if(a===p.src||a.dead||!a.hero||a.invis)continue;const c=V(a.pos.x,a.pos.y+1.1,a.pos.z).sub(p.p),l=c.length();if(l<22&&l>.5){const k=c.divideScalar(l).dot(p.d);if(k>bs){bs=k;b=c}}}if(b)p.d.lerp(b,p.home*dt*5).normalize()}
   p.vel??=p.d.clone().multiplyScalar(p.sp);if(p.home)p.vel.copy(p.d).multiplyScalar(p.sp);p.vel.y-=p.grav*dt;const l=p.vel.length()*dt,d=p.vel.clone().normalize(),o={};const w=p.ghost&&!p.bounce?l+1:G.world.ray(p.p,d,l+.05,o);const h=p.ghost?null:this.rayActors(p.p,d,Math.min(w,l),p.src,p.r);const old=p.p.clone();
   if(h){p.p.addScaledVector(d,h.t);if(p.stick){p.stuck=h.a??1;p.fuse=t+1;continue}if(p.auth)p.hit?.(h);p.done=1;p.boom?.(p.p.clone());if(!p.boom)fx.impact(p.p,null,'flesh')}
   else if(w<=l){p.p.addScaledVector(d,Math.max(0,w-.06));if(p.bounce){p.vel.reflect(o.n).multiplyScalar(p.bounce)}else if(p.stick){p.stuck=1;p.fuse=t+1;play('place',p.p,.6)}else{p.done=1;p.boom?.(p.p.clone());if(!p.boom)fx.impact(p.p,o.n)}}
   else p.p.addScaledVector(d,l);
   if(p.t>p.life&&!p.done&&!p.stick){p.done=1;if(!p.ghost||p.bounce)p.boom?.(p.p.clone())}else if(p.stick&&p.t>p.life&&!p.stuck){p.stuck=1;p.fuse=t}
   p.m.position.copy(p.p);if(p.vo&&p.t<.16)p.m.position.addScaledVector(p.vo,1-p.t/.16);if(p.g)p.g.position.copy(p.m.position);if(p.trail)fx.B.add(old,p.p,p.trail,.02,.14,{m:2.5});if(p.glowT&&Math.random()<.8)fx.A.add({p:p.p.clone().add(V(rand(-.08,.08),rand(-.08,.08),rand(-.08,.08))),v:V(rand(-.6,.6),rand(-.4,.8),rand(-.6,.6)),l:.35,s:p.sz*1.5,s1:.02,c:p.glowT,m:2.5});if(p.smoke&&Math.random()<p.smoke)fx.smoke(p.p,1.01,{s:p.sz*1.5,s1:p.sz*5,sp:.3,l:.8,a:.35,r:.05});if(p.arc)fx.bolt(p.p,p.p.clone().add(V(rand(-.6,.6),rand(-.6,.6),rand(-.6,.6))),0x80d0ff,.015,.08,.1);if(p.chain?.model)fx.B.add(p.chain.model.muzzle(),p.p,0x909098,.025,.03,{m:.8})}
  this.pr=this.pr.filter(p=>{if(p.done){G.scene.remove(p.m);if(p.g)G.scene.remove(p.g);p.m.material.dispose();return false}return true});
  for(const z of this.zn){z.t+=dt;if(z.t<z.d&&!(z.src.gone)){z.vis?.(z);if(z.auth&&z.t>=z.next){z.next+=z.every*(z.tur&&this.on(z.src,'free')?.5:1);z.tick(z)}}}
  this.zn=this.zn.filter(z=>{if(z.t>=z.d||z.src.gone||(z.p===z.src.pos&&(z.src.dead||z.src.hero!==z.hid))||z.hp<=0){if(z.hp<=0){fx.boom(z.p.clone().add(V(0,.5,0)),1.6)}this.endZone(z);return false}return true})}
}
