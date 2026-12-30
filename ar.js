// Writes the current run as an animated USDZ file (Apple's AR format): a text USD scene and its textures in an uncompressed zip.
const AR_SCALE=.07;
const n4=v=>{const s=(+v).toFixed(5);return s.includes('.')?s.replace(/\.?0+$/,'')||'0':s};
const tup=(a,k)=>{const o=[];for(let i=0;i<a.length;i+=k)o.push('('+a.slice(i,i+k).map(n4).join(', ')+')');return'['+o.join(', ')+']'};
const lin=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return n4(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)});
const quat=q=>`(${[q[3],q[0],q[1],q[2]].map(v=>(+v).toFixed(6)).join(', ')})`;
const usdMesh=(name,m,mat)=>{let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];m.p.forEach((v,i)=>{lo[i%3]=Math.min(lo[i%3],v);hi[i%3]=Math.max(hi[i%3],v)});
  return`def Mesh "${name}" (prepend apiSchemas = ["MaterialBindingAPI"]) {
float3[] extent = [(${lo.map(n4).join(', ')}), (${hi.map(n4).join(', ')})]
int[] faceVertexCounts = [${Array(m.i.length/3).fill(3).join(', ')}]
int[] faceVertexIndices = [${m.i.join(', ')}]
normal3f[] normals = ${tup(m.n,3)} (interpolation = "vertex")
point3f[] points = ${tup(m.p,3)}
texCoord2f[] primvars:st = ${tup(m.uv,2)} (interpolation = "vertex")
uniform token subdivisionScheme = "none"
rel material:binding = </Formation/Materials/${mat}>
}
`};
function usdMat(name,{c='#ffffff',rough=.5,metal=0,glow=0,coat=0,map,normal}){const P=`/Formation/Materials/${name}`;
  const tex=(id,f,raw)=>`def Shader "${id}" {
uniform token info:id = "UsdUVTexture"
asset inputs:file = @textures/${f}@
float2 inputs:st.connect = <${P}/uv.outputs:result>
token inputs:sourceColorSpace = "${raw?'raw':'sRGB'}"
token inputs:wrapS = "repeat"
token inputs:wrapT = "repeat"
${raw?'float4 inputs:scale = (2, 2, 2, 1)\nfloat4 inputs:bias = (-1, -1, -1, 0)\n':''}float3 outputs:rgb
}
`;
  return`def Material "${name}" {
token outputs:surface.connect = <${P}/S.outputs:surface>
def Shader "S" {
uniform token info:id = "UsdPreviewSurface"
${map?`color3f inputs:diffuseColor.connect = <${P}/map.outputs:rgb>`:`color3f inputs:diffuseColor = (${lin(c).join(', ')})`}
${glow?`color3f inputs:emissiveColor = (${lin(c).map(v=>n4(v*glow)).join(', ')})\n`:''}${coat?`float inputs:clearcoat = ${coat}\nfloat inputs:clearcoatRoughness = 0.08\n`:''}float inputs:roughness = ${rough}
float inputs:metallic = ${metal}
${normal?`normal3f inputs:normal.connect = <${P}/normal.outputs:rgb>\n`:''}token outputs:surface
}
${map||normal?`def Shader "uv" {
uniform token info:id = "UsdPrimvarReader_float2"
string inputs:varname = "st"
float2 outputs:result
}
`:''}${map?tex('map',map):''}${normal?tex('normal',normal,true):''}}
`}
const usdX=(name,ops,body)=>{const o=ops.map(x=>x[0]);return`def Xform "${name}" {
${ops.map(x=>x[1]).join('\n')}
uniform token[] xformOpOrder = [${o.map(x=>`"xformOp:${x}"`).join(', ')}]
${body}}
`};
const opT=p=>['translate',`double3 xformOp:translate = (${p.map(n4).join(', ')})`],opS=s=>['scale',`float3 xformOp:scale = (${s}, ${s}, ${s})`],opQ=q=>['orient',`quatf xformOp:orient = ${quat(q)}`];
// every animated value also gets a resting value, and one sample per frame over the whole scene, so all parts share one timeline
const opQs=L=>['orient',`quatf xformOp:orient = ${quat(L.at(-1))}\nquatf xformOp:orient.timeSamples = {\n${L.map((q,k)=>`${k}: ${quat(q)},`).join('\n')}\n}`];
// run: simulation result, S: scene rotation [x,y,z,w], speed: simulated seconds per second, earthRate: times real rotation
function buildUSDA(run,S,speed,earthRate){
  const secs=run.P.T/speed,fps=secs>60?15:30,N=Math.round(secs*fps),m=run.t.length-1;
  const slerp=(a,b,f)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=b.map(v=>-v);d=-d}if(d>.999999)return a.map((v,i)=>v+(b[i]-v)*f);const t=Math.acos(d),s=Math.sin(t);return a.map((v,i)=>(v*Math.sin((1-f)*t)+b[i]*Math.sin(f*t))/s)};
  const at=(i,t)=>{const x=Math.min(m,t/run.P.T*m),a=Math.min(m-1,Math.floor(x));return mul(S,slerp(run.q[a].slice(4*i,4*i+4),run.q[a+1].slice(4*i,4*i+4),x-a))};
  const smooth=L=>{for(let k=1;k<L.length;k++)if(L[k].reduce((s,v,i)=>s+v*L[k-1][i],0)<0)L[k]=L[k].map(v=>-v);return L};
  const sat=satelliteParts(),gh=ghostParts(),ring=ringParts(),MAT={foil:'Foil',silver:'Silver',cell:'Cell',white:'Dish',dark:'Dark',lens:'Lens',aim:'Aim',lock:'Lock'};
  let body='';
  for(let i=0;i<4;i++){
    body+=usdX(`Spacecraft${i+1}`,[opT(POS[i]),opQs(smooth(Array.from({length:N+1},(_,k)=>at(i,k/fps*speed))))],Object.entries(sat).map(([k,g])=>usdMesh(k,g,MAT[k]||`Paint${i+1}`)).join(''));
    body+=usdX(`Target${i+1}`,[opT(POS[i]),opQ(mul(S,run.end[i]))],Object.entries(gh).map(([k,g])=>usdMesh(k,g,MAT[k]||`Paint${i+1}`)).join(''));
    // a green ring opens when this spacecraft is within 1 degree of its target for good
    if(run.lock[i]!==null){const k=Math.min(N-1,Math.round(run.lock[i]/speed*fps)),g=Math.min(N,k+8);
      body+=usdX(`Locked${i+1}`,[opT(POS[i]),opQ(mul(S,run.end[i])),['scale',`float3 xformOp:scale = (1, 1, 1)\nfloat3 xformOp:scale.timeSamples = {\n${Array.from({length:N+1},(_,f)=>{const v=n4(Math.min(1,Math.max(.001,(f-k)/Math.max(1,g-k))));return`${f}: (${v}, ${v}, ${v}),`}).join('\n')}\n}`]],usdMesh('ring',ring.lock,'Lock'))}}
  body+=usdX('Links',[opT([0,0,0])],usdMesh('links',linkParts(run.E).link,'Link'));
  const e=new THREE.SphereGeometry(EARTH.r,96,64),eg={p:[...e.attributes.position.array],n:[...e.attributes.normal.array],uv:[...e.attributes.uv.array],i:[...e.index.array]};
  body+=usdX('Earth',[opT(EARTH.pos),opQs(smooth(Array.from({length:N+1},(_,k)=>earthQuat(k/fps,earthRate))))],usdMesh('globe',eg,'Earth'));
  const mats=usdMat('Foil',{c:'#d9a441',rough:.3,metal:1,normal:'foil.png'})+usdMat('Silver',{c:'#c4c9cc',rough:.32,metal:1})+usdMat('Cell',{rough:.28,metal:.35,coat:1,map:'cell.png'})+usdMat('Dish',{c:'#eceeec',rough:.55})+usdMat('Dark',{c:'#15181b',rough:.35,metal:.4})+
    usdMat('Lens',{c:'#223a66',rough:.05,coat:1})+usdMat('Aim',{c:'#ffffff',rough:.6,glow:.5})+usdMat('Lock',{c:'#4df0b4',rough:.6,glow:.7})+usdMat('Link',{c:'#d5dedb',rough:.6,glow:.3})+usdMat('Earth',{rough:.85,map:'earth.jpg'})+COL.map((c,i)=>usdMat(`Paint${i+1}`,{c,rough:.45,glow:.3})).join('');
  return`#usda 1.0
(
defaultPrim = "Formation"
endTimeCode = ${N}
framesPerSecond = ${fps}
metersPerUnit = 1
startTimeCode = 0
timeCodesPerSecond = ${fps}
upAxis = "Y"
)
def Xform "Formation" (kind = "component") {
${usdX('Scene',[opT([0,(EARTH.r-EARTH.pos[1])*AR_SCALE+.03,0]),opS(AR_SCALE)],body)}def Scope "Materials" {
${mats}}
}
`}
// Earth turns eastward about a tilted axis; 86164 s is one real turn
function earthQuat(secs,rate){const d=Math.PI/180;return mul(fromVec([14*d,0,-EARTH.tilt*d]),fromVec([0,EARTH.first*d+(2*Math.PI*(secs*rate/86164%1)),0]))}
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^c>>>1:c>>>1;t[n]=c>>>0}return b=>{let c=~0;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^c>>>8;return~c>>>0}})();
// stored zip; every file's bytes start on a 64-byte boundary, as USDZ requires
function zipStore(files){const parts=[],dir=[];let at=0,enc=new TextEncoder();
  for(const[name,data]of files){const nm=enc.encode(name),crc=CRC(data);let x=(64-(at+30+nm.length)%64)%64;if(x&&x<4)x+=64;
    const h=new Uint8Array(30+nm.length+x),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,10,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,nm.length,true);v.setUint16(28,x,true);h.set(nm,30);
    if(x){v.setUint16(30+nm.length,0x1986,true);v.setUint16(32+nm.length,x-4,true)}
    const c=new Uint8Array(46+nm.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,10,true);w.setUint16(6,10,true);w.setUint16(14,33,true);w.setUint32(16,crc,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,nm.length,true);w.setUint32(42,at,true);c.set(nm,46);dir.push(c);
    parts.push(h,data);at+=h.length+data.length}
  const size=dir.reduce((s,c)=>s+c.length,0),e=new Uint8Array(22),v=new DataView(e.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,at,true);
  return new Blob([...parts,...dir,e],{type:'model/vnd.usdz+zip'})}
