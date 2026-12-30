{
const $=id=>document.getElementById(id),copy=o=>JSON.parse(JSON.stringify(o)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,V3=THREE.Vector3,Q=THREE.Quaternion;
// scene rotation: puts the paper run's final shared x axis toward the viewer. It changes no relative angle.
const base=simulate(PAPER,400);
const S=(()=>{const q=base.end.map(a=>new Q(...a)),ax=new V3(1,0,0).applyQuaternion(q[0]),az=new V3(0,0,1).applyQuaternion(q[0]),z1=new V3(-Math.SQRT1_2,Math.SQRT1_2,0),z=new V3(0,0,1);
  return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(z,z1,z.clone().cross(z1)).multiply(new THREE.Matrix4().makeBasis(ax,az,ax.clone().cross(az)).transpose()))})();
const Sa=S.toArray(),START={...PAPER,aim:'earth',az:0,el:0,rate:45,speed:5};
const EDIR=new V3(...EARTH.pos).normalize();
// azimuth 0 = toward the viewer, 90 = right; elevation up
const dirOf=P=>P.aim==='earth'?EDIR.clone():new V3(Math.sin(P.az*Math.PI/180)*Math.cos(P.el*Math.PI/180),Math.sin(P.el*Math.PI/180),Math.cos(P.az*Math.PI/180)*Math.cos(P.el*Math.PI/180));
function goalOf(P){if(P.aim==='free')return null;const x=dirOf(P),up=Math.abs(x.y)>.98?new V3(0,0,-1):new V3(0,1,0),r=up.clone().cross(x).normalize(),u=x.clone().cross(r),z=u.multiplyScalar(Math.SQRT1_2).addScaledVector(r,Math.SQRT1_2*(x.z>0?-1:1)).normalize();
  const q=new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,z.clone().cross(x),z));return S.clone().invert().multiply(q).toArray()}
let P=copy(START),run,now=0,playing=!calm,view=-1,sel=0,earthT=0,note=-1;
const mix=(a,b,f)=>a+(b-a)*f,at=t=>{const m=run.t.length-1,x=Math.min(m,Math.max(0,t/run.P.T*m)),a=Math.min(m-1,Math.floor(x));return[a,a+1,x-a]};
const worstNow=()=>{const p=at(now);return mix(run.worst[p[0]],run.worst[p[1]],p[2])};

// ---- error chart ----
const c0=$('c0');let cx=t=>t,cy=v=>v,cur,dots=[];
const lineCol=i=>COL[i]||['#f4f4f4','#6fe0d2'][i-4];
function draw(){const W=c0.clientWidth,H=c0.clientHeight,T=run.P.T;if(!W)return;cx=t=>36+t/T*(W-44);cy=v=>10+(1-v/180)*(H-32);
  c0.innerHTML=[0,90,180].map(v=>`<line x1="36" x2="${W-8}" y1="${cy(v)}" y2="${cy(v)}" stroke="#28353c"/><text x="30" y="${cy(v)+4}" text-anchor="end">${v}°</text>`).join('')+[0,.5,1].map(f=>`<text x="${cx(f*T)}" y="${H-4}" text-anchor="${f?f<1?'middle':'end':'start'}">${f*T}${f===1?' s':''}</text>`).join('')+
    run.err[0].map((_,i)=>`<path fill="none" stroke="${lineCol(i)}" stroke-width="2" d="M${run.err.map((r,k)=>cx(run.t[k]).toFixed(1)+' '+cy(r[i]).toFixed(1)).join('L')}"/>`).join('')+`<line id="cur" y1="10" y2="${H-22}" stroke="#fff"/>`;
  cur=$('cur');mark()}
const mark=()=>{if(cur){cur.setAttribute('x1',cx(now));cur.setAttribute('x2',cx(now))}};
const ro=new ResizeObserver(()=>run&&draw());ro.observe(c0);
{const go=e=>{const r=c0.getBoundingClientRect();pause();seek((e.clientX-r.left-36)/(r.width-44)*run.P.T)};c0.onpointerdown=e=>{c0.setPointerCapture(e.pointerId);go(e)};c0.onpointermove=e=>{if(e.buttons)go(e)}}

// ---- playback ----
const pause=()=>{playing=false;$('play').textContent='Play'},play=()=>{if(now>=run.P.T)now=0;playing=true;$('play').textContent='Pause'};
$('play').onclick=()=>playing?pause():play();$('time').oninput=e=>{pause();seek(+e.target.value)};
function seek(t){now=Math.min(run.P.T,Math.max(0,t));$('time').value=now;$('clock').textContent=now.toFixed(1)+' s';const w=worstNow();$('worst').textContent=(w<1?w.toFixed(2):w<10?w.toFixed(1):w.toFixed(0))+'°';
  const aimed=P.aim==='earth'?'Earth':'the target';
  $('say').textContent=now<P.T*.015?'Each one starts turned its own way.':run.s1!==null&&now>=run.s1?(P.aim==='free'?'In formation: every connected pair is within 1°.':`Locked on: every camera points at ${aimed} within 1°.`):now>=P.T?(run.state==='stuck'?'They have all but stopped in the wrong arrangement.':'Time is up and they are still moving.'):P.aim==='free'?'They compare notes with their neighbors and turn to agree.':`They turn together until every camera faces ${aimed}.`;mark()}

// ---- settings ----
const group=(id,items,on)=>items.forEach(([t,v])=>{const b=document.createElement('button');b.id=id+'-'+v;b.textContent=t;b.onclick=()=>on(v);$(id).append(b)});
const press=(id,v)=>$(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.id===id+'-'+v));
const near=[[0,0,0],[.05,.03,0],[0,-.04,.05],[-.05,.02,.03]],still=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]];
const PRE=[['Paper’s run',{aim:'free'},'The paper’s own inputs. The group agrees on a direction by itself, with no outside target.'],
  ['Fast tumble',{w:[[.6,-.5,.4],[-.7,.6,.5],[.5,.7,-.6],[-.4,-.6,.7]]},'All four start spinning fast, so the control has to stop the spin and then aim.'],
  ['Heavy craft 1',{J:[[40,38,36],...PAPER.J.slice(1)]},'Spacecraft 1 is far harder to turn than the rest. Watch the others get there first.'],
  ['Weak damping',{kd:.4,k:[.2,0,0,0]},'With little damping they swing past the target and wobble back.'],
  ['Slow start',{aim:'free',th:near,w:still,T:400},'Almost aligned at the start, with no target. Around a ring the corrections nearly cancel, so little happens for minutes.'],
  ['Slow start, reshaped',{aim:'free',th:near,w:still,T:400,b:[1,.25,0]},'The same start with b₂ = 0.25, which helps the group break free sooner.']];
const lim=(v,a,b,d)=>Number.isFinite(v)?Math.min(b,Math.max(a,v)):d,r4=[0,1,2,3],r3=[0,1,2];
function clean(o){const g=(a,i,j,lo,hi)=>lim(+(o?.[a]?.[i]?.[j]??NaN),lo,hi,PAPER[a][i][j]),n=(k,a,b)=>lim(+(o?.[k]??NaN),a,b,START[k]);
  return{th:r4.map(i=>r3.map(j=>g('th',i,j,-6.28,6.28))),w:r4.map(i=>r3.map(j=>g('w',i,j,-1,1))),J:r4.map(i=>r3.map(j=>g('J',i,j,.5,40))),kp:n('kp',0,5),kd:n('kd',0,10),k:r4.map(i=>lim(+(o?.k?.[i]??NaN),0,10,PAPER.k[i])),b:r3.map(i=>lim(+(o?.b?.[i]??NaN),i?-1:0,3,PAPER.b[i])),
    net:o?.net==='complete'?'complete':'ring',step:n('step',0,90),T:[50,100,200,400].includes(o?.T)?o.T:100,aim:['earth','pick','free'].includes(o?.aim)?o.aim:'earth',az:n('az',-180,180),el:n('el',-90,90),rate:n('rate',1,4500),speed:[1,2,5,20].includes(o?.speed)?o.speed:5}}
let good=JSON.stringify(P),queued=0,onRun=()=>{};const hist=[],fields=[],keep=()=>{try{localStorage.setItem('formation-lab',good)}catch{}};
function rerun(full){const r=simulate({...P,goal:goalOf(P)},full?1000:300);
  if(!r){P=JSON.parse(good);refresh();$('out').textContent='Those settings could not be solved, so the last ones were kept.';return}
  run=r;$('time').max=P.T;const w=run.worst.at(-1);
  $('out').textContent=run.state==='ok'?`${P.aim==='free'?'In formation':'Locked on'} after ${run.s1.toFixed(1)} s, within 1°.`:run.state==='stuck'?`Not reached: almost at rest at ${P.T} s, but ${w.toFixed(0)}° off.`:`Not reached by ${P.T} s: still moving, ${w.toFixed(0)}° off.`;
  $('worstT').textContent=P.aim==='free'?'Largest angle still to correct between any connected pair':'Largest angle still to correct between a spacecraft and its target';
  draw();onRun();seek(now)}
const edit=()=>{if(!queued)queued=requestAnimationFrame(()=>{queued=0;rerun(false)})};
function commit(){const s=JSON.stringify(P);if(s!==good){hist.push(good);if(hist.length>60)hist.shift();good=s;keep()}if(queued){cancelAnimationFrame(queued);queued=0}rerun(true);refresh()}
const load=p=>{P=clean(p);now=0;commit();if(!calm)play()};
$('undo').onclick=()=>{if(!hist.length)return;P=JSON.parse(hist.pop());good=JSON.stringify(P);keep();note=-1;now=0;rerun(true);refresh()};
$('reset').onclick=()=>{note=-1;load(START)};
$('rand').onclick=()=>{note=-1;P.th=r4.map(()=>{let q,n;do{q=r4.map(()=>Math.random()*2-1);n=Math.hypot(...q)}while(n>1||n<.1);return toVec(q.map(v=>v/n)).map(v=>+v.toFixed(2))});now=0;commit();if(!calm)play()};
function field(box,label,a,b,step,get,set,start){const id=box+fields.length,d=document.createElement('div');d.className='f';
  d.innerHTML=`<label for="${id}">${label}</label><input type="range" id="${id}" min="${a}" max="${b}" step="${step}"><input type="number" id="${id}n" min="${a}" max="${b}" step="any" inputmode="decimal" aria-label="${label}, exact value">`;$(box).append(d);const[r,n]=d.querySelectorAll('input');
  const go=v=>{note=-1;set(v);if(start&&now>0){now=0;pause()}extra();edit()};
  r.oninput=()=>{go(+r.value);n.value=r.value};r.onchange=commit;n.oninput=()=>{if(n.value===''||!Number.isFinite(+n.value))return;go(lim(+n.value,a,b,get()));r.value=get()};n.onchange=()=>{commit();n.value=+get().toFixed(3)};
  fields.push(()=>{r.value=get();if(document.activeElement!==n)n.value=+get().toFixed(3);d.style.setProperty('--c',/Th|W|J|K/.test(box)?COL[sel]:'')})}
group('aim',[['Point at Earth','earth'],['Choose a direction','pick'],['No target (paper)','free']],v=>{note=-1;P.aim=v;now=0;commit();if(!calm)play()});
field('fA','Left, right',-180,180,1,()=>P.az,v=>P.az=v);field('fA','Up, down',-90,90,1,()=>P.el,v=>P.el=v);field('fS','Step angle',0,90,1,()=>P.step,v=>P.step=v);
group('earth',[['Real speed',1],['45×',45],['450×',450],['4500×',4500]],v=>{P.rate=v;commit()});
group('presets',PRE.map((p,i)=>[p[0],i]),i=>{note=i;load({...START,rate:P.rate,speed:P.speed,...PRE[i][1]})});
group('pick',r4.map(i=>['Craft '+(i+1),i]),i=>{sel=i;if(view>=0)setView(i);refresh()});
['x','y','z'].forEach((x,j)=>{field('fTh','About '+x,-6.28,6.28,.01,()=>P.th[sel][j],v=>P.th[sel][j]=v,true);field('fW','About '+x,-1,1,.01,()=>P.w[sel][j],v=>P.w[sel][j]=v,true);field('fJ','About '+x,.5,40,.01,()=>P.J[sel][j],v=>P.J[sel][j]=v)});
field('fK','Brake',0,10,.1,()=>P.k[sel],v=>P.k[sel]=v);field('fG','Turning gain',0,5,.05,()=>P.kp,v=>P.kp=v);field('fG','Damping',0,10,.1,()=>P.kd,v=>P.kd=v);
['b₁','b₂','b₃'].forEach((x,j)=>field('fB',x,j?-1:0,3,.05,()=>P.b[j],v=>P.b[j]=v));
group('net',[['Ring','ring'],['Everyone','complete']],v=>{note=-1;P.net=v;commit()});group('len',[50,100,200,400].map(t=>[t+' s',t]),v=>{note=-1;P.T=v;commit()});
const setView=v=>{view=v;press('views',v)};
group('views',[['All',-1],['1',0],['2',1],['3',2],['4',3],['Earth',4]],setView);
{const s=document.createElement('div');s.className='btns';s.id='speed';$('views').after(s);s.className='bar';group('speed',[['1×',1],['2×',2],['5×',5],['20×',20]],v=>{P.speed=v;commit()});const l=document.createElement('span');l.textContent='Speed';l.style.color='var(--dim)';s.prepend(l)}
function extra(){const J=P.J[sel],m=Math.max(...J),w=[];if(m>J[0]+J[1]+J[2]-m+1e-9)w.push('No real solid object has this inertia: the largest value can’t exceed the sum of the other two.');$('warn').textContent=w.join(' ')}
function refresh(){fields.forEach(f=>f());press('aim',P.aim);press('earth',P.rate);press('pick',sel);press('net',P.net);press('len',P.T);press('presets',note);press('speed',P.speed);$('fA').hidden=P.aim!=='pick';$('pnote').textContent=note<0?'':PRE[note][2];$('undo').disabled=!hist.length;
  const t=86164/P.rate;$('spin').textContent=P.rate===1?'Real speed: one turn takes 23 hours 56 minutes, too slow to see.':`${P.rate} times real speed: one turn every ${t>90?(t/60).toFixed(0)+' minutes':t.toFixed(0)+' seconds'}.`;extra()}

// ---- 3D scene ----
let frame=()=>{},earthBytes=null;
function start3D(){
  const stage=$('stage'),gl=new THREE.WebGLRenderer({antialias:true});gl.setPixelRatio(Math.min(devicePixelRatio||1,2));gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.05;stage.prepend(gl.domElement);
  const sc=new THREE.Scene();sc.background=new THREE.Color('#020406');const cam=new THREE.PerspectiveCamera(36,1,.1,900),rnd=rng(11);
  const sunDir=new V3(-.62,.42,.66).normalize(),sun=new THREE.DirectionalLight('#fff4e2',3.4);sun.position.copy(sunDir).multiplyScalar(50);sc.add(sun,new THREE.AmbientLight('#a9c0d8',.6));
  {const e=new THREE.Scene();e.background=new THREE.Color('#05080c');const card=(c,k,s,p)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(s,s),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:2}));m.position.set(...p);m.lookAt(0,0,0);e.add(m)};
   card('#fff2dc',9,7,[-11,10,15]);card('#8fb0cc',1.5,20,[14,-4,-15]);card('#fff4e4',1.3,16,[-16,2,-6]);card('#e6eef5',.9,15,[17,2,5]);card('#c9d8e6',.5,14,[0,3,-18]);sc.environment=new THREE.PMREMGenerator(gl).fromScene(e,.03).texture}
  {const p=[],c=[];for(let i=0;i<2600;i++){const v=new V3(rnd()*2-1,rnd()*2-1,rnd()*2-1);if(v.length()>1||v.length()<.1){i--;continue}v.normalize().multiplyScalar(500);p.push(v.x,v.y,v.z);const b=.2+.8*rnd()**5;c.push(b,b*.95,b*(.9+.1*rnd()))}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));sc.add(new THREE.Points(g,new THREE.PointsMaterial({size:1.6,sizeAttenuation:false,vertexColors:true})))}
  const dark=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);dark.needsUpdate=true;
  const earthMat=new THREE.ShaderMaterial({uniforms:{day:{value:dark},night:{value:dark},s:{value:sunDir}},
    vertexShader:'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform sampler2D day,night;uniform vec3 s;varying vec2 u;varying vec3 n,v;
      void main(){vec3 N=normalize(n),V=normalize(v),c=texture2D(day,u).rgb;float d=dot(N,s),lit=smoothstep(-.08,.35,d)*(.35+.65*max(d,0.));
      float sea=smoothstep(.02,.07,c.b-c.r)*(1.-smoothstep(.15,.35,c.r));
      vec3 o=c*lit*2.1;o+=vec3(1.,.93,.8)*sea*pow(max(dot(N,normalize(s+V)),0.),60.)*.55*smoothstep(0.,.2,d);
      o+=texture2D(night,u).rgb*1.6*smoothstep(.08,-.18,d);float r=1.-max(dot(N,V),0.);o+=vec3(.22,.5,1.)*pow(r,3.2)*smoothstep(-.2,.5,d)*.95;gl_FragColor=vec4(o,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  const earth=new THREE.Mesh(new THREE.SphereGeometry(EARTH.r,128,96),earthMat);earth.position.set(...EARTH.pos);
  const air=new THREE.Mesh(new THREE.SphereGeometry(EARTH.r*1.035,128,96),new THREE.ShaderMaterial({transparent:true,side:THREE.BackSide,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{s:{value:sunDir}},
    vertexShader:'varying vec3 n,v;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(w.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:'uniform vec3 s;varying vec3 n,v;void main(){float r=clamp(dot(normalize(n),normalize(v))*3.9,0.,1.);gl_FragColor=vec4(vec3(.25,.55,1.)*pow(r,2.2)*smoothstep(-.25,.5,dot(n,s))*1.1,1.);}'}));air.position.copy(earth.position);sc.add(earth,air);
  // the same Earth picture is used on screen and in the AR file, so it is downloaded once
  const tex=(url,k,done)=>new THREE.TextureLoader().load(url,t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=gl.capabilities.getMaxAnisotropy();earthMat.uniforms[k].value=t;done?.()});
  fetch('earth.jpg').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>{earthBytes=new Uint8Array(b);tex(URL.createObjectURL(new Blob([b],{type:'image/jpeg'})),'day',()=>$('wait').remove())}).catch(()=>{$('wait').textContent='The Earth picture did not load. Reload the page to try again.'});
  tex('lights.jpg','night');
  const ct=new THREE.CanvasTexture(cellCanvas());ct.colorSpace=THREE.SRGBColorSpace;ct.anisotropy=8;const Mt=o=>new THREE.MeshStandardMaterial(o),Mp=o=>new THREE.MeshPhysicalMaterial(o);
  const M={foil:Mt({color:'#d9a441',metalness:1,roughness:.3,normalMap:new THREE.CanvasTexture(foilCanvas())}),silver:Mt({color:'#c4c9cc',metalness:1,roughness:.32}),cell:Mp({map:ct,metalness:.35,roughness:.28,clearcoat:1,clearcoatRoughness:.08}),white:Mt({color:'#eceeec',roughness:.55}),dark:Mt({color:'#15181b',roughness:.35,metalness:.4}),lens:Mp({color:'#223a66',roughness:.05,clearcoat:1}),aim:new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.75})};
  const sg=Object.entries(satelliteParts()).map(([k,o])=>[k,toGeo(o)]),gg=Object.entries(ghostParts()).map(([k,o])=>[k,toGeo(o)]),rg=toGeo(ringParts().lock);
  const sats=r4.map(i=>{const hold=new THREE.Group(),body=new THREE.Group(),gh=new THREE.Group();hold.position.set(...POS[i]);hold.add(body,gh);sc.add(hold);
    const paint=Mt({color:COL[i],roughness:.45,emissive:COL[i],emissiveIntensity:.25}),beam=new THREE.MeshBasicMaterial({color:COL[i]}),line=new THREE.MeshBasicMaterial({color:COL[i],transparent:true,opacity:.6});
    for(const[k,g]of sg)body.add(new THREE.Mesh(g,k==='paint'?paint:k==='beam'?beam:M[k]));for(const[k,g]of gg)gh.add(new THREE.Mesh(g,k==='ghost'?line:M[k]));
    const ring=new THREE.Mesh(rg,new THREE.MeshBasicMaterial({color:'#4df0b4'}));gh.add(ring);
    const tag=document.createElement('button');tag.className='tag';tag.style.color=COL[i];tag.textContent='Spacecraft '+(i+1);tag.onclick=()=>setView(view===i?-1:i);tag.onpointerdown=e=>e.stopPropagation();stage.append(tag);return{hold,body,gh,ring,tag}});
  const link=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:'#d5dedb',transparent:true,opacity:.4}));sc.add(link);let net='';
  onRun=()=>{sats.forEach((s,i)=>s.gh.quaternion.copy(S).multiply(new Q(...run.end[i])));if(net!==P.net){net=P.net;link.geometry.dispose();link.geometry=toGeo(linkParts(run.E).link)}};
  const q1=new Q(),q2=new Q(),look=new V3(),goal=new V3(),v=new V3();let yaw=.34,pitch=.12,dist=24,W=1,H=1,snap=true;
  stage.onpointerdown=e=>stage.setPointerCapture(e.pointerId);stage.onpointermove=e=>{if(e.buttons){yaw-=e.movementX*.006;pitch=Math.max(-1.3,Math.min(1.3,pitch+e.movementY*.006))}};
  const fit=()=>{W=stage.clientWidth;H=stage.clientHeight;gl.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()},so=new ResizeObserver(fit);so.observe(stage);fit();
  return dt=>{const p=at(now);
    sats.forEach((s,i)=>{q1.set(...run.q[p[0]].slice(4*i,4*i+4));q2.set(...run.q[p[1]].slice(4*i,4*i+4));s.body.quaternion.copy(S).multiply(q1.slerp(q2,p[2]));const on=run.lock[i]!==null&&now>=run.lock[i],k=calm?1:1-Math.exp(-dt*7);s.ring.scale.setScalar(Math.max(.001,mix(s.ring.scale.x,on?1:.001,k)));s.ring.visible=s.ring.scale.x>.01});
    earth.quaternion.set(...earthQuat(earthT,P.rate));
    const t=Math.tan(.314);let gd;if(view<0){goal.set(1,.5,0);gd=Math.max(7.2/t,8.8/(t*cam.aspect))}else if(view<4){goal.set(...POS[view]);gd=10*Math.max(1,1.15/cam.aspect)}else{goal.set(...EARTH.pos);gd=EARTH.r*1.25/t*Math.max(1,1/cam.aspect)}
    const k=snap||calm?1:1-Math.exp(-dt*3.5);snap=false;look.lerp(goal,k);dist+=(gd-dist)*k;
    cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist).add(look);cam.lookAt(look);cam.updateMatrixWorld();
    sats.forEach((s,i)=>{v.set(POS[i][0],POS[i][1]+(POS[i][1]>0&&view<0?-2.05:-2.5),0).project(cam);const ok=v.z<1&&(view<0||view===i);s.tag.style.display=ok?'':'none';if(ok)s.tag.style.transform=`translate(${(v.x*.5+.5)*W}px,${(-v.y*.5+.5)*H}px) translate(-50%,-50%)`});
    gl.render(sc,cam)}}

// ---- AR ----
const png=c=>new Promise(r=>c.toBlob(async b=>r(new Uint8Array(await b.arrayBuffer())),'image/png'));let painted=Promise.all([png(cellCanvas()),png(foilCanvas())]).then(a=>painted=a);
const makeUSDZ=()=>zipStore([['formation.usda',new TextEncoder().encode(buildUSDA(run,Sa,P.speed,P.rate))],['textures/earth.jpg',earthBytes],['textures/cell.png',painted[0]],['textures/foil.png',painted[1]]]);
window.lab={makeUSDZ,get run(){return run},get P(){return P},Sa,load,seek,setView};
const inside=window.top!==window;$('ready').hidden=inside;const say=t=>$('arSay').textContent=t;let saver=null,shared=null;
if(inside&&window.claude?.use)window.claude.use('downloads').then(d=>saver=d).catch(()=>{});
$('ar').onclick=async()=>{
  if(!earthBytes||!Array.isArray(painted)){say('Earth is still loading. Try again in a moment.');return}
  let file;try{file=makeUSDZ()}catch(e){console.error(e);say('The AR file could not be made. Reset everything and try again.');return}
  if(!inside){const a=document.createElement('a'),ar=a.relList.supports?.('ar');if(shared)URL.revokeObjectURL(shared);a.href=shared=URL.createObjectURL(file);
    if(ar){a.rel='ar';a.append(document.createElement('img'));say('Opening AR. To change settings, close it, adjust them here and press the button again.')}else{a.download='spacecraft-formation.usdz';say('AR file saved. Open this page on an iPhone to go straight into AR, or send the file to one.')}
    a.style.display='none';document.body.append(a);a.click();a.remove();return}
  if(!saver){say('This view can’t save the AR file. Open the page in Safari or on a computer.');return}
  try{await saver.save({filename:'spacecraft-formation.zip',data:zipStore([['spacecraft-formation.usdz',new Uint8Array(await file.arrayBuffer())]])});say('Saved. In the iPhone’s Files app, tap the zip, then tap the spacecraft file inside it.')}
  catch(e){say(e?.code==='declined'?'Not saved.':'The AR file could not be saved here. Open the page in Safari or on a computer.')}};

try{frame=start3D()}catch(e){console.error(e);$('wait').textContent='The 3D view could not start in this browser. The chart still works.'}
const boot=d=>{let p=d?.P;if(!p)try{p=JSON.parse(localStorage.getItem('formation-lab'))}catch{}P=clean(p||START);good=JSON.stringify(P);rerun(true);refresh();setView(-1);if(d?.now)seek(d.now);$('play').textContent=playing?'Pause':'Play';
  let prev=performance.now();requestAnimationFrame(function loop(t){const dt=Math.min(.1,Math.max(0,(t-prev)/1000));prev=t;if(!calm||playing)earthT+=dt;if(playing){seek(now+dt*P.speed);if(now>=P.T)pause()}frame(dt);requestAnimationFrame(loop)})};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({P,now}));hot?.ready?hot.ready(boot):boot(hot?.data);
}
