// Shapes shared by the page and the AR file. Lengths are scene units; the AR file multiplies them by AR_SCALE metres.
const COL=['#ff8272','#74baff','#c5dd74','#cfa6ff'];
const EARTH={pos:[11.5,-1.5,-13],r:8.5,tilt:23.44,first:-25};
const POS=[[-4.7,3.1,0],[-4.7,-3.1,0],[4.7,-3.1,0],[4.7,3.1,0]];
// merge [geometry, material, position, rotation|quaternion, twoSided] parts into one mesh per material
function merge(parts){const out={},m4=new THREE.Matrix4(),v1=new THREE.Vector3(1,1,1);
  for(const[geo,mat,p=[0,0,0],r=[0,0,0],two]of parts){
    const q=r.isQuaternion?r:new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),d=geo.clone().applyMatrix4(m4.compose(new THREE.Vector3(...p),q,v1)),o=out[mat]??={p:[],n:[],uv:[],i:[]},I=d.index.array;
    for(const f of two?[1,-1]:[1]){const b=o.p.length/3;o.p.push(...d.attributes.position.array);for(const x of d.attributes.normal.array)o.n.push(x*f);o.uv.push(...d.attributes.uv.array);
      for(let k=0;k<I.length;k+=3)o.i.push(b+I[k],b+I[k+(f>0?1:2)],b+I[k+(f>0?2:1)])}}
  return out}
const toGeo=o=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(o.uv,2));g.setIndex(o.i);return g};
const Bx=(...a)=>new THREE.BoxGeometry(...a),Cy=(...a)=>new THREE.CylinderGeometry(...a);
// one satellite: x = camera and shared axis, y = solar wings, z = dish
function satelliteParts(){const H=Math.PI/2,L=[],add=(...a)=>L.push(a),V=THREE.Vector3;
  add(Bx(.95,.95,1.15),'foil');for(const z of[-.585,.585])add(Bx(1.02,1.02,.06),'silver',[0,0,z]);
  for(const x of[-.485,.485])add(Bx(.03,.98,.2),'paint',[x,0,-.36]);
  add(Cy(.17,.2,.26,24),'dark',[.6,0,.12],[0,0,-H]);add(Cy(.13,.13,.02,24),'lens',[.735,0,.12],[0,0,-H]);
  for(const s of[-1,1]){add(Cy(.035,.035,.42,10),'silver',[0,s*.66,0]);
    for(const k of[0,1]){const y=s*(1.38+k*1.1);add(Bx(.05,1.05,1.04),'silver',[0,y,0]);for(const f of[-1,1])add(new THREE.PlaneGeometry(.98,.99),'cell',[f*.028,y,0],[0,f*H,0])}
    add(Bx(.07,.05,1.06),'paint',[0,s*3.03,0])}
  const pts=[];for(let i=0;i<=10;i++){const r=.62*i/10;pts.push(new THREE.Vector2(r,r*r*.62))}
  add(new THREE.LatheGeometry(pts,36),'white',[0,0,.86],[H,0,0],true);add(new THREE.TorusGeometry(.62,.018,6,36),'paint',[0,0,1.098]);
  add(Cy(.06,.09,.3,12),'silver',[0,0,.74],[H,0,0]);add(Cy(.05,.07,.12,12),'dark',[0,0,1.32],[H,0,0]);
  for(let i=0;i<3;i++){const a=i*2.094,p=new V(Math.cos(a)*.52,Math.sin(a)*.52,1.03),q=new V(0,0,1.32);
    add(Cy(.011,.011,.62,6),'silver',p.clone().add(q).multiplyScalar(.5).toArray(),new THREE.Quaternion().setFromUnitVectors(new V(0,1,0),q.sub(p).normalize()))}
  add(Cy(.09,.17,.22,20),'dark',[0,0,-.72],[H,0,0]);
  add(Cy(.022,.022,1.9,8),'beam',[1.72,0,.12],[0,0,-H]);add(new THREE.ConeGeometry(.085,.26,14),'beam',[2.78,0,.12],[0,0,-H]);   // where its camera points
  return merge(L)}
// thin outline of the finishing attitude, with a longer white arrow for the target direction
function ghostParts(){const L=[],rod=(p,l,ax)=>L.push([Cy(.012,.012,l,5),'ghost',p,ax==='x'?[0,0,Math.PI/2]:ax==='z'?[Math.PI/2,0,0]:[0,0,0]]);
  const box=(w,h,d,y)=>{for(const a of[-1,1])for(const b of[-1,1]){rod([0,y+a*h/2,b*d/2],w,'x');rod([a*w/2,y,b*d/2],h,'y');rod([a*w/2,y+b*h/2,0],d,'z')}};
  box(1.1,1.1,1.28,0);for(const s of[-1,1])for(const b of[-1,1]){rod([0,s*1.95,b*.56],2.2,'y');rod([0,s*(1.95+b*1.1),0],1.12,'z')}
  L.push([Cy(.014,.014,2.7,8),'aim',[2.1,0,.12],[0,0,-Math.PI/2]],[new THREE.ConeGeometry(.07,.24,14),'aim',[3.5,0,.12],[0,0,-Math.PI/2]]);
  return merge(L)}
const ringParts=()=>merge([[new THREE.TorusGeometry(1.75,.03,8,56),'lock',[0,0,0],[0,Math.PI/2,0]]]);
function linkParts(E){return merge(E.map(([a,b])=>{const A=new THREE.Vector3(...POS[a]),B=new THREE.Vector3(...POS[b]);
  return[Cy(.018,.018,A.distanceTo(B),6),'link',A.clone().add(B).multiplyScalar(.5).toArray(),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),B.sub(A).normalize())]}))}
// painted textures
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const rng=(s=>()=>(s=(s*16807)%2147483647)/2147483647);
const cellCanvas=()=>canvas(256,512,(g,W,H)=>{g.fillStyle='#c9ced2';g.fillRect(0,0,W,H);const a=W/4,b=H/8;for(let i=0;i<4;i++)for(let j=0;j<8;j++){const k=g.createLinearGradient(i*a,j*b,i*a+a,j*b+b);k.addColorStop(0,'#1b2f63');k.addColorStop(1,'#0c1738');g.fillStyle=k;g.fillRect(i*a+2,j*b+2,a-4,b-4);g.fillStyle='rgba(200,215,235,.35)';for(let m=1;m<4;m++)g.fillRect(i*a+m*a/4,j*b+2,1,b-4)}});
const foilCanvas=()=>{const W=256,r=rng(7),h=canvas(W,W,g=>{g.fillStyle='#808080';g.fillRect(0,0,W,W);for(let i=0;i<420;i++){const v=60+r()*150|0;g.fillStyle=`rgba(${v},${v},${v},.45)`;g.beginPath();const x=r()*W,y=r()*W;for(let k=0;k<3;k++)g.lineTo(x+(r()-.5)*62,y+(r()-.5)*62);g.fill()}}).getContext('2d').getImageData(0,0,W,W).data;
  return canvas(W,W,g=>{const m=g.createImageData(W,W),at=(x,y)=>h[4*((y&255)*W+(x&255))]/255;for(let y=0;y<W;y++)for(let x=0;x<W;x++){let a=-(at(x+1,y)-at(x-1,y))*2.2,b=(at(x,y+1)-at(x,y-1))*2.2,n=Math.hypot(a,b,1),o=4*(y*W+x);m.data[o]=(a/n*.5+.5)*255;m.data[o+1]=(b/n*.5+.5)*255;m.data[o+2]=(1/n*.5+.5)*255;m.data[o+3]=255}g.putImageData(m,0,0)})};
