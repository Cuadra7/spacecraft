// Butcher & Mathavaraj (2025), Eqs. 16-20, for four spacecraft, plus an optional fixed target direction that each one also follows
const PAPER={th:[[.15,.30,.45],[3.14,2.24,.45],[-.30,.60,-.15],[.30,2.09,.15]],w:[[0,0,.1],[.2,.3,0],[.1,0,0],[.2,0,.1]],
  J:[[15.92,12.54,17.03],[3.75,1.34,3.66],[14.75,20.04,12.15],[6.79,13.67,10.71]],kp:1,kd:3,k:[3,0,0,0],b:[1,0,0],net:'ring',step:90,T:100};
const PAIRS={ring:[[0,1],[1,2],[2,3],[3,0]],complete:[[0,1],[1,2],[2,3],[3,0],[0,2],[1,3]]};
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const inv=a=>[-a[0],-a[1],-a[2],a[3]];
const turn=(q,v)=>{const[x,y,z,s]=q,a=2*(y*v[2]-z*v[1]),b=2*(z*v[0]-x*v[2]),c=2*(x*v[1]-y*v[0]);return[v[0]+s*a+y*c-z*b,v[1]+s*b+z*a-x*c,v[2]+s*c+x*b-y*a]};
const fromVec=v=>{const a=Math.hypot(...v);if(a<1e-12)return[0,0,0,1];const s=Math.sin(a/2)/a;return[v[0]*s,v[1]*s,v[2]*s,Math.cos(a/2)]};
const toVec=q=>{const g=q[3]<0?-1:1,s=Math.hypot(q[0],q[1],q[2]);if(s<1e-12)return[0,0,0];const a=2*Math.atan2(s,g*q[3])*g/s;return[q[0]*a,q[1]*a,q[2]*a]};
const angle=q=>2*Math.atan2(Math.hypot(q[0],q[1],q[2]),Math.abs(q[3]))*180/Math.PI;
// spacecraft i is rolled i*step about the shared x axis, so Rbar_ij = Rx((i-j)*step). A step of 90 gives Eq. 27.
const target=(i,j,step)=>fromVec([(i-j)*step*Math.PI/180,0,0]);
// P.goal: null, or the attitude quaternion spacecraft 1 should reach (the others add their roll to it)
function simulate(P,M=1000){
  const E=PAIRS[P.net],nb=[[],[],[],[]],goal=P.goal||null,aims=goal&&[0,1,2,3].map(i=>mul(goal,target(i,0,P.step)));
  for(const[i,j]of E){nb[i].push([j,inv(target(i,j,P.step))]);nb[j].push([i,inv(target(j,i,P.step))])}
  const Y0=[];P.th.forEach(v=>Y0.push(...fromVec(v)));P.w.forEach(v=>Y0.push(...v));
  const u=new Float64Array(12),qs=[[],[],[],[]],ws=[[],[],[],[]];
  function torque(y){
    for(let i=0;i<4;i++){const n=Math.hypot(y[4*i],y[4*i+1],y[4*i+2],y[4*i+3]);qs[i]=[y[4*i]/n,y[4*i+1]/n,y[4*i+2]/n,y[4*i+3]/n];ws[i]=[y[16+3*i],y[17+3*i],y[18+3*i]]}
    for(let i=0;i<4;i++){let a=-P.k[i]*ws[i][0],b=-P.k[i]*ws[i][1],c=-P.k[i]*ws[i][2];
      const pull=(rel,rb,w2)=>{const e=mul(rb,rel),s=Math.hypot(e[0],e[1],e[2]);
        if(s>1e-14){const th=2*Math.atan2(s,e[3]);let f=0;for(let n=0;n<P.b.length;n++)f+=P.b[n]*Math.sin((n+1)*th);f*=P.kp/s;a-=f*e[0];b-=f*e[1];c-=f*e[2]}   // Eq. 19
        const wj=turn(inv(rel),w2);a-=P.kd*(ws[i][0]-wj[0]);b-=P.kd*(ws[i][1]-wj[1]);c-=P.kd*(ws[i][2]-wj[2])};
      for(const[j,rb]of nb[i])pull(mul(inv(qs[j]),qs[i]),rb,ws[j]);
      if(goal)pull(mul(inv(aims[i]),qs[i]),[0,0,0,1],[0,0,0]);                          // extension: a target that never turns
      u[3*i]=a;u[3*i+1]=b;u[3*i+2]=c}}                                                  // Eq. 20
  function f(y,d){torque(y);
    for(let i=0;i<4;i++){const x=y[4*i],Y=y[4*i+1],z=y[4*i+2],s=y[4*i+3],[a,b,c]=ws[i],J=P.J[i],o=16+3*i;
      d[4*i]=.5*(s*a+Y*c-z*b);d[4*i+1]=.5*(s*b+z*a-x*c);d[4*i+2]=.5*(s*c+x*b-Y*a);d[4*i+3]=-.5*(x*a+Y*b+z*c);
      d[o]=(u[3*i]-(J[2]-J[1])*b*c)/J[0];d[o+1]=(u[3*i+1]-(J[0]-J[2])*a*c)/J[1];d[o+2]=(u[3*i+2]-(J[1]-J[0])*a*b)/J[2]}}
  // Dormand-Prince 5(4), adaptive, landing exactly on each output time
  const A=[[],[1/5],[3/40,9/40],[44/45,-56/15,32/9],[19372/6561,-25360/2187,64448/6561,-212/729],[9017/3168,-355/33,46732/5247,49/176,-5103/18656],[35/384,0,500/1113,125/192,-2187/6784,11/84]],
    er=[71/57600,0,-71/16695,71/1920,-17253/339200,22/525,-1/40],K=A.map(()=>new Float64Array(28)),z=new Float64Array(28);
  let y=Float64Array.from(Y0),t=0,h=.01,calls=0;const D={P,E,t:[],q:[],err:[],rate:[]};
  const save=()=>{torque(y);D.t.push(t);D.q.push(qs.flat());D.rate.push(Math.max(...ws.map(v=>Math.hypot(...v))));
    // with a target: each spacecraft's own angle to its target attitude. Without: angle between connected pairs.
    D.err.push(goal?[0,1,2,3].map(i=>angle(mul(inv(mul(goal,target(i,0,P.step))),qs[i]))):E.map(([i,j])=>angle(mul(inv(target(i,j,P.step)),mul(inv(qs[j]),qs[i])))))};
  save();f(y,K[0]);
  for(let m=1;m<=M;m++){const te=P.T*m/M;
    while(t<te-1e-12){if(++calls>400000)return null;const hh=Math.min(h,te-t);
      for(let s=1;s<7;s++){for(let n=0;n<28;n++){let v=0;for(let r=0;r<s;r++)v+=A[s][r]*K[r][n];z[n]=y[n]+hh*v}f(z,K[s])}
      let e=0;for(let n=0;n<28;n++){let v=0;for(let r=0;r<7;r++)v+=er[r]*K[r][n];e=Math.max(e,Math.abs(hh*v)/(1e-9+1e-7*Math.abs(y[n])))}
      if(!(e<Infinity))return null;
      const g=Math.min(5,Math.max(.2,.9*Math.pow(e+1e-12,-.2)));
      if(e<=1){t=te-t-hh<1e-12?te:t+hh;y=z.slice();K[0].set(K[6]);if(hh===h||g<1)h=hh*g}else h=hh*g}
    save()}
  const worst=D.err.map(r=>Math.max(...r)),since=a=>{let k=a.length;while(k&&a[k-1]<1)k--;return k<a.length?D.t[k]:null};
  D.worst=worst;D.s1=since(worst);
  D.end=[0,1,2,3].map(i=>goal?mul(goal,target(i,0,P.step)):D.q[M].slice(4*i,4*i+4));      // where each one should finish
  D.lock=[0,1,2,3].map(i=>D.s1===null?null:since(D.q.map(q=>angle(mul(inv(D.end[i]),q.slice(4*i,4*i+4))))));
  D.state=D.s1!==null?'ok':D.rate[M]<.002&&D.rate[M*.9|0]<.002?'stuck':'moving';
  return D}
