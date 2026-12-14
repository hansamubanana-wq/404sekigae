import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
const clamp01=t=>Math.max(0,Math.min(1,t)),lerp=(a,b,t)=>a+(b-a)*t,v3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const ease={inOut:t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,out:t=>1-(1-t)**3,in:t=>t*t*t};
const smoothGroove=t=>{t=clamp01(t);return t*t*(3-2*t);};
const V={RoundedBox:RoundedBoxGeometry,tex:{},camera:null};
Object.assign(globalThis,{makeCanvas:(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;},canvasTex:c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;},THREE,V,v3,lerp,clamp01,ease,smoothGroove,stdMat:(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.5,...o}),groove:{swing:0,power:0,pulse:0,presence:0},MC_STEP_INTERVAL:.65,MC_WALK_END:4.14,MC_LAST_STEP:3.9,MC_SOLE_AT:.052,MC_LINES:[{at:.19},{at:3.67},{at:11.07}],MC_FANFARE_AT:8.23,MC_SUBTITLE_OUT:13.28});
const path=new THREE.CatmullRomCurve3([v3(0,0,-.925),v3(0,0,-.3),v3(0,0,.3),v3(0,0,.925)]);
function pace(t){const p=clamp01((t-.06)/3.72),r=.12;return p<r?p*p/(2*r*(1-r)):p>1-r?1-(1-p)**2/(2*r*(1-r)):(p-r/2)/(1-r);}
function walkTime(z){let a=0,b=4.14;for(let i=0;i<18;i++){const m=(a+b)/2;if(pace(m)<clamp01((z+.925)/1.85))a=m;else b=m;}return (a+b)/2;}
function preparePuppet(){
 const host=globalThis.buildMcModel(mergeGeometries);host.path=path;
 for(const [index,leg] of host.legs.entries()){
  const mark=(at,p)=>({at,position:path.getPointAt(p).add(v3(leg.side*.137,.13,0)),yaw:0});
  leg.marks=[mark(0,0)];
  for(let step=index+1;step<=6;step+=2)leg.marks.push(mark(step*.65,step>=5?1:pace(step*.65+.34)));
 }
 return host;
}
function disposeObject(obj){const gs=new Set(),ms=new Set(),ts=new Set();obj.traverse(o=>{if(o.geometry)gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)ms.add(m);});for(const m of ms){for(const v of Object.values(m))if(v?.isTexture&&v!==V.tex.softShadow)ts.add(v);m.dispose();}for(const g of gs)g.dispose();for(const t of ts)t.dispose();}
function verifyEmbedded(buffer,name){
 let json;if(name.toLowerCase().endsWith(".glb")){
  const d=new DataView(buffer);if(d.byteLength<20||d.getUint32(0,true)!==0x46546c67||d.getUint32(16,true)!==0x4e4f534a)throw Error("GLB形式が不正です");
  json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,d.getUint32(12,true))));
 }else json=JSON.parse(new TextDecoder().decode(buffer));
 for(const item of [...(json.buffers||[]),...(json.images||[])])if(item.uri&&!item.uri.startsWith("data:"))throw Error("外部参照を含むモデルです。埋め込みGLBに変換してください。");
}
export class MCStudioEngine{
 constructor(element){
  this.element=element;this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x141c2b);
  this.camera=new THREE.PerspectiveCamera(38,1,.05,80);V.camera=this.camera;
  this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});this.renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));this.renderer.setSize(1,1,false);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.18;element.append(this.renderer.domElement);
  const pmrem=new THREE.PMREMGenerator(this.renderer),room=new RoomEnvironment();this.env=pmrem.fromScene(room,.05);this.scene.environment=this.env.texture;room.dispose();pmrem.dispose();
  this.scene.add(new THREE.HemisphereLight(0xbad4ff,0x44405a,2));
  this.key=new THREE.DirectionalLight(0xffe5cf,3);this.key.position.set(3,5,5);this.scene.add(this.key);
  const rim=new THREE.DirectionalLight(0x6faaff,3.6);rim.position.set(-3,3,-4);this.scene.add(rim);
  const canvas=document.createElement("canvas");canvas.width=128;canvas.height=128;const c=canvas.getContext("2d"),g=c.createRadialGradient(64,64,5,64,64,64);g.addColorStop(0,"rgba(0,0,0,.7)");g.addColorStop(1,"rgba(0,0,0,0)");c.fillStyle=g;c.fillRect(0,0,128,128);V.tex.softShadow=new THREE.CanvasTexture(canvas);
  this.floor=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.MeshStandardMaterial({color:0x252f41,roughness:.7,metalness:.18}));this.floor.rotation.x=-Math.PI/2;this.floor.position.y=-.015;this.scene.add(this.floor);
  this.grid=new THREE.GridHelper(24,48,0x58708c,0x34445a);this.grid.position.y=.005;this.scene.add(this.grid);
  this.stage=new THREE.Group();this.scene.add(this.stage);const ring=new THREE.Mesh(new THREE.RingGeometry(.76,.81,64),new THREE.MeshBasicMaterial({color:0x80baff,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(0,.013,-.925);this.stage.add(ring);
  this.target=v3(0,1,0);this.azimuth=.36;this.elevation=.13;this.distance=5.2;this.bones=new Map();this.previous=[];this.resize=new ResizeObserver(()=>this.layout());this.resize.observe(element);this.layout();this.orbit();
  let dragging=null;const dom=this.renderer.domElement;dom.addEventListener("pointerdown",e=>{dragging=[e.clientX,e.clientY];dom.setPointerCapture(e.pointerId);});dom.addEventListener("pointermove",e=>{if(!dragging)return;this.azimuth-=(e.clientX-dragging[0])*.008;this.elevation=THREE.MathUtils.clamp(this.elevation+(e.clientY-dragging[1])*.006,-.3,1.35);dragging=[e.clientX,e.clientY];this.orbit();});dom.addEventListener("pointerup",()=>dragging=null);dom.addEventListener("pointercancel",()=>dragging=null);dom.addEventListener("wheel",e=>{e.preventDefault();this.distance=THREE.MathUtils.clamp(this.distance*Math.exp(e.deltaY*.001),1.7,16);this.orbit();},{passive:false});
  this.clipping=new THREE.Plane(v3(0,1,0),0);this.renderer.localClippingEnabled=true;
 }
 layout(){const w=Math.max(1,this.element.clientWidth),h=Math.max(1,this.element.clientHeight);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);}
 orbit(){const d=this.distance,c=Math.cos(this.elevation);this.camera.position.set(this.target.x+d*c*Math.sin(this.azimuth),this.target.y+d*Math.sin(this.elevation),this.target.z+d*c*Math.cos(this.azimuth));this.camera.lookAt(this.target);}
 view(name){this.azimuth=name==="front"?0:name==="side"?Math.PI/2:.55;this.elevation=.12;this.orbit();}
 async load(kind,file){
  let actor,host=null,clips=[],model=null;
  if(kind==="puppet"){host=preparePuppet();actor=host.actor;}
  else{let result;if(kind==="kenney")result=await new GLTFLoader().loadAsync("media/mc/kenney-host.glb");else{if(!file||file.size>80*1024*1024)throw Error("80MB以下の埋め込みGLBを選択してください");const buffer=await file.arrayBuffer();verifyEmbedded(buffer,file.name);result=await new GLTFLoader().parseAsync(buffer,"");}
   model=result.scene;clips=result.animations;actor=new THREE.Group();actor.add(model);model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(v3()),center=bounds.getCenter(v3());if(!Number.isFinite(size.y)||size.y<.001){disposeObject(model);throw Error("モデルの高さを取得できません");}const scale=1.85/size.y;model.scale.multiplyScalar(scale);model.position.sub(v3(center.x,bounds.min.y,center.z).multiplyScalar(scale));
  }
  if(this.actor){this.scene.remove(this.actor);this.mixer?.stopAllAction();this.mixer?.uncacheRoot(this.model);disposeObject(this.actor);}
  if(this.helper){this.scene.remove(this.helper);this.helper.geometry?.dispose();this.helper.material?.dispose();this.helper=null;}
  this.actor=actor;this.host=host;this.model=model;this.clips=clips;this.action=null;this.previous=[];this.bones.clear();this.rest=new Map();this.scene.add(actor);this.mixer=model?new THREE.AnimationMixer(model):null;
  if(host){
   const parts={"body":host.body,"head":host.head,"left.upperArm":host.arms[0].upper,"left.forearm":host.arms[0].lower,"left.hand":host.arms[0].palm,"right.upperArm":host.arms[1].upper,"right.forearm":host.arms[1].lower,"right.hand":host.arms[1].palm,"left.hip":host.legs[0].hip,"left.knee":host.legs[0].knee,"left.foot":host.legs[0].foot,"right.hip":host.legs[1].hip,"right.knee":host.legs[1].knee,"right.foot":host.legs[1].foot};
   for(const [id,o] of Object.entries(parts))this.bones.set(id,o);
  }else{let i=0;model.traverse(o=>{if(o.isBone)this.bones.set((o.name||"Bone")+" #"+i++,o);});}
  for(const [id,o] of this.bones)this.rest.set(id,{q:o.quaternion.clone(),p:o.position.clone(),s:o.scale.clone()});
  actor.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){m.clippingPlanes=[this.clipping];m.needsUpdate=true;}});
  this.makeHelper();let tris=0,meshes=0;actor.traverse(o=>{if(o.isMesh){meshes++;tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});return {clips:clips.map(c=>c.name),bones:[...this.bones.keys()],tris:Math.round(tris),meshes};
 }
 makeHelper(){
  if(this.model){this.helper=new THREE.SkeletonHelper(this.model);this.helper.material.depthTest=false;this.helper.renderOrder=100;}
  else{const g=new THREE.BufferGeometry(),data=new Float32Array(this.bones.size*3);g.setAttribute("position",new THREE.BufferAttribute(data,3));this.helper=new THREE.Points(g,new THREE.PointsMaterial({color:0xffd38b,size:.065,depthTest:false}));this.helper.frustumCulled=false;this.helper.renderOrder=100;}
  this.helper.visible=false;this.scene.add(this.helper);
 }
 selectClip(name){if(!this.mixer)return;this.mixer.stopAllAction();for(const [id,o] of this.bones){const r=this.rest.get(id);o.quaternion.copy(r.q);o.position.copy(r.p);o.scale.copy(r.s);}const clip=this.clips.find(c=>c.name===name);this.action=clip?this.mixer.clipAction(clip).reset().play():null;if(this.action)this.action.paused=true;}
 apply(state,t,project){
  if(!this.actor)return;
  const p=state.pose,a=this.actor;
  for(const [o,q] of this.previous)o.quaternion.copy(q);this.previous=[];
  a.scale.setScalar(1);a.position.set(0,0,p.z);a.rotation.set(0,0,0);
  if(this.host){
   const h=this.host,wt=walkTime(p.z),moving=p.walk>.001;
   if(h.motion.at===null||Math.abs(t-h.motion.at)>.15){Object.assign(h.motion,{at:t,blinkAt:Math.floor(t/3)*3+1.7,fabric:0,fabricSpeed:0,hair:0,hairSpeed:0,spread:.5,opening:.5});}
   h.voiceShape[0]=.55;h.voiceShape[1]=.72;
   if(moving){path.getPointAt(pace(wt),a.position);globalThis.poseMc(h,-1,wt,p.walk,p.voice,0,0,p.voice,0,0,t,0);}
   else{globalThis.poseMcWaiting(h,t,p.voice,p.gesture,false);a.position.z=p.z;}
   if(p.gesture>.01&&!moving){globalThis.placeMcArm(h,h.arms[1],.35+p.gesture*(.32+.16*Math.sin(t*9)),.84+p.gesture*.84,.06+p.gesture*.23);h.arms[1].open.visible=p.gesture>.25;h.arms[1].fist.visible=!h.arms[1].open.visible;globalThis.poseMcHands(h,Math.max(p.voice,p.gesture*.4),p.gesture,0);}
  }else if(this.action){this.action.time=(t*project.speed)%Math.max(.001,this.action.getClip().duration);this.mixer.update(0);}
  a.position.set(p.x,p.y,p.z);a.rotation.y=THREE.MathUtils.degToRad(p.yaw);a.scale.setScalar(p.scale);
  for(const [id,rot] of Object.entries(state.bones)){const o=this.bones.get(id);if(!o)continue;this.previous.push([o,o.quaternion.clone()]);o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot.map(THREE.MathUtils.degToRad))));}
  a.updateMatrixWorld(true);
  if(this.helper?.visible&&this.host){const data=this.helper.geometry.attributes.position;let i=0;for(const o of this.bones.values()){const pos=o.getWorldPosition(v3());data.setXYZ(i++,pos.x,pos.y,pos.z);}data.needsUpdate=true;}
 }
 render(){this.renderer.render(this.scene,this.camera);}
}