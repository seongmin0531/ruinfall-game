// 영화풍 후처리: SSAO, 높이 안개+태양 산란, 빛줄기, 블룸, 필름 톤, FXAA
import * as THREE from 'three';
const VS=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const mk=(fs,u)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'precision highp float;varying vec2 vUv;\n'+fs,uniforms:Object.fromEntries(Object.entries(u).map(([k,v])=>[k,{value:v}])),depthTest:false,depthWrite:false,toneMapped:false});
const REC=`uniform mat4 ip;uniform mat4 iv;vec3 vpos(vec2 u,float d){vec4 p=ip*vec4(u*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}`;
export class Post{
 constructor(r,sunDir){this.r=r;this.sun=sunDir.clone();this.scale=1;this.q={ao:true,rays:true,msaa:0};this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.quad);
  this.mAO=mk(`uniform sampler2D tD;uniform vec2 px;${REC}
   float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
   void main(){float d=texture2D(tD,vUv).x;if(d>=1.){gl_FragColor=vec4(1.);return;}vec3 p=vpos(vUv,d);
    vec3 r1=vpos(vUv+vec2(px.x,0.),texture2D(tD,vUv+vec2(px.x,0.)).x)-p,r2=p-vpos(vUv-vec2(px.x,0.),texture2D(tD,vUv-vec2(px.x,0.)).x);
    vec3 u1=vpos(vUv+vec2(0.,px.y),texture2D(tD,vUv+vec2(0.,px.y)).x)-p,u2=p-vpos(vUv-vec2(0.,px.y),texture2D(tD,vUv-vec2(0.,px.y)).x);
    vec3 dx=abs(r1.z)<abs(r2.z)?r1:r2,dy=abs(u1.z)<abs(u2.z)?u1:u2;vec3 n=normalize(cross(dx,dy));
    float R=clamp(.9*.9/-p.z,.004,.12),a=h(gl_FragCoord.xy)*6.283,o=0.;
    for(int i=0;i<10;i++){float f=(float(i)+.5)/10.;a+=2.399963;vec2 s=vUv+vec2(cos(a)*px.y/px.x*0.+cos(a)*px.x/px.y,sin(a))*R*sqrt(f);vec3 q=vpos(s,texture2D(tD,s).x)-p;float l=length(q);o+=max(0.,dot(n,q)/(l+.001)-.12)*smoothstep(1.6,.2,l);}
    gl_FragColor=vec4(clamp(1.-o*.21,0.,1.));}`,{tD:null,px:new THREE.Vector2(),ip:new THREE.Matrix4(),iv:new THREE.Matrix4()});
  this.mBlur=mk(`uniform sampler2D t;uniform vec2 px;void main(){float s=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++)s+=texture2D(t,vUv+(vec2(x,y)+.5)*px).x;gl_FragColor=vec4(s/16.);}`,{t:null,px:new THREE.Vector2()});
  this.mDown=mk(`uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);
    c+=texture2D(t,vUv).rgb*.25;c+=(texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px).rgb)*.1875;
    c=clamp(c,0.,60.);if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.9,2.6,l);c/=1.+l*.06;}gl_FragColor=vec4(c,1.);}`,{t:null,px:new THREE.Vector2(),first:0});
  this.mUp=mk(`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=(texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv-px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv-px*vec2(0.,1.)).rgb)*2.;c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb;gl_FragColor=vec4(c/16.*.82,1.);}`,{t:null,px:new THREE.Vector2()});this.mUp.blending=THREE.AdditiveBlending;this.mUp.transparent=true;
  this.mRay=mk(`uniform sampler2D t,tD;uniform vec2 sp;uniform float k;void main(){vec2 d=(sp-vUv)/28.;vec2 u=vUv;float w=1.;vec3 c=vec3(0.);u+=d*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5);for(int i=0;i<28;i++){if(texture2D(tD,u).x>=1.){vec3 s=min(texture2D(t,u).rgb,vec3(6.));float g=1.-smoothstep(0.,.55,length(u-sp));c+=s*w*g;}w*=.955;u+=d;}gl_FragColor=vec4(c/28.*k,1.);}`,{t:null,tD:null,sp:new THREE.Vector2(),k:0});
  this.mComp=mk(`uniform sampler2D t,tD,tA,tB,tR;uniform vec3 sun,cp;uniform float useA,useR,hurt,gray,time,exposure,punch;uniform vec4 fl;${REC}
   vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b*x,0.,1.);}
   void main(){vec2 q=vUv-.5;float d=texture2D(tD,vUv).x;vec3 c=texture2D(t,vUv).rgb;if(punch>.01){vec2 o=q*punch*.075;c=vec3(texture2D(t,vUv-o).r,(c.g+texture2D(t,vUv-o*.5).g)*.5,(c.b+texture2D(t,vUv+o*.6).b)*.5);}
    vec3 p=vpos(vUv,d);vec3 wd=normalize((iv*vec4(vpos(vUv,.5),0.)).xyz);float sd=max(dot(wd,sun),0.);
    vec3 fc=mix(vec3(.30,.36,.46),vec3(1.5,.86,.48),pow(sd,5.)*.85)+vec3(1.6,.9,.45)*pow(sd,40.)*.35;
    if(d<1.){float ao=useA>.5?texture2D(tA,vUv).x:1.;float L=length(p);c*=mix(ao,1.,smoothstep(60.,160.,L));
     vec3 w=cp+wd*L;float hf=exp(-max(cp.y*.5+w.y*.5,0.)*.045);float f=1.-exp(-pow(L*.0043,1.25)*(.45+hf));c=mix(c,fc,clamp(f,0.,.93));}
    else{float hz=exp(-max(wd.y,0.)*9.);c=mix(min(c,vec3(30.)),fc,hz*.75);}
    c+=texture2D(tB,vUv).rgb*.16;if(useR>.5)c+=texture2D(tR,vUv).rgb;
    c*=exposure;c=aces(c);
    float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.08);c=mix(c*vec3(.95,1.0,1.06),c*vec3(1.05,1.0,.94),smoothstep(.12,.7,l));
    c*=1.-dot(q,q)*.62;c=mix(c,vec3(l)*vec3(.75,.8,.9),gray);c=mix(c,vec3(.55,.02,.01),hurt*smoothstep(.12,.55,dot(q,q)*1.5));
    c=mix(c,fl.rgb,fl.a*(.35+.65*smoothstep(0.,.5,dot(q,q)*2.)));c=pow(c,vec3(1./2.2));gl_FragColor=vec4(c,dot(c,vec3(.3,.59,.11)));}`,{t:null,tD:null,tA:null,tB:null,tR:null,sun:this.sun,cp:new THREE.Vector3(),useA:1,useR:1,hurt:0,gray:0,time:0,exposure:1,punch:0,fl:new THREE.Vector4(1,1,1,0),ip:new THREE.Matrix4(),iv:new THREE.Matrix4()});
  this.mFx=mk(`uniform sampler2D t;uniform vec2 px;uniform float time;void main(){vec4 M=texture2D(t,vUv);float a=texture2D(t,vUv+px*vec2(-1.,-1.)).a,b=texture2D(t,vUv+px*vec2(1.,-1.)).a,c=texture2D(t,vUv+px*vec2(-1.,1.)).a,e=texture2D(t,vUv+px).a;
    float mn=min(M.a,min(min(a,b),min(c,e))),mx=max(M.a,max(max(a,b),max(c,e)));vec3 o=M.rgb;
    if(mx-mn>max(.045,mx*.11)){vec2 d=vec2(-((a+b)-(c+e)),(a+c)-(b+e));float rd=max((a+b+c+e)*.03125,.0078);d=clamp(d/(min(abs(d.x),abs(d.y))+rd),-8.,8.)*px;
     vec3 A=.5*(texture2D(t,vUv-d/6.).rgb+texture2D(t,vUv+d/6.).rgb),B2=A*.5+.25*(texture2D(t,vUv-d*.5).rgb+texture2D(t,vUv+d*.5).rgb);float lb=dot(B2,vec3(.3,.59,.11));o=(lb<mn||lb>mx)?A:B2;}
    else{o+=(M.rgb-.25*(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb))*.35;}
    float g=fract(sin(dot(gl_FragCoord.xy+fract(time)*91.,vec2(12.9898,78.233)))*43758.5453)-.5;o+=g*.022;gl_FragColor=vec4(o,1.);}`,{t:null,px:new THREE.Vector2(),time:0});
  this.resize()}
 rt(w,h,o={}){return new THREE.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{type:THREE.HalfFloatType,depthBuffer:false,...o})}
 resize(){const s=this.r.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(this.scale).floor();for(const k of ['main','ao','ao2','ray','ldr'])this[k]?.dispose();this.bl?.forEach(b=>b.dispose());
  this.w=s.x=Math.max(64,s.x);this.h=s.y=Math.max(64,s.y);this.main=this.rt(s.x,s.y,{depthBuffer:true,samples:this.q.msaa});this.main.depthTexture=new THREE.DepthTexture(s.x,s.y,THREE.UnsignedIntType);
  this.ao=this.rt(s.x/2,s.y/2,{type:THREE.UnsignedByteType});this.ao2=this.rt(s.x/2,s.y/2,{type:THREE.UnsignedByteType});this.ray=this.rt(s.x/4,s.y/4);this.ldr=this.rt(s.x,s.y,{type:THREE.UnsignedByteType});this.bl=[];let w=s.x/2,h=s.y/2;for(let i=0;i<5;i++){this.bl.push(this.rt(w,h));w/=2;h/=2}}
 pass(m,t,keep){this.quad.material=m;this.r.setRenderTarget(t);this.r.autoClear=!keep;this.r.render(this.sc,this.cam);this.r.autoClear=true}
 render(scene,cam,time){const r=this.r,D=this.main.depthTexture;r.setRenderTarget(this.main);r.render(scene,cam);this.info={calls:r.info.render.calls,tris:r.info.render.triangles};
  if(this.q.ao){const u=this.mAO.uniforms;u.tD.value=D;u.px.value.set(1/this.w,1/this.h);u.ip.value.copy(cam.projectionMatrixInverse);this.pass(this.mAO,this.ao);this.mBlur.uniforms.t.value=this.ao.texture;this.mBlur.uniforms.px.value.set(2/this.w,2/this.h);this.pass(this.mBlur,this.ao2)}
  let src=this.main;this.bl.forEach((b,i)=>{const u=this.mDown.uniforms;u.t.value=src.texture;u.px.value.set(1/src.width,1/src.height);u.first.value=i?0:1;this.pass(this.mDown,b);src=b});
  for(let i=4;i>0;i--){const u=this.mUp.uniforms;u.t.value=this.bl[i].texture;u.px.value.set(1/this.bl[i].width,1/this.bl[i].height);this.pass(this.mUp,this.bl[i-1],true)}
  const sp=this.sun.clone().multiplyScalar(500).add(cam.position).project(cam);const f=cam.getWorldDirection(new THREE.Vector3()).dot(this.sun);const ry=this.q.rays&&f>.15;
  if(ry){const u=this.mRay.uniforms;u.t.value=this.main.texture;u.tD.value=D;u.sp.value.set(sp.x*.5+.5,sp.y*.5+.5);u.k.value=Math.min(1,(f-.15)*2)*.22;this.pass(this.mRay,this.ray)}
  const c=this.mComp.uniforms;c.t.value=this.main.texture;c.tD.value=D;c.tA.value=this.ao2.texture;c.tB.value=this.bl[0].texture;c.tR.value=this.ray.texture;c.useA.value=+this.q.ao;c.useR.value=+ry;c.cp.value.copy(cam.position);c.ip.value.copy(cam.projectionMatrixInverse);c.iv.value.copy(cam.matrixWorld);c.time.value=time;
  this.pass(this.mComp,this.ldr);this.mFx.uniforms.t.value=this.ldr.texture;this.mFx.uniforms.px.value.set(1/this.w,1/this.h);this.mFx.uniforms.time.value=time;this.pass(this.mFx,null)}
}
