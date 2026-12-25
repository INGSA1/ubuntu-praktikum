const $=s=>document.querySelector(s), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth=reduced?'instant':'smooth';
for(const button of document.querySelectorAll('[data-point]')){
 button.onclick=()=>{
  const select=$('#availPlace');select.value=button.dataset.point;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  $('#dates').scrollIntoView({behavior:smooth});
  $('#availStart').focus({preventScroll:true});
 };
}
const wheel=$('#wheel-art'), canvas=wheel.querySelector('canvas'), split=$('#explode'),turn=$('#rotate');
const motion={travel:0},gs=window.gsap;
if(gs&&window.ScrollTrigger&&!reduced){
 gs.registerPlugin(ScrollTrigger);
 gs.from('.road-copy>*',{y:24,opacity:0,duration:.72,stagger:.09,ease:'power3.out',clearProps:'all'});
 gs.to('.road-art',{yPercent:7,scale:1.04,ease:'none',scrollTrigger:{trigger:'.road',start:'top top',end:'bottom top',scrub:.6}});
 gs.to('.road-copy',{yPercent:-10,opacity:0,ease:'none',scrollTrigger:{trigger:'.road',start:'45% top',end:'90% top',scrub:true}});
 for(const item of document.querySelectorAll('.dates h2,.aw-fleet-head,.engine-text,.points h2,.point-list button,.questions h2')){
  gs.from(item,{y:28,opacity:0,duration:.65,ease:'power3.out',clearProps:'transform,opacity',scrollTrigger:{trigger:item,start:'top 96%',once:true}});
 }
 gs.fromTo('.sky img',{scale:1.13},{scale:1,ease:'none',scrollTrigger:{trigger:'.points',start:'top bottom',end:'bottom top',scrub:.6}});
 gs.to(motion,{travel:1,ease:'none',scrollTrigger:{trigger:'.engineering',start:'top bottom',end:'bottom top',scrub:.5}});
 document.fonts.ready.then(()=>ScrollTrigger.refresh());
 new ResizeObserver(()=>ScrollTrigger.refresh()).observe($('#fleetResults'));
}
function fallback(){
 wheel.innerHTML='<img src="/assets/promo/craft-wheel.jpg" alt="Колесо спорткара" style="width:100%;height:100%;object-fit:cover;border-radius:20px">';
 $('.engine-controls').hidden=true;$('.engine-controls').style.display='none';
 $('.engine-text .label').textContent='Мастерская';
 $('#description').textContent='Тормозной суппорт прижимает колодки к диску. Отверстия на его поверхности помогают отводить воду и продукты износа.';
}
split.disabled=turn.disabled=true;let installed=false;
const loader=new IntersectionObserver(entries=>{
 if(!entries[0].isIntersecting||installed)return;
 installed=true;loader.disconnect();
 import('three').then(build).catch(fallback)
},{rootMargin:'700px'});
loader.observe(wheel);
function build(T){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.8));
 renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.16;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.05,30);
 const studio=document.createElement('canvas');studio.width=1024;studio.height=512;
 const ctx=studio.getContext('2d');const g=ctx.createLinearGradient(0,0,0,512);
 for(const [t,col] of [[0,'#a4b9cb'],[.38,'#3f4d5e'],[.51,'#10151f'],[.56,'#787f88'],[1,'#111922']])g.addColorStop(t,col);
 ctx.fillStyle=g;ctx.fillRect(0,0,1024,512);
 for(const [x,y,w,h] of [[10,55,320,100],[378,82,60,220],[640,110,220,30],[892,50,45,230],[100,285,240,12]]){
  ctx.fillStyle='#ffffff';ctx.fillRect(x,y,w,h);
 }
 const tex=new T.CanvasTexture(studio);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;scene.environment=tex;
 const root=new T.Group();scene.add(root);
 const group=()=>{let obj=new T.Group();root.add(obj);return obj};
 const rim=group(),tire=group(),disc=group(),caliper=group(),hub=group();
 const material=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
 const rubber=material(0x191c21,.03,.68),black=material(0x101419,.6,.34),alloy=material(0xb9c8d6,.92,.21),gun=material(0x505967,.89,.24),steel=material(0x969da4,.76,.4),orange=material(0xff4908,.34,.23);
 const tau=Math.PI*2;
 function mesh(parent,geo,mat,z=0){const m=new T.Mesh(geo,mat);m.position.z=z;parent.add(m);return m}
 function circle(parent,r,h,z,mat,n=80){let m=mesh(parent,new T.CylinderGeometry(r,r,h,n),mat,z);m.rotation.x=Math.PI/2;return m}
 function ring(parent,r,w,z,mat){return mesh(parent,new T.TorusGeometry(r,w,10,112),mat,z)}
 function lathe(parent,points,mat){const geo=new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),128);geo.rotateX(Math.PI/2);mesh(parent,geo,mat)}
 function repeat(parent,geo,mat,count,layout){
  const m=new T.InstancedMesh(geo,mat,count),o=new T.Object3D();
  for(let i=0;i<count;i++){layout(o,i);o.updateMatrix();m.setMatrixAt(i,o.matrix)}
  parent.add(m)
 }
 const profile=[[.763,-.24],[.79,-.274],[.92,-.274],[.98,-.25],[1,-.211]];
 for(let j=0;j<4;j++){let v=-.152+.1*j;profile.push([1,v-.012],[.976,v-.007],[.976,v+.007],[1,v+.012])}
 profile.push([1,.211],[.98,.25],[.92,.274],[.835,.276],[.79,.27],[.763,.24],[.763,-.24]);
 lathe(tire,profile,rubber);
 for(const z of [-1,1])for(const r of [.815,.84,.937])ring(tire,r,.004,z*.273,black);
 repeat(tire,new T.BoxGeometry(.012,.008,.083),black,336,(o,i)=>{
  let a=i%84*tau/84+(i%2)*.01;o.position.set(-Math.sin(a),Math.cos(a),[-.195,-.06,.06,.195][Math.floor(i/84)]);o.rotation.set(0,i<168?.48:-.48,a,'ZXY')
 });
 lathe(rim,[[.75,-.26],[.78,-.26],[.78,.26],[.75,.28],[.72,.25],[.72,-.25],[.75,-.26]],gun);
 ring(rim,.757,.013,.277,alloy);ring(rim,.718,.01,.256,black);
 const spoke=new T.Shape();spoke.moveTo(-.055,.128);spoke.lineTo(.046,.124);spoke.lineTo(.037,.375);spoke.lineTo(.146,.72);spoke.lineTo(.094,.74);spoke.lineTo(-.032,.408);spoke.closePath();
 const geo=new T.ExtrudeGeometry(spoke,{depth:.052,bevelEnabled:true,bevelSegments:3,bevelSize:.009,bevelThickness:.012});
 for(let i=0;i<5;i++){
  const pair=new T.Group();rim.add(pair);pair.rotation.z=i*tau/5;
  for(const s of [-1,1]){
   const m=mesh(pair,geo,s===1?alloy:gun,.117);m.scale.x=s;m.rotation.x=.114;
   const line=new T.CatmullRomCurve3([new T.Vector3(s*.024,.18,.21),new T.Vector3(s*.022,.355,.225),new T.Vector3(s*.124,.724,.267)]);
   mesh(pair,new T.TubeGeometry(line,18,.006,6,false),alloy)
  }
 }
 circle(hub,.19,.09,.158,gun);circle(hub,.104,.05,.22,black);
 ring(hub,.101,.006,.247,alloy);ring(hub,.067,.006,.25,orange);
 for(let i=-1;i<=1;i++){let slash=mesh(hub,new T.BoxGeometry(.014,.064,.005),alloy,.25);slash.rotation.z=-.42;slash.position.x=i*.024}
 for(let i=0;i<5;i++){
  const a=i*tau/5+.3;
  for(const [radius,depth,z,mat] of [[.032,.022,.206,black],[.022,.025,.22,alloy]]){const nut=circle(hub,radius,depth,z,mat,6);nut.position.x=Math.cos(a)*.144;nut.position.y=Math.sin(a)*.144}
 }
 circle(disc,.61,.062,-.009,steel,120);circle(disc,.32,.11,.015,gun);
 for(let j=0;j<12;j++)ring(disc,.33+j*.024,.0016,.024,j%2?steel:gun);
 repeat(disc,new T.CircleGeometry(.011,8),black,160,(o,i)=>{
  const r=.355+.057*(i%5),a=tau*Math.floor(i/5)/32+i%5*.028;o.position.set(Math.sin(a)*r,Math.cos(a)*r,.026);
 });
 ring(disc,.595,.006,.024,alloy);
 for(let j=0;j<3;j++){
  const block=new T.Shape();block.absarc(0,0,.68,-.46,.46,false);block.absarc(0,0,.47,.46,-.46,true);block.closePath();
  const part=mesh(caliper,new T.ExtrudeGeometry(block,{depth:.055,bevelThickness:.017,bevelSize:.016,bevelSegments:4}),j===1?black:orange,-.116+j*.075);part.rotation.z=.24;
 }
 const light=(color,power,x,y,z)=>{let l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)};
 light(0xffffff,3,3,6,4);light(0xbddcff,3,-4,1,-1);light(0xff8a50,1,2,-3,1);
 let yaw=0,tilt=0,active=false,frame=0,last='',exploded=false,spread=0,down=null;
 function resize(){const w=wheel.clientWidth,h=wheel.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);last=''}
 new ResizeObserver(resize).observe(wheel);resize();
 function draw(){
  if(!active)return;
  const target=Number(exploded);
  spread=reduced||Math.abs(spread-target)<.001?target:spread+(target-spread)*.085;
  const key=[spread,motion.travel,yaw,tilt].join(',');
  if(last!==key){
   root.rotation.set(.1+tilt,.49+yaw+.47*spread+(motion.travel-.5)*.49,0);
   rim.rotation.z=tire.rotation.z=hub.rotation.z=disc.rotation.z=motion.travel*.94;
   disc.position.z=-1.05*spread;caliper.position.z=-.78*spread;tire.position.z=-.08*spread;rim.position.z=.86*spread;hub.position.z=1.38*spread;
   camera.position.z=4.18+1.62*spread;renderer.render(scene,camera);last=key
  }
  frame=requestAnimationFrame(draw)
 }
 new IntersectionObserver(([entry])=>{active=entry.isIntersecting;cancelAnimationFrame(frame);if(active)draw()}).observe(wheel);
 canvas.onpointerdown=e=>{down=[e.clientX,e.clientY,yaw,tilt];canvas.setPointerCapture(e.pointerId)};
 canvas.onlostpointercapture=()=>down=null;
 canvas.onpointermove=e=>{if(down){yaw=down[2]+(e.clientX-down[0])*.009;tilt=Math.max(-.8,Math.min(.8,down[3]+(e.clientY-down[1])*.006))}};
 split.disabled=turn.disabled=false;turn.onclick=()=>yaw+=Math.PI/4;
 split.onclick=()=>{
  exploded=!exploded;yaw=0;tilt=0;
  split.textContent=exploded?'Собрать колесо':'Разобрать колесо';split.setAttribute('aria-pressed',String(exploded));
  $('#description').textContent=exploded?'Слева — тормозной диск с оранжевым суппортом. В центре — шина, справа — обод со спицами и ступичная крышка.':'Поверните колесо мышью или пальцем. Разберите его, чтобы рассмотреть тормозной диск и суппорт.'
 };
}

