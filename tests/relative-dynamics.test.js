const {test}=require('node:test'),assert=require('node:assert/strict');
const data=require('./reference-data.json').relative,api=import('../math/index.mjs');
const epoch=Date.parse('2026-01-01T00:00:00Z');
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function near(a,b,tol,label){assert.ok(dist(a,b)<=tol,`${label}: ${dist(a,b)} > ${tol}`);}
function stateNear(a,b,p=1e-6,v=1e-9){near(a.slice(0,3),b.slice(0,3),p,'position');near(a.slice(3),b.slice(3),v,'velocity');}
for(const c of data.cw)test(`CW independent matrix exponential ${c.profile} a=${c.radius} nt=${c.n*c.t}`,async()=>{
 const m=await api,n=c.n,t=c.t,phi=m.cwStm(n,t),P=phi.rr.map((r,i)=>r.concat(phi.rv[i])).concat(phi.vr.map((r,i)=>r.concat(phi.vv[i])));
 assert.ok(Math.abs(m.circularMeanMotion(c.radius,m.getProfile(c.profile).mu)-n)<1e-18);
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){const scale=(j<3?1:n)/(i<3?1:n);assert.ok(Math.abs((P[i][j]-c.matrix[i][j])*scale)<=2e-11*Math.max(1,Math.abs(c.matrix[i][j]*scale)),`scaled matrix ${i},${j}`);}
 const actual=m.cwPropagate(c.state,n,t);stateNear(actual,c.expected,1e-9,1e-12);
 stateNear(m.cwPropagate(actual,n,-t),c.state,1e-8,1e-11);
 const rmoe=m.rmoeFromState(c.state,n);stateNear(m.stateFromRmoe(rmoe,n,t),c.expected,1e-9,1e-12);
 stateNear(m.stateFromRmoe(m.rmoeAt(rmoe,n,t),n),actual,1e-9,1e-12);
 if(Math.abs(Math.sin(n*t))>.01){const target=c.expected.slice(0,3),ans=m.cwTransferVelocity(c.state.slice(0,3),target,n,t);assert.equal(ans.status,'unique');near(ans.v,c.state.slice(3),1e-11,'targeting');}
});
for(const c of data.exact)test(`Independent nonlinear relative states ${c.profile} J2=${c.j2} t=${c.t}`,async()=>{
 const m=await api,C=m.getProfile(c.profile),opts={mu:C.mu,earth:C,forces:{j2:c.j2},epoch};
 const svc=m.createRelativeMotionService(c.target,c.chase,opts),r=svc.stateAt(c.t),u=svc.stateAt(c.t,{axes:'curvilinear'});
 assert.equal(r.status,'ok');assert.equal(u.status,'ok');stateNear([...r.rho,...r.rhoDot],c.rect,1e-6,1e-9);stateNear([...u.rho,...u.rhoDot],c.curv,1e-6,1e-9);assert.ok(Math.abs(r.range-c.range)<1e-6);
 for(const s of [r,u]){const back=m.chaseInitialFromRelative(s.target,[...s.rho,...s.rhoDot],s.axes);near(back.r,s.chase.r,1e-10,'inverse position');near(back.v,s.chase.v,1e-12,'inverse velocity');assert.equal(back.t,c.t);}
 if(c.j2){const sample=svc.stateAt(c.t,{sampled:true});assert.equal(sample.status,'ok');stateNear([...sample.rho,...sample.rhoDot],c.rect,1e-5,1e-7);}
 console.log({profile:c.profile,j2:c.j2,t:c.t,drKm:dist(r.rho,c.rect.slice(0,3)),dvKmS:dist(r.rhoDot,c.rect.slice(3)),curvDrKm:dist(u.rho,c.curv.slice(0,3)),curvDvKmS:dist(u.rhoDot,c.curv.slice(3))});
});
for(const c of data.mappings)test(`Course element mapping ${c.profile} i=${c.target.i} f=${c.f}`,async()=>{
 const m=await api,mu=m.getProfile(c.profile).mu,r=m.rmoeFromCoes(c.target,c.chase,mu),s=m.stateFromRmoe(r,c.n);
 // This is a first-order map, not an exact COE/relative-state conversion. Use scale-dependent bounds.
 stateNear(s,c.exact,.03*c.f*c.f,4e-5*c.f*c.f);
 const reconstructed=m.coesFromRmoe(c.target,r),r2=m.rmoeFromCoes(c.target,reconstructed,mu);
 stateNear(m.stateFromRmoe(r2,c.n),s,1e-8,1e-11);
 console.log({profile:c.profile,i:c.target.i,f:c.f,mapErrorKm:dist(s.slice(0,3),c.exact.slice(0,3)),mapRateErrorKmS:dist(s.slice(3),c.exact.slice(3))});
});
for(const profile of ['otc','wgs84'])test(`CW linearization error reduces quadratically ${profile}`,async()=>{
 const m=await api,C=m.getProfile(profile),cases=data.linear.filter(x=>x.profile===profile),errors=[];
 for(const c of cases){const opts={mu:C.mu,epoch};const s=m.createRelativeMotionService(c.target,c.chase,opts).stateAt(c.t),cw=m.cwPropagate(c.state,c.n,c.t);stateNear(cw,c.cw,1e-9,1e-12);stateNear([...s.rho,...s.rhoDot],c.nonlinear);errors.push(dist(cw.slice(0,3),s.rho));}
 assert.ok(errors[0]/errors[1]>90&&errors[1]/errors[2]>90);console.log({profile,positionLinearizationErrorsKm:errors});
});
test('CW zero time, singular targeting, derivative and burn',async()=>{
 const m=await api,n=.001,s=[1,2,3,.01,.02,.03];assert.deepEqual(m.cwPropagate(s,n,0),s);assert.deepEqual(m.cwTransferVelocity([1,2,3],[1,2,3],n,0),{status:'singular-in-plane',v:null});
 const half=Math.PI/n,full=2*Math.PI/n;assert.equal(m.cwTransferVelocity([1,2,3],[0,0,-3],n,half).status,'nonunique-cross-track');assert.equal(m.cwTransferVelocity([1,2,3],[0,0,0],n,half).status,'unreachable-cross-track');assert.equal(m.cwTransferVelocity([1,2,3],[0,0,0],n,full).status,'singular-in-plane');
 const tiny=m.cwStm(n,1e-8);assert.ok(tiny.rv[0][1]>0&&tiny.rr[1][0]<0);const d=m.cwDerivative(s,n);near(d,m.cwPropagate(s,n,.001).map((x,i)=>(x-m.cwPropagate(s,n,-.001)[i])/.002),1e-11,'CW derivative');
 assert.deepEqual(m.applyRelativeBurn(s,[1,2,3]),[1,2,3,1.01,2.02,3.03]);for(const bad of [0,-1,NaN])assert.throws(()=>m.cwStm(bad,10));assert.throws(()=>m.cwPropagate([1,2,3],n,0));
});
test('Curvilinear chart boundaries and variable radius rates',async()=>{
 const m=await api,rt=7000,rd=.4;
 for(const s of [[0,0,0,0,0,0],[20,500,100,.2,-.5,.1],[-13000,5,250,-.1,.1,.3]]){const c=m.curvilinearFromRect(s,rt,rd);stateNear(m.rectFromCurvilinear(c,rt,rd),s,1e-9,1e-12);}
 assert.throws(()=>m.curvilinearFromRect([-rt,0,5,0,0,0],rt,rd));assert.throws(()=>m.curvilinearFromRect([-rt,0,0,0,0,0],rt,rd));assert.throws(()=>m.rectFromCurvilinear([0,0,rt*Math.PI/2,0,0,0],rt,rd));assert.throws(()=>m.rectFromCurvilinear([0,rt*4,0,0,0,0],rt,rd));
 // Equal radius and angular lead: zero curvilinear radial displacement, nonzero chord radial offset.
 const th=.2,s=[rt*(Math.cos(th)-1),rt*Math.sin(th),0,0,0,0],c=m.curvilinearFromRect(s,rt,0);near(c.slice(0,3),[0,rt*th,0],1e-10,'arc');assert.ok(s[0]<0);
});
test('Nonlinear relative states reject failed or mismatched epochs and radial target',async()=>{
 const m=await api,mu=398600.4418,r=[7000,0,0],v=[0,8,0],a={r,v},T=m.createPropagationService(a,{mu,epoch}),C=m.createPropagationService(a,{mu,epoch:epoch+1});assert.equal(m.relativeAt(T,C,50).status,'unavailable');
 const bad=m.createPropagationService({r,v:[-1,0,0]},{mu,epoch,minRadius:6500});const x=m.relativeAt(T,bad,1200);assert.equal(x.status,'unavailable');assert.equal(x.rho,null);assert.notEqual(x.chase.t,1200);
 assert.throws(()=>m.relativeAt(bad,T,0));assert.throws(()=>m.relativeAt(T,T,0,{axes:'wrong'}));assert.throws(()=>m.chaseInitialFromRelative(x.chase,[0,0,0,0,0,0]));
 const S=m.createRelativeMotionService(a,a,{mu,epoch});assert.deepEqual(S.trajectory([5,-5,0,5]).map(z=>z.t),[5,-5,0,5]);assert.deepEqual(S.stateAt(8).rho,[0,0,0]);
});
test('RMOE modal geometry, phase advance, drift and phase-specific burn rules',async()=>{
 const m=await api,n=.001,a=7000,mode={xc:2,yc0:1,C:3,zmax:4,M0:.3,dM0:.4};
 const zero=m.rmoeFromState([0,0,0,0,0,0],n);assert.equal(zero.M0,null);assert.equal(zero.dM0,null);assert.equal(m.classifyRelativeMotion(zero).atTarget,true);
 const d=m.driftRate(mode,n,a);assert.equal(d.kmPerSec,-.003);assert.ok(Math.abs(d.kmPerRev-d.kmPerSec*2*Math.PI/n)<1e-12);assert.equal(m.classifyRelativeMotion(mode).key,'corkscrew');
 const loop=m.nmcLoop(mode,120);near(loop[0],loop.at(-1),1e-12,'closed geometric loop');assert.equal(m.sampleCwTrajectory(mode,n,0,10,3).length,3);stateNear(m.sampleCwTrajectory(mode,n,0,10,3)[1],m.stateFromRmoe(mode,n,5));assert.ok(Math.abs(m.timeToPhase(3*Math.PI/2,0,n)-Math.PI/(2*n))<1e-10);
 const rules=m.rmoeBurnRules(n);assert.equal(rules.raise(2),n);assert.equal(rules.recenter(2),-n);assert.equal(rules.resize(2,-1),-2*n);assert.equal(rules.crossTrack(2,1),2*n);assert.equal(rules.driftOverRevs(6*Math.PI,1),-n);
 const b=m.boundaryTable(mode,n);assert.equal(b.inPlane[0].x,mode.xc-mode.C);assert.equal(b.cross[1].z,mode.zmax);assert.throws(()=>m.stateFromRmoe({...mode,M0:null},n));assert.throws(()=>m.rmoeFromCoes({a,e:.1,i:0,raan:0,argp:0,nu:0},{a,e:0,i:0,raan:0,argp:0,nu:0},398600.4418));
});
test('CW service rotates/reconstructs inertial display without propagating an exact chase',async()=>{
 const m=await api,mu=398600.4418,a=7000,n=Math.sqrt(mu/a**3),s0=[1,2,3,.001,.002,.003],target={r:[a,0,0],v:[0,a*n,0],t:37};
 const service=m.createCwMotionService(target,s0,{mu,epoch});for(const dt of [-300,0,100,1000]){
  const t=37+dt,x=service.stateAt(t),s=m.cwPropagate(s0,n,dt),q=n*dt,c=Math.cos(q),z=Math.sin(q);
  assert.equal(x.status,'ok');stateNear([...x.rho,...x.rhoDot],s,1e-10,1e-12);
  near(x.chase.r,[(a+s[0])*c-s[1]*z,(a+s[0])*z+s[1]*c,s[2]],1e-8,'inertial reconstruction');
  near(x.chase.v,[(s[3]-n*s[1])*c-(a*n+s[4]+n*s[0])*z,(s[3]-n*s[1])*z+(a*n+s[4]+n*s[0])*c,s[5]],1e-11,'inertial rate');
 }
 assert.throws(()=>m.createCwMotionService({...target,v:[0,8,0]},s0,{mu,epoch}));assert.throws(()=>m.createCwMotionService(target,s0,{mu,epoch,forces:{j2:true}}));assert.throws(()=>m.createCwMotionService({...target,v:[0,12,0]},s0,{mu,epoch}));
});
test('Element differences wrap angles; invalid inverse geometry rejected',async()=>{
 const m=await api,T={a:7000,e:0,i:.1,raan:6.2,argp:6.1,nu:6.0},C={a:7001,e:.001,i:.2,raan:.1,argp:.2,nu:.3};const d=m.coeDifference(T,C),back=m.coeFromDifference(T,d);
 for(const k of Object.keys(C))assert.ok(Math.abs(back[k]-C[k])<1e-12);assert.throws(()=>m.coeFromDifference(T,{...d,di:-1}));
});
