import {Scene,PerspectiveCamera,WebGLRenderer,Group,Mesh,InstancedMesh,BoxGeometry,PlaneGeometry,CylinderGeometry,SphereGeometry,ExtrudeGeometry,Shape,BufferGeometry,Float32BufferAttribute,LineSegments,Points,ShaderMaterial,MeshStandardMaterial,MeshBasicMaterial,ShadowMaterial,DirectionalLight,HemisphereLight,Color,Object3D,Vector3,PMREMGenerator,ACESFilmicToneMapping,PCFSoftShadowMap,CanvasTexture,RepeatWrapping,MathUtils,SRGBColorSpace} from "three";
import {RoomEnvironment} from "three/examples/jsm/environments/RoomEnvironment.js";
const {lerp,clamp,smoothstep}=MathUtils;
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(4211);
export function start(canvas,{calm,onReady}){
  const r=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"high-performance"});
  r.toneMapping=ACESFilmicToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=PCFSoftShadowMap;
  const sc=new Scene(),cam=new PerspectiveCamera(30,1,.1,80);
  const pm=new PMREMGenerator(r);sc.environment=pm.fromScene(new RoomEnvironment(),.04).texture;sc.environmentIntensity=.42;
  const sun=new DirectionalLight(0xfff0dc,3.6);sun.position.set(-6,9,7.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:28});sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;sun.shadow.radius=5;
  const hemi=new HemisphereLight(0xdfe8ea,0xb9b2a6,.85);sc.add(sun,hemi);
  // Fine grain for slate and plaster
  const grain=(()=>{const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d"),d=x.createImageData(256,256);for(let i=0;i<d.data.length;i+=4){const v=120+rnd()*90;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}x.putImageData(d,0,0);x.globalAlpha=.25;for(let i=0;i<70;i++){x.strokeStyle=rnd()>.5?"#fff":"#333";x.lineWidth=.6+rnd()*2;x.beginPath();const y=rnd()*256;x.moveTo(0,y);x.bezierCurveTo(80,y+rnd()*26-13,170,y+rnd()*26-13,256,y+rnd()*14-7);x.stroke()}const t=new CanvasTexture(c);t.wrapS=t.wrapT=RepeatWrapping;return t})();
  const U={wet:{value:0},snow:{value:0}},PL=new Color(0xe9e7e1);
  // Every roof layer can fade to plain model plaster, get wet, or collect snow
  const mat=(o,snowy=0)=>{const m=new MeshStandardMaterial(o),w={value:0};m.userData.w=w;m.customProgramCacheKey=()=>"k"+snowy;m.onBeforeCompile=s=>{s.uniforms.uW=w;s.uniforms.uWet=U.wet;s.uniforms.uSnow=U.snow;
    s.vertexShader=s.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vQ;varying float vR;").replace("#include <begin_vertex>",`#include <begin_vertex>
vec4 q0=vec4(position,1.);vR=.5;
#ifdef USE_INSTANCING
q0=instanceMatrix*q0;vR=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*4375.5);
#endif
vQ=(modelMatrix*q0).xyz;`);
    s.fragmentShader=s.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vQ;varying float vR;uniform float uW,uWet,uSnow;").replace("#include <color_fragment>",`#include <color_fragment>
diffuseColor.rgb*=mix(1.,.5,uWet*${snowy.toFixed(1)});
float sn=.24+sin(vQ.x*3.1+vR*2.)*.11+sin(vQ.z*7.3+vQ.x*1.7)*.1+vR*.33;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.95,.97),smoothstep(sn,sn+.35,uSnow*.86)*${snowy.toFixed(1)});
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${PL.r.toFixed(3)},${PL.g.toFixed(3)},${PL.b.toFixed(3)}),uW);`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
roughnessFactor=mix(mix(roughnessFactor,.22,uWet*${snowy.toFixed(1)}*(1.-uSnow)),.9,uW);`).replace("#include <metalnessmap_fragment>","#include <metalnessmap_fragment>\nmetalnessFactor*=1.-uW;")};return m};
  const box=(w,h,d,m,x=0,y=0,z=0,p)=>{const b=new Mesh(new BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;p&&p.add(b);return b};
  const W=8,D=5,H=2.15,A=.72,OV=.36,RW=W+OV*2,RUN=D/2+OV,SL=RUN/Math.cos(A),RY=H+Math.tan(A)*D/2;
  const house=new Group();sc.add(house);
  // The house itself stays plaster white, like an architect's model
  const plaster=new MeshStandardMaterial({color:0xe9e7e1,roughness:.92,bumpMap:grain,bumpScale:.25});
  const sh=new Shape();sh.moveTo(-D/2,0);sh.lineTo(D/2,0);sh.lineTo(D/2,H);sh.lineTo(0,RY-.06);sh.lineTo(-D/2,H);sh.closePath();
  const body=new Mesh(new ExtrudeGeometry(sh,{depth:W,bevelEnabled:false}),plaster);body.rotation.y=Math.PI/2;body.position.x=-W/2;body.castShadow=body.receiveShadow=true;house.add(body);
  const glass=new MeshStandardMaterial({color:0x8f9b9c,roughness:.12,metalness:.1,emissive:0xffb869,emissiveIntensity:0});
  const win=(x,y,z,w,h,ry=0)=>{const g=new Group();g.position.set(x,y,z);g.rotation.y=ry;box(w+.14,h+.14,.08,plaster,0,0,0,g);box(w,h,.1,glass,0,0,.005,g).castShadow=false;box(.035,h,.13,plaster,0,0,0,g);box(w,.035,.13,plaster,0,h*.12,0,g);box(w+.24,.06,.18,plaster,0,-h/2-.08,.03,g);house.add(g)};
  win(-2.9,1.2,D/2,.82,1.15);win(-1.5,1.2,D/2,.82,1.15);win(1.75,1.2,D/2,.82,1.15);win(3.1,1.2,D/2,.82,1.15);
  win(W/2,1.2,1.2,.82,1.15,Math.PI/2);win(W/2,1.2,-1.2,.82,1.15,Math.PI/2);win(W/2,2.95,0,.66,.9,Math.PI/2);win(-W/2,1.2,1.1,.82,1.15,-Math.PI/2);win(-W/2,2.95,0,.66,.9,-Math.PI/2);
  box(1.02,1.86,.1,plaster,.15,.93,D/2+.01,house);box(.82,1.7,.12,new MeshStandardMaterial({color:0x2c393e,roughness:.45}),.15,.87,D/2+.03,house);box(1.5,.1,.7,plaster,.15,.05,D/2+.4,house);box(1.36,.08,.62,plaster,.15,2.0,D/2+.3,house);
  const chX=2.45,chZ=.95,chB=RY-Math.tan(A)*chZ;box(.78,2.25,.62,plaster,chX,chB+.5,chZ,house);box(.92,.12,.76,plaster,chX,chB+1.6,chZ,house);box(.3,.24,.3,new MeshStandardMaterial({color:0x8f4726,roughness:.85}),chX-.17,chB+1.78,chZ,house);box(.3,.2,.3,new MeshStandardMaterial({color:0x8f4726,roughness:.85}),chX+.19,chB+1.76,chZ,house);
  // Slopes: local x runs along the ridge, z runs down the roof, y points out of it
  const slope=back=>{const o=new Group();o.rotation.y=back?Math.PI:0;const g=new Group();g.position.y=RY;g.rotation.x=A;o.add(g);house.add(o);return g};
  const F=slope(0),B=slope(1),T=()=>{const g=new Group();F.add(g);return g},L=[T(),T(),T(),T(),T()];
  const mDeck=mat({color:0xffffff,roughness:.85,bumpMap:grain,bumpScale:.5}),mIce=mat({color:0x20262a,roughness:.35}),mUnd=mat({color:0x59656a,roughness:.95,bumpMap:grain,bumpScale:.3}),mCop=mat({color:0xa4532a,roughness:.36,metalness:.85}),mSl=mat({color:0xffffff,roughness:.72,bumpMap:grain,bumpScale:1.4},1);
  const o=new Object3D(),col=new Color();
  const deck=new InstancedMesh(new BoxGeometry(1,.05,1),mDeck,24);{let i=0;const rows=3,rh=SL/rows;for(let y=0;y<rows;y++){let x=-RW/2;const n=y%2?[.5,1,1,1,1,.5]:[1,1,1,1,1];const u=RW/5;for(const k of n){const w=k*u;o.position.set(x+w/2,.03,rh*(y+.5));o.scale.set(w-.02,1,rh-.02);o.updateMatrix();deck.setMatrixAt(i,o.matrix);deck.setColorAt(i++,col.setHSL(.08+rnd()*.012,.44,.45+rnd()*.09,SRGBColorSpace));x+=w}}deck.count=i}
  L[0].add(deck);
  box(RW,.016,1.15,mIce,0,.075,SL-.58,L[1]);box(1.35,.016,1.15,mIce,chX,.075,chZ/Math.cos(A),L[1]);
  for(let i=0;i<4;i++){const h=SL/4;const u=box(RW,.012,h+.08,mUnd,0,.094+i*.004,h*(3.5-i),L[2]);const ln=box(RW,.003,.018,new MeshBasicMaterial({color:0xcfd6d6,transparent:true}),0,.103+i*.004,h*(3.5-i)+h*.33,L[2]);ln.castShadow=false;ln.userData.line=1}
  const mFl=mCop.clone();mFl.onBeforeCompile=()=>{};mFl.transparent=true;for(const c of L[1].children){c.userData.x0=c.position.x;c.userData.w0=c.geometry.parameters.width}
  const f=L[3];box(RW+.06,.035,.13,mFl,0,.115,SL-.03,f);box(RW+.06,.13,.03,mFl,0,.06,SL+.03,f);box(.12,.035,SL,mFl,-RW/2+.03,.115,SL/2,f);box(.12,.035,SL,mFl,RW/2-.03,.115,SL/2,f);
  const cz=chZ/Math.cos(A);box(1.08,.05,.26,mFl,chX,.13,cz+.5,f);box(1.08,.05,.24,mFl,chX,.13,cz-.62,f);box(.17,.05,1.2,mFl,chX-.46,.13,cz-.04,f);box(.17,.05,1.2,mFl,chX+.46,.13,cz-.04,f);
  const ROWS=19,EX=SL/ROWS,SW=.3,COL=Math.ceil(RW/SW)+1,geo=new BoxGeometry(1,.026,1),slates=[];
  const lay=(parent,flip)=>{const m=new InstancedMesh(geo,mSl,ROWS*COL);m.castShadow=m.receiveShadow=true;let i=0;const list=[];
    for(let y=0;y<ROWS;y++){const z=SL-EX*(y+.5);for(let x=0;x<COL;x++){let a=-RW/2-.02+(x-(y%2?.5:0))*SW,b=a+SW;a=Math.max(a,-RW/2-.03);b=Math.min(b,RW/2+.03);if(b-a<.04)continue;const w=b-a-.012,len=EX*1.95;
      if(!flip&&Math.abs((a+b)/2-chX)<.42&&Math.abs(z-cz)<.4)continue;
      list.push({i,x:(a+b)/2,y:.15+rnd()*.006,z:z-EX*.35+rnd()*.012,w,l:len+rnd()*.02,rx:-.075-rnd()*.012,ry:(rnd()-.5)*.012,t:y/ROWS*.78+rnd()*.13+Math.abs(x/COL-.5)*.09,c:rnd()});i++}}
    m.count=i;parent.add(m);slates.push({m,list});return m};
  lay(L[4],0);const backDeck=box(RW,.12,SL,plaster,0,.06,SL/2,B);lay(B,1);box(RW+.06,.13,.03,mCop,0,.06,SL+.03,B);box(.1,.05,SL,mCop,-RW/2+.03,.12,SL/2,B);box(.1,.05,SL,mCop,RW/2-.03,.12,SL/2,B);
  const ridge=new Group();ridge.position.y=RY+.17;house.add(ridge);{const c=new Mesh(new CylinderGeometry(.095,.095,RW+.1,20),mCop);c.rotation.z=Math.PI/2;c.castShadow=true;ridge.add(c);for(const s of[-1,1]){const e=new Mesh(new SphereGeometry(.135,24,16),mCop);e.position.set(s*(RW/2+.06),0,0);e.castShadow=true;ridge.add(e)}for(let i=0;i<9;i++){const k=new Mesh(new CylinderGeometry(.108,.108,.05,20),mCop);k.rotation.z=Math.PI/2;k.position.x=-RW/2+RW/8*i;ridge.add(k)}}
  const PAL={slate:[[.56,.09,.2],[.58,.06,.27],[.09,.035,.235]],cedar:[[.065,.34,.27],[.07,.28,.36],[.055,.3,.21]],moss:[[.42,.13,.24],[.4,.1,.33],[.46,.1,.2]],clay:[[.035,.46,.3],[.045,.4,.37],[.025,.42,.24]]};
  const paint=(n,k=1)=>{const p=PAL[n];for(const s of slates){for(const q of s.list){const h=p[q.c<.5?0:q.c<.82?1:2],c2=new Color().setHSL(h[0]+(q.c-.5)*.012,h[1],h[2]+((q.c*7)%1-.5)*.07,SRGBColorSpace);q.from=q.cur||c2.clone();q.to=c2;q.cur=c2.clone()}}pt=k?0:1};
  let pt=1;const paintStep=dt=>{if(pt>=1)return 0;pt=Math.min(1,pt+dt/1.1);for(const s of slates){for(const q of s.list){const e=smoothstep(pt*1.6-q.t*.62,0,1);q.cur.copy(q.from).lerp(q.to,e);s.m.setColorAt(q.i,q.cur)}s.m.instanceColor.needsUpdate=true}return 1};
  paint("slate",0);for(const s of slates)for(const q of s.list)s.m.setColorAt(q.i,q.to);
  const laid=[calm?1:0,calm?1:0],V5=[1,1,1,1,1];const place=(k,j)=>{for(const s of [slates[j]]){for(const q of s.list){const e=clamp((k*1.32-q.t)/.3,0,1),u=1-Math.pow(1-e,3),d=1-u;o.position.set(q.x,q.y+d*1.5,q.z+d*.5);o.rotation.set(q.rx+d*.9,q.ry+d*(q.c-.5)*1.4,0);const z=e>0?1:0;o.scale.set(q.w*z,z,q.l*z);o.updateMatrix();s.m.setMatrixAt(q.i,o.matrix)}s.m.instanceMatrix.needsUpdate=true}o.rotation.set(0,0,0);if(j)return;const c=clamp((k-.84)/.16,0,1),bb=1+Math.sin(c*Math.PI)*.04;ridge.scale.setScalar(c>0?bb:0.0001);ridge.position.y=RY+.17+(1-c)*.9};
  place(laid[0],0);place(laid[1],1);for(const s of slates)s.m.frustumCulled=false;
  const gm=new ShadowMaterial({opacity:.2,color:0x1b2426});const ground=new Mesh(new PlaneGeometry(60,60),gm);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;sc.add(ground);
  // Weather
  const mk=(n,line)=>{const p=[],a=[];for(let i=0;i<n;i++){const eave=line&&i<n*.22,x=eave?(rnd()-.5)*RW:(rnd()-.5)*20,z=eave?RUN+.1:(rnd()-.5)*16,s=rnd(),k=eave?1:0;for(let j=0;j<(line?2:1);j++){p.push(x,j,z);a.push(s,k,.7+rnd()*.6)}}const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(p,3));g.setAttribute("a",new Float32BufferAttribute(a,3));return g};
  const tU={value:0},rm=new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:tU,k:{value:0}},vertexShader:`attribute vec3 a;uniform float t;varying float o;void main(){float e=a.y;float top=mix(10.,${(H-.1).toFixed(2)},e);float f=fract(a.x+t*mix(1.15,1.5,e));float y=top*(1.-(e>.5?f*f:f));vec3 p=vec3(position.x+(1.-e)*(y*.09),y+position.y*mix(.34,.1,e),position.z);if(p.y>top)p.y=top;o=mix(.5,.95,e)*(1.-position.y*.6);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:`varying float o;uniform float k;void main(){gl_FragColor=vec4(.86,.92,.95,o*k);}`}),rain=new LineSegments(mk(1100,1),rm);
  const sm=new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:tU,k:{value:0},d:{value:1}},vertexShader:`attribute vec3 a;uniform float t,d;void main(){float y=10.*(1.-fract(a.x+t*.075*a.z));vec3 p=vec3(position.x+sin(t*.7+a.x*40.)*.35,y,position.z+cos(t*.5+a.x*60.)*.3);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=d*52.*a.z/-m.z;}`,fragmentShader:`uniform float k;void main(){float l=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.12,l)*k*.95);}`}),snow=new Points(mk(900,0),sm);
  rain.frustumCulled=snow.frustumCulled=false;rain.visible=snow.visible=false;sc.add(rain,snow);
  const WX={clear:{sun:3.6,hemi:.85,env:.42,sh:.22,win:0,wet:0,snow:0,rain:0,fl:0,exp:1,c:0xfff0dc},rain:{sun:.75,hemi:.8,env:.5,sh:.28,win:2.1,wet:1,snow:0,rain:.62,fl:0,exp:.95,c:0xcfdde4},snow:{sun:1.5,hemi:1.25,env:.5,sh:.16,win:1.5,wet:0,snow:1,rain:0,fl:1,exp:1,c:0xeef4ff}};
  const now={...WX.clear},sc1=new Color(WX.clear.c);let goal=WX.clear,wx="clear";
  const V=(a,b,c)=>new Vector3(a,b,c);
  const KEY=[[0,V(12.6,6.4,16.6),V(0,2.35,0)],[.2,V(9.8,10.6,16),V(.3,2.8,.9)],[.62,V(5.8,10.4,16.8),V(.3,2.8,1)],[.84,V(2.8,8.6,18.4),V(.2,2.7,.8)],[1,V(-11,5.6,17),V(0,2.4,0)]];
  const cp=V(),cl=V(),mp=V(),ml=V();let P=0,Pt=0,mx=0,my=0,cx=0,cy=0,vw=1,vh=1,mob=0,act=-1,seen=1,dirty=6;
  const size=()=>{const b=canvas.parentElement.getBoundingClientRect();vw=b.width;vh=b.height;mob=vw<900;r.setPixelRatio(Math.min(devicePixelRatio||1,mob?1.6:1.75));r.setSize(vw,vh,false);sm.uniforms.d.value=r.getPixelRatio();cam.aspect=vw/vh;const land=mob&&vw>vh;cam.setViewOffset(vw,vh,mob&&!land?0:-vw*.215,mob&&!land?vh*.2:0,vw,vh);cam.fov=mob&&!land?clamp(32.5*Math.pow(.95/cam.aspect,.92),34,66):30;cam.updateProjectionMatrix();dirty=6};
  new ResizeObserver(size).observe(canvas.parentElement);size();
  const wm=[mDeck,mIce,mUnd,mCop,mSl],bg=mCop.clone;let last=performance.now(),tm=0;
  const frame=t=>{requestAnimationFrame(frame);const dt=Math.min(.05,(t-last)/1000);last=t;if(!seen||document.hidden)return;
    const k=1-Math.exp(-dt*7),kw=1-Math.exp(-dt*2.6);let mv=0;P+=(Pt-P)*(calm?1:k);if(Math.abs(Pt-P)>.0004)mv=1;cx+=(mx-cx)*k*.5;cy+=(my-cy)*k*.5;if(Math.abs(mx-cx)+Math.abs(my-cy)>.002)mv=1;
    const tour=P>.1&&act>=0,to=tour&&act<4?0:1;
    if(laid[1]<1){laid[1]=Math.min(1,laid[1]+dt/3.1);place(laid[1],1);mv=1}
    if(laid[0]!==to){laid[0]=calm?to:to?Math.min(1,laid[0]+dt/(laid[1]<1?3.1:2.4)):Math.max(0,laid[0]-dt/1.1);place(laid[0],0);mv=1}
    for(let i=1;i<4;i++){const g=!tour||act>=i?1:0,wait=g?V5[i-1]>.7||i===1:laid[0]<.35;if(V5[i]!==g&&wait){V5[i]=calm?g:clamp(V5[i]+(g?dt/.9:-dt/.45),0,1);mv=1}}
    const eo=x=>1-Math.pow(1-x,3);L[1].children.forEach((c,j)=>{const w=c.userData.w0,k=Math.max(.0001,eo(V5[1]));c.scale.x=k;c.position.x=c.userData.x0-w/2*(1-k)});
    L[2].children.forEach((c,j)=>{const n=j>>1,k=Math.max(.0001,eo(clamp(V5[2]*1.6-n*.2,0,1)));c.scale.x=k;c.position.x=-RW/2*(1-k)});
    {const k=eo(V5[3]);L[3].position.y=(1-k)*1.7;L[3].visible=V5[3]>.001;L[1].visible=V5[1]>.001;L[2].visible=V5[2]>.001;mFl.opacity=k}
    mv|=paintStep(dt);
    for(const n in now)if(n!=="c"){const d=goal[n]-now[n];if(Math.abs(d)>.002){now[n]+=d*(calm?1:kw);mv=1}else now[n]=goal[n]}sc1.lerp(col.set(goal.c),kw);
    sun.intensity=now.sun;sun.color.copy(sc1);hemi.intensity=now.hemi;sc.environmentIntensity=now.env;gm.opacity=now.sh;glass.emissiveIntensity=now.win;U.wet.value=now.wet;U.snow.value=now.snow;r.toneMappingExposure=now.exp;
    rain.visible=now.rain>.01&&!calm;snow.visible=now.fl>.01&&!calm;rm.uniforms.k.value=now.rain;sm.uniforms.k.value=now.fl;if(rain.visible||snow.visible){tm+=dt;tU.value=tm;mv=1}
    
    
    if(!mv&&!dirty)return;if(dirty)dirty--;
    let i=0;while(i<KEY.length-2&&P>KEY[i+1][0])i++;const a=KEY[i],b=KEY[i+1],q=smoothstep(P,a[0],b[0]);mp.lerpVectors(a[1],b[1],q);ml.lerpVectors(a[2],b[2],q);if(vw>vh&&vw/vh<1.45)mp.sub(ml).multiplyScalar(1.18).add(ml);
    cam.position.set(mp.x+cx*1.1,mp.y-cy*.6,mp.z);cam.lookAt(ml);r.render(sc,cam)};
  requestAnimationFrame(frame);new IntersectionObserver(e=>{seen=e[0].isIntersecting;dirty=6}).observe(canvas);
  if(matchMedia("(hover:hover)").matches&&!calm)addEventListener("pointermove",e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true});
  onReady&&onReady();
  return{progress(p){Pt=p},layer(i){act=i},weather(w){wx=w;goal=WX[w]},color(c){paint(c)}};
}
