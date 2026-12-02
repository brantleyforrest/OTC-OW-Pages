const {test}=require('node:test'),assert=require('node:assert/strict');
const OM=require('./load-math.js');
const api=import('../math/index.mjs');
const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b} (tol ${tol})`);
const near=(a,b,tol)=>a.forEach((x,i)=>close(x,b[i],tol));
const rad=Math.PI/180;
const toRad=c=>({...c,i:c.i*rad,raan:c.raan*rad,argp:c.argp*rad,nu:c.nu*rad});
test('Scalar Kepler: residual, revolution count, independent true-anomaly geometry',async()=>{
 const K=await api;
 for(const e of [0,.2,.8,.97,.999999])for(const m of [-20,-Math.PI,-.2,-1e-9,0,1e-9,.2,Math.PI,20]){
   const E=K.solveEllipticAnomaly(m,e);close(E-e*Math.sin(E),m,2e-14*Math.max(1,Math.abs(m)));
   close(K.solveEllipticAnomaly(m+2*Math.PI,e)-E,2*Math.PI,2e-8);
   assert.equal(OM.kepler.solve(m,e),E);
   const nu=K.ellipticTrueFromEccentric(E,e);
   const r=[Math.cos(E)-e,Math.sqrt(1-e*e)*Math.sin(E)];const norm=Math.hypot(...r);
   near([Math.cos(nu),Math.sin(nu)],r.map(x=>x/norm),3e-10);
   close(K.wrapPi(K.ellipticMeanFromTrue(nu,e)-m),0,3e-10);
 }
 for(const e of [-.01,1,2])assert.throws(()=>K.solveEllipticAnomaly(1,e));
});
for(const profile of ['otc','wgs84']){
 test(`${profile}: valid COE/RMOE adapters and invalid editor candidate path`,async()=>{
  const K=await api,C=OM.OC.SETS[profile],M=OM.bind(C).rpo;
  for(const i of [0,.5,51.6,90,179.5,180]){
   const t={a:7000,e:0,i,raan:30,argp:40,nu:70},c={...t,a:7003,e:.001,i:i===180?179.9:i+.1,raan:30.01,argp:40,nu:70.01};
   const r=M.rmoeFromCoes(t,c),ref=K.rmoeFromCoes(toRad(t),toRad(c),C.mu);
   near([r.xc,r.yc0,r.C,r.zmax,r.M0*rad,r.dM0*rad],[ref.xc,ref.yc0,ref.C,ref.zmax,ref.M0,ref.dM0],1e-10);
   const back=M.coesFromRmoe(t,r),r2=M.rmoeFromCoes(t,back);near([r2.xc,r2.yc0,r2.C,r2.zmax],[r.xc,r.yc0,r.C,r.zmax],1e-8);
   const d=M.coeDifference(t,c),recon=M.coeFromDifference(t,d);near(Object.values(recon),Object.values(c),1e-9);
   const invalid={...c,e:-.01};assert.equal(M.orbitProblem(M.coeFromDifference(t,M.coeDifference(t,invalid))),'e');
   assert.throws(()=>K.coeFromDifference(toRad(t),{...d,di:0,draan:0,dargp:0,dnu:0,de:-.01}));
  }
 });
 test(`${profile}: page maneuver adapters preserve signed burn magnitudes and periodic paths`,async()=>{
  const K=await api,C=OM.OC.SETS[profile],M=OM.bind(C),n=K.circularMeanMotion(42164,C.mu),P=2*Math.PI/n;
  for(const [r1,r2] of [[7000,14000],[14000,7000],[7000,7000]]){
   const h=M.maneuver.solveHohmann(r1,r2),v1=Math.sqrt(C.mu/r1),v2=Math.sqrt(C.mu/r2),a=(r1+r2)/2;
   close(h.dv_total,Math.abs(Math.sqrt(C.mu*(2/r1-1/a))-v1)+Math.abs(v2-Math.sqrt(C.mu*(2/r2-1/a))));
   close(h.tof_s,Math.PI*Math.sqrt(a**3/C.mu),1e-8);
  }
  close(M.maneuver.combinedBurnDv(7,7,1e-7),14*Math.sin(1e-7*rad/2),1e-15);
  const circle=M.burns.forcedCircle(n,5,8,P/2);assert.equal(circle.path.length,168);assert.equal(circle.burns.length,8);
  near(circle.path[0],circle.path.at(-1),1e-8);close(circle.lapDv,circle.burns.reduce((a,b)=>a+Math.hypot(...b.dv),0),1e-12);
  const hold=M.burns.teardropHold(n,[5,0,0],P/4);assert.equal(hold.path.length,91);near(hold.path[0],hold.path.at(-1),1e-8);close(hold.cost,Math.hypot(...hold.dv),1e-12);
 });
 test(`${profile}: secular adapters and model domain`,async()=>{
  const K=await api,C=OM.OC.SETS[profile],M=OM.bind(C),a=8000,e=.1,i=51.6,q=K.secularJ2Rates(a,e,i*rad,C);
  const rate=M.perturbation.j2Rates(a,e,i);close(rate.nodeDegDay,q.raanRate*86400/rad);close(rate.perigeeDegDay,q.argpRate*86400/rad);
  assert.throws(()=>M.perturbation.j2Rates(7000,.5,45));
  assert.ok(Number.isNaN(M.sunSync.sunSyncInclination(42164)));
  close(M.sunSync.nodeLocalTime(180,0),0);close(M.sunSync.nodeLocalTime(90,0),18);
  const r=[7000,20,-10],s=[149597870,0,0],mu=1.3271244e11;
  near(M.perturbation.thirdBodyAccel(mu,s,r),K.thirdBodyAcceleration(r,s,mu).map(x=>1000*x),1e-15);
 });
}
for(const profile of ['otc','wgs84'])test(`${profile}: lesson phasing, averaged drag and GEO longitude adapters`,async()=>{
 const K=await api,C=OM.OC.SETS[profile],M=OM.bind(C),P=M.perturbation;
 for(const phi of [-60,0,60]){
  const q=M.rendezvous.solveCoOrbital({Rchase:10000,phi0:phi,k:3}),r=K.coorbitalPhasing(10000,phi*rad,3,C.mu);
  close(q.a_phasing,r.a,1e-9);close(q.TOF_rendezvous,r.time,1e-8);close(q.dv_total,r.totalDv,1e-12);
 }
 const s={lon:1.2,rate:1e-8},model=K.geoLongitudeModel({mu:P.MU,re:P.RE,J22:P.J22,phase:P.LON22*rad,rGeo:P.R_GEO});
 const q=K.advanceGeoLongitude({longitude:s.lon,rate:s.rate},model,2.4*86400,{maxStep:86400});assert.equal(P.stepLongitude(s,2.4),s);near([s.lon,s.rate],[q.longitude,q.rate],1e-14);
 const b=0.01,d=P.dragRates(7200,.02,b),r=K.averagedDragRates(7200,.02,{mu:P.MU,re:P.RE,areaToMass:b,cd:1,solar:'mean',quadrature:360});
 close(d.da,r.da,1e-10);close(d.de,r.de,1e-13);
});
