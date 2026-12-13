"use strict";
// Camera-space motion graphics: one reusable GPU plane, analytic music-clock animation.
const DirectorKinetic=(()=>{
 const modes=['hologram','ribbon','rise','orbit','prism','comet','iris','split'];
 const clamp=x=>Math.max(0,Math.min(1,x));
 function envelope(t,r,beat){const a=(t-r.reveal)/beat,p=clamp((t-r.entrance)/(r.reveal-r.entrance));const f=clamp((t-r.entrance)/Math.min(beat*.85,(r.reveal-r.entrance)*.35)),fade=f*f*(3-2*f);return {a,p,fade,pre:a<0,charge:a<0?Math.pow(clamp(1+a/Math.min(3,(r.reveal-r.entrance)/beat)),1.6):0,hit:a>=0?Math.exp(-a*9):0,tail:a>=0?Math.exp(-a*2.8):0};}
 const vert=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
 const frag=`precision highp float;varying vec2 vUv;uniform float uAge,uProgress,uCharge,uHit,uTail,uAspect,uMode,uCount,uLow,uFade;uniform vec3 uColor,uAccent;
 float hash(float x){return fract(sin(x*127.1+311.7)*43758.5453);}
 float line(float d,float w){float q=d/max(w,.0001);return exp(-q*q);}
 float ring(vec2 p,float r,float w){return line(length(p)-r,w);}
 float box(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
 void main(){vec2 uv=vUv*2.-1.;vec2 p=vec2(uv.x*uAspect,uv.y);float a=uAge,pre=1.-step(0.,a),k=uMode,energy=0.,accent=0.,impact=0.;float beat=fract(a);float phase=1.-pow(1.-clamp(uCharge,0.,1.),3.);float clock=a*6.+uProgress*2.;float edge=1.-smoothstep(.83,1.03,max(abs(uv.x),abs(uv.y)));float d=length(p);float ang=atan(p.y,p.x);
 // Stage-wide geometry is different for each reveal, not just a different direction.
 if(pre>.5){
  if(k<.5){vec2 grid=vec2(17.,10.);vec2 cell=floor((uv*.5+.5)*grid);vec2 f=fract((uv*.5+.5)*grid)-.5;float id=cell.x+cell.y*17.;float h=hash(id);float sweep=fract(h+clock*.32);float mask=smoothstep(.13,.45,sweep)*(1.-smoothstep(.68,.95,sweep));energy+=line(box(f,vec2(.42)),.045)*mask*.55;accent+=line(f.y,.055)*smoothstep(.70,.98,sweep)*.7;}
  else if(k<1.5){for(int i=0;i<5;i++){float j=float(i);float y=sin(p.x*3.4+clock+j*.67)*(.10+.035*j)+sin(p.x*1.6-clock*.5)*.20;energy+=line(p.y-y,.014+.005*j)*(.24+.12*uCharge);accent+=line(p.y+y,.009)*.24;}}
  else if(k<2.5){for(int i=0;i<8;i++){float j=float(i);float x=(j-3.5)*uAspect*.24;float y=fract(j*.173+clock*.19)*1.8-.9;energy+=line(p.x-x,.035)*(1.-smoothstep(.0,.50,abs(p.y-y)))*.75;}accent+=line(p.y-(1.-phase)*.8+.48,.018)*.9;}
  else if(k<3.5){for(int i=0;i<5;i++){float j=float(i),r=.24+j*.23;float seg=pow(max(0.,sin(ang*(3.+j)+clock*(1.+j*.15))),4.);energy+=ring(p,r,.012)*seg*.85;accent+=ring(p,r+.035,.005)*.30;}}
  else if(k<4.5){for(int i=0;i<6;i++){float j=float(i),theta=j*1.047+clock*.14;vec2 n=vec2(cos(theta),sin(theta));energy+=line(dot(p,n)-(.12+.68*(1.-phase)),.016)*.60;accent+=line(dot(p,n)+(.22+.44*(1.-phase)),.009)*.35;}}
  else if(k<5.5){for(int i=0;i<24;i++){if(uLow>.5&&i>=16)break;float j=float(i),theta=j*2.39996+clock*.13;float r=fract(hash(j)+clock*.09)*(1.25-.65*phase)+.08;vec2 n=vec2(cos(theta),sin(theta));vec2 q=p-n*r;energy+=exp(-dot(q,q)/.002)*.85;accent+=line(dot(q,vec2(-n.y,n.x)),.012)*(1.-smoothstep(0.,.20,abs(dot(q,n))))*.32;}}
  else if(k<6.5){float r=.20+.65*(1.-phase);float blades=abs(sin(ang*5.+clock*.65));energy+=ring(p,r+.15*blades,.028)*.85;accent+=ring(p,r+.08,.009)*.55;}
  else{for(int i=0;i<7;i++){float j=float(i);float x=abs(p.x)-(.15+j*.16+.12*sin(p.y*4.+clock+j));energy+=line(x,.017)*.42;accent+=line(x-.045,.008)*.35;}}
  // Fast, converging streaks. Streaks remain behind the name cards.
  for(int i=0;i<20;i++){if(uLow>.5&&i>=10)break;float j=float(i),theta=hash(j+50.)*6.283185;vec2 n=vec2(cos(theta),sin(theta));float radius=(.35+hash(j+7.)*1.25)*(1.-.75*phase);vec2 q=p-n*radius;float along=dot(q,n),cross=dot(q,vec2(-n.y,n.x));float streak=line(cross,.012)*(1.-smoothstep(.0,.18+uCharge*.28,abs(along)));energy+=streak*.25*uCharge;}
  energy*=.32+.68*uCharge;accent*=.3+.7*uCharge;
 }else{float t=max(0.,a);float rad=.12+2.1*(1.-exp(-t*4.));float spokes=pow(abs(sin(ang*(k+5.)+.5*k)),12.);impact+=ring(p,rad,.018)*uTail*.9;impact+=ring(p,rad*.73,.010)*uTail*.45;energy+=spokes*line(d-rad,.22)*uTail*.40;accent+=line(p.y,.035+t*.08)*exp(-abs(p.x)*.8)*uHit*.85;}
 // Soft energy, no full-white flash, and no camera motion.
 vec3 c=(uColor*energy+uAccent*accent+mix(uColor,uAccent,.4)*impact)*uFade;float alpha=clamp(max(max(c.r,c.g),c.b)*1.5,0.,.76)*edge;gl_FragColor=vec4(c*edge*1.35,alpha);}`;
 function create(){const m=new THREE.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{uAge:{value:-1},uProgress:{value:0},uCharge:{value:0},uHit:{value:0},uTail:{value:0},uAspect:{value:1},uMode:{value:0},uCount:{value:2},uLow:{value:0},uFade:{value:0},uColor:{value:new THREE.Color()},uAccent:{value:new THREE.Color()}},transparent:true,depthWrite:false,depthTest:true,blending:THREE.AdditiveBlending,toneMapped:false});const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),m);mesh.name='director-kinetic';mesh.visible=false;mesh.frustumCulled=false;mesh.position.z=-.9;V.stage.add(mesh);return mesh;}
 function draw(mesh,r,t,plan,theme){const e=envelope(t,r,60/plan.bpm),u=mesh.material.uniforms;mesh.visible=e.pre||e.tail>.025;mesh.scale.set(V.visW*1.1,V.visH*1.1,1);u.uAspect.value=V.visW/V.visH;u.uAge.value=e.a;u.uFade.value=e.fade;u.uProgress.value=e.p;u.uCharge.value=e.charge;u.uHit.value=e.hit;u.uTail.value=e.tail;u.uMode.value=Math.max(0,modes.indexOf(r.style));u.uLow.value=(MOBILE_GPU||V.reducedEffects)?1:0;u.uColor.value.setHex(theme.color);u.uAccent.value.setHex(theme.accent);}
 function dispose(m){m.removeFromParent();m.geometry.dispose();m.material.dispose();}
 return {modes,envelope,create,draw,dispose};
})();
if(typeof module!=='undefined')module.exports=DirectorKinetic;