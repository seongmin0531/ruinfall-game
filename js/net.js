// 방 연결: 방장 브라우저가 심판, 나머지는 직접 연결(P2P). 방장이 나가면 다음 사람이 이어받음.
const PRE='ruinfall-v1-';
export const mkCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b%31]).join('');
export class Net{
 constructor(me){this.me=me;this.isHost=true;this.con=new Map();this.gen=0;this.solo=true}
 _peer(id){return new Promise((ok,no)=>{const p=id?new Peer(id):new Peer();const t=setTimeout(()=>{p.destroy();no(new Error('timeout'))},12000);p.on('open',()=>{clearTimeout(t);ok(p)});p.on('error',e=>{if(!p.open){clearTimeout(t);p.destroy();no(e)}else this._perr?.(e)});p.on('disconnected',()=>{if(!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch{}},1500)})})}
 async host(code,gen=0){this.peer=await this._peer(PRE+code+'-'+gen);this.code=code;this.gen=gen;this.isHost=true;this.solo=false;this.con.clear();
  this.peer.on('connection',c=>{const pid=c.metadata?.id;if(typeof pid!=='string'||!/^[a-z0-9]{4,12}$/.test(pid)){c.close();return}c.on('open',()=>{let e=this.con.get(pid);if(c.label==='u'){if(e)e.u=c;else this.con.set(pid,{u:c})}else{if(!e)this.con.set(pid,e={});e.r=c;e.t=performance.now();this.onJoin?.(pid,c.metadata)}});
   c.on('data',m=>{const e=this.con.get(pid);if(e){e.t=performance.now();if(m?.k!=='hb')this.onMsg?.(m,pid)}});c.on('close',()=>{const e=this.con.get(pid);if(e&&e.r===c){this.con.delete(pid);this.onLeave?.(pid)}})});
  clearInterval(this.iv);this.iv=setInterval(()=>{for(const[id,e]of this.con)if(e.r&&performance.now()-e.t>9000){this.con.delete(id);e.r.close();e.u?.close();this.onLeave?.(id)}},2000)}
 _conn(id,label,meta){return new Promise((ok,no)=>{const c=this.peer.connect(id,{label,reliable:label==='r',serialization:'json',metadata:{id:this.me,...meta}});const t=setTimeout(()=>no(new Error('timeout')),8000);this._perr=e=>{clearTimeout(t);no(e)};c.on('open',()=>{clearTimeout(t);this._perr=null;ok(c)});c.on('error',e=>{clearTimeout(t);no(e)})})}
 async join(code,meta,gens=[0,1,2,3]){if(!this.peer||this.peer.destroyed)this.peer=await this._peer();let err;for(const g of gens){try{const r=await this._conn(PRE+code+'-'+g,'r',meta);this.r=r;this.code=code;this.gen=g;this.isHost=false;this.solo=false;this.last=performance.now();r.on('data',m=>{this.last=performance.now();this.onMsg?.(m,'host')});r.on('close',()=>this._lost());this._conn(PRE+code+'-'+g,'u',meta).then(u=>{this.u=u;u.on('data',m=>{this.last=performance.now();this.onMsg?.(m,'host')})}).catch(()=>{});
    clearInterval(this.iv);this.iv=setInterval(()=>{if(this.isHost)return;this.up({k:'hb'});if(performance.now()-this.last>7000)this._lost()},1500);return}catch(e){err=e}}throw err}
 _lost(){if(this.isHost||this.dead)return;this.dead=true;clearInterval(this.iv);try{this.r?.close();this.u?.close()}catch{}this.r=this.u=null;this.onHostLost?.()}
 // 방장 → 모두 / 참가자 → 방장
 all(m,un,except){for(const[id,e]of this.con){if(id===except)continue;const c=un&&e.u?.open?e.u:e.r;if(c?.open)try{c.send(m)}catch{}}}
 to(id,m){const e=this.con.get(id);if(e?.r?.open)e.r.send(m)}
 up(m,un){const c=un&&this.u?.open?this.u:this.r;if(c?.open)try{c.send(m)}catch{}}
 kill(){clearInterval(this.iv);this.dead=true;this.peer?.destroy()}
}
