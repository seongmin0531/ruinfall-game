// 모든 소리는 코드로 합성 (외부 음원 없음)
let A,out,rev,noise,L={x:0,y:0,z:0,r:{x:1,z:0}};export let volume=.7;
export function setVol(v){volume=v;if(out)out.gain.value=v}
export function initAudio(){if(A){A.resume();return}A=new(window.AudioContext||webkitAudioContext)();out=A.createGain();out.gain.value=volume;const c=A.createDynamicsCompressor();c.threshold.value=-16;c.ratio.value=5;out.connect(c).connect(A.destination);noise=A.createBuffer(1,A.sampleRate*2,A.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const ir=A.createBuffer(2,A.sampleRate*1.8,A.sampleRate);for(let k=0;k<2;k++){const q=ir.getChannelData(k);for(let i=0;i<q.length;i++)q[i]=(Math.random()*2-1)*Math.pow(1-i/q.length,3.2)}rev=A.createConvolver();rev.buffer=ir;const rg=A.createGain();rg.gain.value=.32;rev.connect(rg).connect(out);
 const w=A.createBufferSource();w.buffer=noise;w.loop=true;const f=A.createBiquadFilter();f.type='lowpass';f.frequency.value=320;const g=A.createGain();g.gain.value=.035;const o=A.createOscillator(),og=A.createGain();o.frequency.value=.11;og.gain.value=.02;o.connect(og).connect(g.gain);o.start();w.connect(f).connect(g).connect(out);w.start()}
export function listen(p,r){L.x=p.x;L.y=p.y;L.z=p.z;L.r=r}
function node(p,v){const g=A.createGain();let k=v,pan=0;if(p){const dx=p.x-L.x,dy=p.y-L.y,dz=p.z-L.z,d=Math.hypot(dx,dy,dz);k=v/(1+d*d*.004);if(d>130||k<.004)return null;pan=d>.5?(dx*L.r.x+dz*L.r.z)/d:0;}g.gain.value=k;const s=A.createStereoPanner();s.pan.value=pan*.8;g.connect(s);s.connect(out);s.connect(rev);return g}
function nz(g,t,d,f0,f1,v,type='lowpass',q=1){const s=A.createBufferSource();s.buffer=noise;s.loop=true;const f=A.createBiquadFilter();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+d);const e=A.createGain();e.gain.setValueAtTime(v,t);e.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(f).connect(e).connect(g);s.start(t,Math.random());s.stop(t+d+.02)}
function tn(g,t,d,f0,f1,v,type='sine'){const o=A.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);const e=A.createGain();e.gain.setValueAtTime(v,t);e.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(e).connect(g);o.start(t);o.stop(t+d+.02)}
// 이어지는 소리(화염, 전류). 부르는 동안 끊김 없이 유지되고 멈추면 사라진다
const H={};export function hold(id,type,p,v=1){if(!A||A.state!=='running')return;const t=A.currentTime;let h=H[id];if(!h){const g=A.createGain();g.gain.value=0;const pn=A.createStereoPanner();g.connect(pn);pn.connect(out);const s=A.createBufferSource();s.buffer=noise;s.loop=true;const N=[s];if(type==='fire'){const a=A.createBiquadFilter();a.type='lowpass';a.frequency.value=620;a.Q.value=.6;const b=A.createBiquadFilter();b.type='bandpass';b.frequency.value=1900;b.Q.value=.5;const bg=A.createGain();bg.gain.value=.3;const l=A.createOscillator(),lg=A.createGain();l.frequency.value=6.5;lg.gain.value=230;l.connect(lg).connect(a.frequency);l.start();s.connect(a).connect(g);s.connect(b).connect(bg).connect(g);N.push(l)}else{const b=A.createBiquadFilter();b.type='bandpass';b.frequency.value=4200;b.Q.value=1.2;const m=A.createGain();m.gain.value=.5;const l=A.createOscillator(),lg=A.createGain();l.type='square';l.frequency.value=31;lg.gain.value=.5;l.connect(lg).connect(m.gain);l.start();const o=A.createOscillator(),og=A.createGain();o.type='sawtooth';o.frequency.value=62;og.gain.value=.22;o.connect(og).connect(g);o.start();s.connect(b).connect(m).connect(g);N.push(l,o)}s.start(t,Math.random());h=H[id]={g,pn,N}}
 const dx=p.x-L.x,dz=p.z-L.z,d=Math.hypot(dx,p.y-L.y,dz);h.pn.pan.value=d>.5?(dx*L.r.x+dz*L.r.z)/d*.8:0;h.g.gain.setTargetAtTime((type==='fire'?.85:.5)*v/(1+d*d*.004),t,.05);clearTimeout(h.to);h.to=setTimeout(()=>{h.g.gain.setTargetAtTime(0,A.currentTime,.09);delete H[id];setTimeout(()=>{h.N.forEach(n=>n.stop());h.pn.disconnect()},700)},240)}
const S={
 // 물
 splash:(g,t)=>{nz(g,t,.12,1800,500,.9);nz(g,t+.04,.75,900,2600,.6,'bandpass',.7);nz(g,t+.2,.9,3200,900,.3,'bandpass',.8);tn(g,t,.3,150,55,.7);for(let i=0;i<7;i++)tn(g,t+.18+Math.random()*.6,.07,500+Math.random()*700,900+Math.random()*900,.07)},
 wade:(g,t)=>{nz(g,t,.24,700,1900,.4,'bandpass',.9);for(let i=0;i<3;i++)tn(g,t+.05+Math.random()*.2,.06,420+Math.random()*500,800+Math.random()*600,.06)},
 // 로봇과 광선
 plasma:(g,t)=>{tn(g,t,.12,1500,300,.2,'sawtooth');tn(g,t,.14,2400,600,.1);nz(g,t,.07,6000,2000,.25,'bandpass',2)},
 mcannon:(g,t)=>{nz(g,t,.16,3200,260,.8);tn(g,t,.14,130,42,1);nz(g,t,.03,9000,4000,.35,'highpass')},
 missile:(g,t)=>{nz(g,t,.1,900,3600,.5,'bandpass',1);nz(g,t+.05,.8,2600,300,.5);tn(g,t,.2,160,60,.5)},
 laser:(g,t)=>{[110,165.5,221].forEach((f,i)=>tn(g,t,1.7,f*(i?1:1.02),f*.97,.24,'sawtooth'));tn(g,t,1.7,1760,1500,.07,'square');nz(g,t,1.7,5200,2600,.3,'bandpass',2)},
 mstep:(g,t)=>{tn(g,t,.2,80,30,1.1);nz(g,t,.12,900,160,.5);nz(g,t+.05,.1,2600,1800,.12,'bandpass',5)},
 mount:(g,t)=>{for(let i=0;i<4;i++){nz(g,t+i*.13,.06,2800,1500,.6,'bandpass',4);tn(g,t+i*.13,.12,140+i*30,70,.5,'square')}tn(g,t+.5,.9,90,720,.25,'sawtooth');[440,660,880].forEach((f,i)=>tn(g,t+.75+i*.08,.35,f,f,.1))},
 alarm:(g,t)=>{for(let i=0;i<3;i++)tn(g,t+i*.14,.1,980,760,.14,'square')},
 // 부서지는 맵
 crumble:(g,t)=>{nz(g,t,.5,1900,120,1);tn(g,t,.35,95,34,.9);for(let i=0;i<9;i++)nz(g,t+.05+Math.random()*.7,.07,1600+Math.random()*1500,500,.34*(1-i*.07),'bandpass',1.6);nz(g,t+.25,1.1,500,90,.4)},
 crackw:(g,t)=>{for(let i=0;i<6;i++)nz(g,t+i*.03+Math.random()*.03,.05,3200-i*250,700,.75,'bandpass',2.2);tn(g,t,.14,240,70,.5,'triangle');nz(g,t+.1,.5,1200,200,.35)},
 crunchm:(g,t)=>{nz(g,t,.3,3800,300,.8);[410,633,977,1490].forEach(f=>tn(g,t,.5,f,f*.93,.1,'square'));tn(g,t,.3,120,40,.8)},
 // 모으기와 짐승
 chargeup:(g,t)=>{tn(g,t,1,110,520,.13,'triangle');tn(g,t,1,166,784,.08);nz(g,t,1,400,3800,.11,'bandpass',4)},
 cannon:(g,t)=>{tn(g,t,.9,170,26,1.5);nz(g,t,.5,6500,200,.9);nz(g,t,.05,9000,4000,.7,'highpass');[392,587,880].forEach(f=>tn(g,t,.7,f*1.6,f*.6,.09,'sawtooth'));nz(g,t+.1,1.3,700,60,.6)},
 rail:(g,t)=>{tn(g,t,.35,3200,160,.3,'sawtooth');nz(g,t,.7,9000,900,.4,'bandpass',2);tn(g,t,.6,95,28,1.1)},
 launcher:(g,t)=>{nz(g,t,.16,1400,260,.8);tn(g,t,.18,210,60,1);nz(g,t+.06,.5,2600,700,.2,'bandpass')},
 seal:(g,t)=>{tn(g,t,.22,620,1240,.13,'triangle');tn(g,t+.03,.3,930,1500,.07);nz(g,t,.2,700,3600,.22,'bandpass',1.4)},
 whirl:(g,t)=>{for(let i=0;i<9;i++)nz(g,t+i*.075,.08,900,2600,.26,'bandpass',2.4)},
 bite:(g,t)=>{nz(g,t,.06,2600,700,.7);tn(g,t,.16,150,70,.5,'sawtooth')},
 howl:(g,t)=>{[1,1.26].forEach((k,i)=>{tn(g,t+i*.12,.32,300*k,520*k,.13,'triangle');tn(g,t+.3+i*.12,.95,530*k,410*k,.15,'triangle')});nz(g,t+.2,1,900,700,.05,'bandpass',6)},
 screech:(g,t)=>{tn(g,t,.5,2700,1650,.12,'sawtooth');tn(g,t+.02,.5,2760,1600,.1,'square');nz(g,t,.45,4200,2300,.24,'bandpass',4)},
 fwing:(g,t)=>{for(let i=0;i<4;i++)nz(g,t+i*.19,.17,260,900,.5,'bandpass',.8)},
 roar:(g,t)=>{[58,73,87].forEach((f,i)=>{tn(g,t,.35,f*.8,f*1.7,.42,'sawtooth');tn(g,t+.33,1.2,f*1.7,f*.62,.42,'sawtooth')});nz(g,t,1.6,700,240,.8,'bandpass',.8);nz(g,t+.1,1.4,240,70,.9)},
 // 마법
 arcane:(g,t)=>{[330,495,742,1110].forEach((f,i)=>{tn(g,t+i*.018,.45,f,f*1.5,.13,i%2?'triangle':'sine')});nz(g,t,.35,900,6500,.16,'bandpass',2);tn(g,t,.3,160,60,.5)},
 rune:(g,t)=>{[196,294,440,587].forEach((f,i)=>tn(g,t+i*.05,1.1,f,f*1.012,.11,'triangle'));nz(g,t,.9,400,5200,.13,'bandpass',4);tn(g,t,.9,70,110,.4)},
 aboom:(g,t)=>{tn(g,t,1.2,110,24,1.4);nz(g,t,.8,5200,130,.8);[880,1320,1760,2490].forEach((f,i)=>tn(g,t+.02*i,.9,f,f*.5,.075,'triangle'))},
 portal:(g,t)=>{tn(g,t,.55,110,640,.3,'sawtooth');nz(g,t,.6,500,4200,.3,'bandpass',3);tn(g,t+.1,.6,900,220,.13)},
 bind:(g,t)=>{for(let i=0;i<7;i++)nz(g,t+i*.028,.06,3600+i*300,2100,.35,'bandpass',7);tn(g,t,.8,72,34,1.1);[220,330].forEach(f=>tn(g,t+.05,.9,f,f*.98,.14,'sawtooth'))},
 // 불
 fwoosh:(g,t)=>{nz(g,t,.16,260,1500,.8);nz(g,t+.1,.55,1500,160,.9);tn(g,t,.45,95,38,.6)},
 fboom:(g,t)=>{nz(g,t,1.4,1500,70,1.3);nz(g,t+.05,.9,2600,500,.35,'bandpass',.6);tn(g,t,.9,75,22,1.4)},
 inferno:(g,t)=>{nz(g,t,2.6,300,1300,.8);nz(g,t+.3,2.4,900,90,.8);tn(g,t,2.2,46,30,1.1)},
 // 번개: 찢는 소리 + 우르릉
 thunder:(g,t)=>{nz(g,t,.05,11000,5000,1.1,'highpass');for(let i=0;i<4;i++)nz(g,t+.02+i*.035+Math.random()*.02,.05,7000,2200,.7,'bandpass',.8);nz(g,t+.05,1.7,1300,50,1.2);tn(g,t+.03,1.1,82,24,1.2);nz(g,t+.35,1.3,360,60,.7)},
 // 땅, 쇠, 칼
 quake:(g,t)=>{tn(g,t,1.1,58,20,1.6);for(let i=0;i<7;i++)nz(g,t+i*.05+Math.random()*.03,.14,900-i*70,180,.55);nz(g,t,1.2,420,50,.9)},
 blade:(g,t)=>{nz(g,t,.2,1500,8200,.5,'bandpass',2);tn(g,t+.02,.5,3200,2900,.08);tn(g,t+.02,.6,4870,4700,.05)},
 chain:(g,t)=>{for(let i=0;i<11;i++)nz(g,t+i*.032,.045,5200-i*160,3000,.3,'bandpass',9);nz(g,t,.35,600,2400,.3,'bandpass')},
 mech:(g,t)=>{nz(g,t,.05,3200,1500,.5,'bandpass',4);tn(g,t+.04,.22,180,420,.2,'square');nz(g,t+.24,.07,2500,1300,.5,'bandpass',4);tn(g,t+.24,.16,120,60,.6)},
 jet:(g,t)=>{nz(g,t,1.5,200,2600,.6);nz(g,t+1,1.9,2600,120,1.1);tn(g,t+.6,1.6,210,75,.3,'sawtooth')},
 // 치유, 독, 탐지, 충전
 holy:(g,t)=>{[523,659,784,1047,1319].forEach((f,i)=>tn(g,t+i*.035,1.1,f,f,.085,'sine'));nz(g,t,.7,2500,9000,.06,'highpass')},
 steam:(g,t)=>{nz(g,t,.8,5200,1500,.35,'bandpass',.6);for(let i=0;i<4;i++)tn(g,t+i*.09,.1,240+Math.random()*200,520,.12)},
 sonar:(g,t)=>{tn(g,t,.9,1180,1150,.25);tn(g,t+.02,1.1,2360,2300,.08)},
 charge:(g,t)=>{tn(g,t,.9,90,900,.25,'sawtooth');nz(g,t,.9,500,7000,.2,'bandpass',3);tn(g,t+.85,.5,70,30,1)},
 rifle:(g,t)=>{nz(g,t,.13,5200,500,.55);nz(g,t,.03,9000,3000,.4,'highpass');tn(g,t,.09,190,55,.6)},
 sniper:(g,t)=>{nz(g,t,.5,6500,220,.9);nz(g,t,.04,9000,4000,.6,'highpass');tn(g,t,.28,150,34,1);nz(g,t+.35,.05,3500,2500,.12,'bandpass',4);nz(g,t+.5,.05,2800,2200,.12,'bandpass',4)},
 shotgun:(g,t)=>{nz(g,t,.34,3800,180,1);tn(g,t,.22,130,32,1)},pistol:(g,t)=>{nz(g,t,.12,4200,700,.45);tn(g,t,.08,330,90,.4,'triangle')},nailgun:(g,t)=>{nz(g,t,.05,3500,1600,.4,'bandpass',2);tn(g,t,.05,260,120,.35,'square')},
 staff:(g,t)=>{tn(g,t,.25,900,260,.22,'triangle');tn(g,t,.3,1350,380,.12);nz(g,t,.18,3000,700,.12,'bandpass',2)},spark:(g,t)=>{nz(g,t,.08,5200,2600,.18,'bandpass',3);tn(g,t,.07,95+Math.random()*50,70,.14,'sawtooth')},flamer:(g,t)=>{nz(g,t,.2,900,420,.2,'bandpass',.7)},
 slash:(g,t)=>{nz(g,t,.17,900,4600,.34,'bandpass',1.6);tn(g,t+.03,.2,2600,2100,.035)},heavy:(g,t)=>{nz(g,t,.32,320,1500,.5,'bandpass',1.2)},flesh:(g,t)=>{nz(g,t,.11,1300,260,.6);tn(g,t,.09,170,70,.4)},
 crunch:(g,t)=>{nz(g,t,.16,2400,140,1);tn(g,t,.22,150,38,1.1);nz(g,t,.03,8000,3000,.5,'highpass')},cast:(g,t)=>{nz(g,t,.22,500,3800,.3,'bandpass',.8);tn(g,t,.26,130,48,.7)},
 boom:(g,t)=>{tn(g,t,1.3,62,20,1.5);tn(g,t,.12,320,60,1,'triangle');nz(g,t+.12,1.6,500,50,.5);nz(g,t,1.1,2200,60,1.3);tn(g,t,.7,90,24,1.4);nz(g,t,.06,8000,2000,.6,'highpass')},dash:(g,t)=>{nz(g,t,.28,600,3400,.36,'bandpass',1)},blink:(g,t)=>{tn(g,t,.25,300,1700,.2);tn(g,t,.3,1800,500,.1,'triangle');nz(g,t,.2,5000,900,.16,'bandpass')},ice:(g,t)=>{for(let i=0;i<5;i++)tn(g,t+i*.03,.4,2400+i*430,1900+i*300,.06);nz(g,t,.5,7000,1500,.24,'highpass')},
 bolt:(g,t)=>{nz(g,t,.5,7000,220,.8);nz(g,t+.05,.7,900,90,.6);tn(g,t,.2,110,40,.5,'sawtooth')},throw:(g,t)=>nz(g,t,.18,700,1900,.22,'bandpass',1.4),hook:(g,t)=>{for(let i=0;i<5;i++)nz(g,t+i*.035,.03,4200,3100,.2,'bandpass',6)},heal:(g,t)=>{[523,659,784].forEach((f,i)=>tn(g,t+i*.07,.5,f,f,.09))},shield:(g,t)=>{tn(g,t,.35,210,420,.25,'triangle');nz(g,t,.2,1800,2600,.2,'bandpass',3)},place:(g,t)=>{nz(g,t,.06,2600,1500,.35,'bandpass',3);nz(g,t+.12,.06,3300,2100,.3,'bandpass',3)},
 jump:(g,t)=>nz(g,t,.12,420,900,.12,'bandpass'),land:(g,t)=>{nz(g,t,.12,500,120,.35)},step:(g,t)=>nz(g,t,.07,700+Math.random()*350,200,.11),reload:(g,t)=>{nz(g,t,.05,2600,1800,.24,'bandpass',4);nz(g,t+.45,.05,1900,1500,.24,'bandpass',4);nz(g,t+.8,.06,3200,2300,.28,'bandpass',4)},
 hit:(g,t)=>tn(g,t,.05,1500,1150,.17,'triangle'),head:(g,t)=>{tn(g,t,.09,2300,1900,.24,'triangle');tn(g,t+.02,.12,3100,2900,.1)},kill:(g,t)=>{tn(g,t,.12,660,660,.2,'triangle');tn(g,t+.09,.26,990,990,.22,'triangle');tn(g,t+.09,.3,120,45,.5)},hurt:(g,t)=>{nz(g,t,.12,600,160,.45)},ult:(g,t)=>{tn(g,t,1.4,48,22,1.4);nz(g,t,.5,6000,120,.9);[196,294,392].forEach(f=>tn(g,t+.05,1.1,f,f*.99,.12,'sawtooth'));tn(g,t,.9,75,240,.4,'sawtooth');nz(g,t,.9,300,3600,.3,'bandpass');tn(g,t+.75,.8,58,30,1)},ready:(g,t)=>{[392,523,784].forEach((f,i)=>tn(g,t+i*.09,.35,f,f,.12,'triangle'))},
 pick:(g,t)=>{tn(g,t,.12,600,900,.16);tn(g,t+.08,.2,900,1300,.14)},beep:(g,t)=>tn(g,t,.12,880,880,.18,'square'),horn:(g,t)=>{for(const f of[98,147,196])tn(g,t,1.7,f,f*.99,.2,'sawtooth')},ui:(g,t)=>tn(g,t,.05,700,900,.08),whistle:(g,t)=>tn(g,t,.8,1900,500,.13)};
const last={};export function play(n,p,v=1){if(!A||A.state!=='running'||!S[n])return;const t=A.currentTime;const k=n+(p?'':'u');if(t-(last[k]??-1)<.018)return;last[k]=t;const g=node(p,v);if(g){S[n](g,t);setTimeout(()=>{try{g.disconnect()}catch{}},3800)}}
