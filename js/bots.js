// 봇: 길찾기 + 교전. 방장 브라우저에서만 돈다.
import {V,rand,clamp,angDiff} from './util.js';
const RNG={katana:1.8,hammer:2.4,shotgun:6,flamer:5.5,spark:9,pistol:15,nailgun:17,staff:19,rifle:22,sniper:48};
const USE={muyeong:{rmb:[5,24],shift:[4,11],e:[12,45],q:[0,8]},sera:{rmb:[4,28],shift:[0,6],e:[2,22],q:[4,45]},kang:{rmb:0,shift:[25,90],e:[7,22],q:[8,50]},seorin:{rmb:0,shift:[0,9],e:[10,60],q:[8,90]},taesan:{rmb:[2,16],shift:[4,14],e:[0,8.5],q:[0,9]},ignis:{rmb:[4,18],shift:[9,22],e:[0,5],q:[0,9]},yunseul:{rmb:[3,26],shift:[0,5],e:[0,30],q:[0,16]},dogyeom:{rmb:[4,20],shift:[0,6],e:[0,26],q:[0,24]},arin:{rmb:[4,24],shift:[8,20],e:[4,22],q:[0,10]},red:{rmb:[6,19],shift:[8,18],e:[0,10],q:[0,11]}};
export const BOTN=['까마귀','서리','폭풍','황혼','늑대','백야','흑요석','여명','잔불','송곳'];
export function botStep(G,a,dt){const b=a.b??={next:0,path:[],pi:0,seen:0,err:V(),strafe:1,reT:0,stuck:0,last:a.pos.clone()};const t=G.t,D=a.diff??G.opt.diff??1,skill=[.24,.15,.045][D],react=[1.3,.85,.25][D];
 if(t>b.next){b.next=t+.22+Math.random()*.1;let best=null,bs=1e9;const e=G.combat.eye(a);for(const c of G.actors.values()){if(c===a||c.dead||!c.hero||(c.invis&&c.pos.distanceTo(a.pos)>4)||c.prot>t)continue;const d=c.pos.distanceTo(a.pos);const s=d+(c===b.tg?-9:0)+(c.hp/c.H.hp)*9+(a.hurtBy===c.id&&t-a.lastHurt<3?-14:0);if(s+(D<2&&!c.bot?[16,7][D]:0)<bs&&d<[60,85,130][D]){best=c;bs=s}}
  if(best!==b.tg){b.tg=best;b.seen=0}b.los=false;if(best){const q=V(best.pos.x,best.pos.y+1.1,best.pos.z);b.los=G.world.los(e,q);if(b.los)b.seen||=t}
  if(b.los===false)b.seen=0;const low=a.hp<a.H.hp*.35;let goal=null;if(low&&Math.random()<.9){let m=1e9;for(const p of G.world.packs)if(p.t<=t){const d=p.p.distanceTo(a.pos);if(d<m&&d<60){m=d;goal=p.p}}}
  b.heal=!!goal;goal??=best?.pos;if(goal&&(!b.los||b.heal)&&(t>b.reT||b.pi>=b.path.length)){b.reT=t+1.6+Math.random();b.path=G.world.path(a.pos,goal);b.pi=0}
  if(!goal&&b.pi>=b.path.length){b.path=G.world.path(a.pos,G.world.spawn());b.pi=0}
  if(Math.random()<.17)b.strafe*=-1;b.err.set(rand(-1,1),rand(-1,1),rand(-1,1)).multiplyScalar(skill);
  if(a.pos.distanceTo(b.last)<.25&&!b.los){if(++b.stuck>4){b.jump=true;b.stuck=0;b.reT=0;b.strafe*=-1;b.un=t+.5}}else b.stuck=0;b.last.copy(a.pos)}
 const T=b.tg&&!b.tg.dead?b.tg:null;const w=V();let look=null,fire=false;const wz=a.zoom;a.zoom=false;
 if(T&&b.los){const d=T.pos.distanceTo(a.pos),R=RNG[a.H.wep];const lead={staff:58,nailgun:95}[a.H.wep];look=V(T.pos.x,T.pos.y+1.15,T.pos.z);if(lead)look.addScaledVector(V(T.vel.x,0,T.vel.z),d/lead);const dir=look.clone().sub(G.combat.eye(a)).normalize().addScaledVector(b.err,wz?(a.H.wep==='sniper'?.3:.65):1).normalize();
  const f=V(T.pos.x-a.pos.x,0,T.pos.z-a.pos.z).normalize(),s=V(-f.z,0,f.x);if(!b.heal){if(d>R){w.add(f);if(R<7&&d>5)w.addScaledVector(s,b.strafe*.75)}else if(d<R*.55&&R>5)w.addScaledVector(f,-.8);w.addScaledVector(s,b.strafe*(d>R*1.6?.2:.7));const TR=RNG[T.H.wep];if(D>1&&R>10&&TR<7&&d<TR+7)w.addScaledVector(f,-1.4)}
  // 잘하는 봇: 상대의 큰 기술을 보고 회피기로 흘린다
  if(D>1&&T.sawC!==undefined&&t-T.sawC<.3&&b.dg!==T.sawC){b.dg=T.sawC;if(Math.random()<.65){b.strafe*=-1;if(['muyeong','arin','red','yunseul'].includes(a.hero)&&G.combat.can(a,'shift')){a.wish=a.hero==='muyeong'?f.clone():s.clone().multiplyScalar(b.strafe);G.combat.cast(a,'shift')}else b.jump=true}}
  const ty=Math.atan2(-dir.x,-dir.z),tp=Math.asin(clamp(dir.y,-1,1));const k=1-Math.exp(-[2.6,4.2,13][D]*dt);a.yaw+=angDiff(a.yaw,ty)*k;a.pitch+=(tp-a.pitch)*k;const off=Math.abs(angDiff(a.yaw,ty));const mx={katana:3.8,hammer:4.4,shotgun:16,flamer:9,spark:14.5,pistol:55,nailgun:60,staff:60,rifle:90,sniper:200}[a.H.wep];
  if(t-b.seen>react&&off<.2&&d<mx)fire=D>1||(t+a.id.charCodeAt(3)*.37)%2.2<[.8,1.25][D];if(a.H.wep==='sniper'?d>7:(a.H.wep==='rifle'&&d>28)){a.zoom=true}
  if(t-b.seen>react){for(const q of['q','e','rmb','shift']){const u=USE[a.hero][q];if(!u||d<u[0]||d>u[1]||!G.combat.can(a,q)||Math.random()>dt*(q==='q'?.9:.55)*[.25,.6,3][D])continue;if(D>1&&a.hero==='taesan'&&q==='rmb'&&!(G.t-T.fireT<.4))continue;if(a.hero==='yunseul'&&q==='e'&&a.hp>a.H.hp*.75)continue;a.wish=w.clone();a.aimP=V(T.pos.x,T.pos.y+.2,T.pos.z);if(a.hero==='sera'&&q==='shift')a.wish=f.clone().negate();G.combat.cast(a,q);break}}}
 if((!T||!b.los||b.heal)&&b.pi<b.path.length){const p=b.path[b.pi],x=p.x-a.pos.x,z=p.z-a.pos.z,l=Math.hypot(x,z);if(l<1.8)b.pi++;else{w.set(x/l,0,z/l);if(!look){a.yaw+=angDiff(a.yaw,Math.atan2(-x,-z))*(1-Math.exp(-7*dt));a.pitch*=.95}}}
 if(b.un>t)w.add(V(-w.z,0,w.x).multiplyScalar(b.strafe*1.5));if(w.lengthSq()>1)w.normalize();
 const jump=b.jump||(T&&b.los&&a.gr&&Math.random()<dt*(D>1?.25:.07));b.jump=false;a.zoomT=a.zoom?(a.zoomT??0)+dt:0;a.runK=!T||!b.los||b.heal||T.pos.distanceTo(a.pos)>RNG[a.H.wep]*1.5+4;return{w,jump,fire}}
