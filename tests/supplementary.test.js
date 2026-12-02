const {test}=require('node:test'),assert=require('node:assert/strict');
const api=import('../math/index.mjs'),data=require('./supplementary-reference.json');
const close=(a,b,t)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b} (abs tol ${t})`);
const near=(a,b,t)=>assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))<=t,`${a} != ${b} (norm tol ${t})`);
for(const [k,c] of data.ground.entries())test(`Ground track DOP853 and independent rotation ${c.profile} ${k}`,async()=>{
 const m=await api,p=m.getProfile(c.profile),initial={r:c.r,v:c.v},options={mu:p.mu,epoch:c.epoch};
 const track=m.sampleGroundTrack(initial,c.times,options),uniform=m.sampleGroundTrack(initial,c.times,options,{uniformRotation:{theta0:.4,omega:p.omegaE}});
 assert.equal(track.status,'ok');assert.equal(uniform.status,'ok');
 track.samples.forEach((s,i)=>{const r=c.samples[i];close(s.t,r.t,0);near(s.r,r.position,1e-6);near(s.unitEcef,r.fixed,3e-10);near(uniform.samples[i].unitEcef,r.uniform,3e-10);close(s.latitude,Math.asin(r.fixed[2]),3e-10);close(m.wrapPi(s.longitude-Math.atan2(r.fixed[1],r.fixed[0])),0,3e-10);});
 const nodes=m.groundTrackNodes(c.coe,p.mu);assert.ok(nodes.defined);near([nodes.sinceAscending,nodes.nextAscending,nodes.nextDescending],c.nodes,1e-10);close(nodes.period,c.period,1e-10);close(m.groundTrackLongitudeShift(c.period,p.omegaE),c.shift,1e-14);
});
for(const [k,c] of data.j2.entries())test(`J2 Gauss time average ${c.profile} ${k}`,async()=>{
 const m=await api,p=m.getProfile(c.profile),x=m.secularJ2Rates(c.a,c.e,c.i,p);near([x.raanRate,x.argpRate],c.rates,1e-15);
 assert.ok(x.raanDefined&&x.argpDefined);
});
for(const [k,c] of data.drag.entries())test(`Drag independent energy and eccentricity derivative average ${c.profile} ${k}`,async()=>{
 const m=await api,p=m.getProfile(c.profile),o={...p,areaToMass:.01,cd:2.2},r=m.averagedDragRates(c.a,c.e,o),high=m.averagedDragRates(c.a,c.e,{...o,quadrature:8192});
 close(r.da,c.discrete[0],1e-17);close(r.de,c.discrete[1],1e-20);close(high.da,c.exact[0],Math.abs(c.exact[0])*2e-6+1e-18);close(high.de,c.exact[1],Math.abs(c.exact[1])*1e-5+1e-20);
});
for(const c of data.decay)test(`Decay history independent averaged ODE ${c.profile}`,async()=>{
 const m=await api,p=m.getProfile(c.profile),r=m.averagedDecayHistory(c,{...p,areaToMass:.01},{duration:c.duration,maxStep:3600});assert.equal(r.status,'ok');assert.equal(r.t,c.duration);near([r.samples.at(-1).a,r.samples.at(-1).e],c.final,1e-8);
 assert.ok(r.samples.every((s,i)=>!i||s.a<=r.samples[i-1].a));
});
for(const c of data.geo)test(`GEO scalar libration DOP853 and elliptic integral ${c.profile}`,async()=>{
 const m=await api,p=m.getProfile(c.profile),g=m.geoLongitudeModel({...p,phase:c.phase,rGeo:c.rGeo}),r=m.advanceGeoLongitude(c.initial,g,c.dt,{maxStep:3600});near([r.longitude,r.rate],c.final,1e-10);
 for(const [a,P] of c.periods)close(m.geoLibrationPeriod(g.K,a),P,1e-6);
 close(g.longitudeAcceleration(g.stable[0]),0,1e-28);assert.ok(g.longitudeAcceleration(g.stable[0]+.01)<0);assert.ok(g.longitudeAcceleration(g.unstable[0]+.01)>0);
 const back=m.advanceGeoLongitude(r,g,-c.dt,{maxStep:3600});close(back.longitude,c.initial.longitude,1e-12);close(back.rate,c.initial.rate,1e-17);
 close(g.energy(r.longitude,r.rate),g.energy(c.initial.longitude,c.initial.rate),1e-21);
});
for(const [k,c] of data.bodies.entries())test(`Sun Earth Moon model and translated geometry ${c.profile} ${k}`,async()=>{
 const m=await api,p=m.getProfile(c.profile),g=m.sunEarthMoonGeometry(c.epoch,{muEarth:p.mu});
 near(g.geocentric.sun,c.sun,2e-4);near(g.geocentric.moon,c.moon,1e-6);near(g.earthFixed.sun,c.fixedSun,.04);near(g.earthFixed.moon,c.fixedMoon,1e-4);
 near(g.sunCentered.earth,m.scale(c.sun,-1),2e-4);near(g.sunCentered.moon,m.subtract(c.moon,c.sun),2e-4);near(g.earthMoonBarycentric.earth,m.scale(c.barycenter,-1),1e-7);
 near(m.add(m.scale(g.earthMoonBarycentric.earth,p.mu),m.scale(g.earthMoonBarycentric.moon,m.constants.THIRD_BODY.muMoon)),[0,0,0],1e-5);
 close(g.phase.elongation,c.elongation,1e-11);close(g.phase.phaseAngle,c.phaseAngle,1e-11);close(g.phase.illuminatedFraction,c.illumination,1e-11);
 close(g.distances.earthMoon,m.norm(c.moon),1e-6);assert.ok(g.phase.longitudeOffset>=0&&g.phase.longitudeOffset<2*Math.PI);
});
for(const [i,c] of data.phases.entries())test(`Lunar geometric phase ${i}`,async()=>{
 const m=await api,p=m.lunarPhaseGeometry(c.sun,c.moon,0);close(p.phaseAngle,c.phaseAngle,1e-14);close(p.elongation,c.elongation,1e-14);close(p.illuminatedFraction,c.illumination,1e-14);
});
for(const profile of ['otc','wgs84']){
 test(`SSO feasibility, local time and critical inclination ${profile}`,async()=>{
  const m=await api,p=m.getProfile(profile),s=m.sunSynchronousInclination(7000,.01,p);assert.equal(s.status,'ok');assert.ok(s.inclination>Math.PI/2);close(m.secularJ2Rates(7000,.01,s.inclination,p).raanRate,s.sunRate,1e-19);assert.equal(m.sunSynchronousInclination(42164,0,p).status,'infeasible');
  const c=m.secularJ2Rates(7000,.02,Math.acos(1/Math.sqrt(5)),p);close(c.argpRate,0,1e-19);const polar=m.secularJ2Rates(7000,.02,Math.PI/2,p);close(polar.raanRate,0,1e-19);
  assert.equal(m.secularJ2Rates(7000,0,0,p).raanDefined,false);assert.equal(m.secularJ2Rates(7000,0,1,p).argpDefined,false);assert.deepEqual(m.nodeMeanLocalTime(0,0),{ascending:12,descending:0});assert.deepEqual(m.nodeMeanLocalTime(Math.PI/2,0),{ascending:18,descending:6});
 });
 test(`Apsis and decay boundaries ${profile}`,async()=>{
  const m=await api,p=m.getProfile(profile),o={...p,areaToMass:0},el=m.ellipseFromApsisAltitudes(400,600,p.re);close(el.a,p.re+500,1e-12);close(el.a*(1-el.e),p.re+400,1e-12);close(el.a*(1+el.e),p.re+600,1e-12);
  const z=m.averagedDecayHistory({a:p.re+400,e:0},o,{duration:90000,maxStep:10000});assert.equal(z.status,'ok');close(z.samples.at(-1).a,p.re+400,0);assert.equal(z.samples.at(-1).e,0);
  assert.equal(m.averagedDecayHistory({a:p.re+100,e:0},o,{duration:100}).status,'minimum-altitude');assert.equal(m.averagedDecayHistory({a:p.re+400,e:0},o,{duration:200,maxStep:10,maxSteps:1}).status,'step-limit');
  assert.throws(()=>m.averagedDragRates(p.re,0.1,o));assert.throws(()=>m.ellipseFromApsisAltitudes(600,400,p.re));assert.throws(()=>m.secularJ2Rates(p.re,0,1,p));
 });
 test(`Ground track poles, direction and stop behavior ${profile}`,async()=>{
  const m=await api,p=m.getProfile(profile);assert.deepEqual(m.groundTrackPoint([0,0,7000],0,{rotationAngle:1}).longitude,null);close(m.groundTrackPoint([0,0,-7000],0,{rotationAngle:1}).latitude,-Math.PI/2,1e-15);
  assert.throws(()=>m.groundTrackPoint([0,0,0],0));assert.equal(m.groundTrackNodes({a:7000,e:0,i:Math.PI,argp:0,nu:0},p.mu).defined,false);
  const bad=m.sampleGroundTrack({r:[7000,0,0],v:[-1,0,0]},[0,1e6],{mu:p.mu,epoch:0,minRadius:p.re});assert.equal(bad.status,'stopped');assert.equal(bad.samples.length,1);assert.ok(bad.lastState.t<bad.lastState.requestedT);
 });
 test(`Sun Moon provider contract and sampling ${profile}`,async()=>{
  const m=await api,p=m.getProfile(profile),epochs=[0,1000,2000],provider=t=>({sun:[1e8,0,0],moon:[0,4e5,t/1000]});const o={muEarth:p.mu,provider,axes:'educational-equatorial',model:'test'};const x=m.sampleSunEarthMoon(epochs,o);assert.deepEqual(x.map(r=>r.epochMs),epochs);assert.deepEqual(x[2].geocentric.moon,[0,4e5,2]);assert.equal(x[0].model,'test');
  assert.throws(()=>m.sunEarthMoonGeometry(0,{muEarth:p.mu,provider}));assert.throws(()=>m.sunEarthMoonGeometry(0,{...o,axes:'unknown'}));assert.throws(()=>m.sunEarthMoonGeometry('2026-01-01',{muEarth:p.mu}));assert.throws(()=>m.lunarPhaseGeometry([1,0,0],[1,0,0]));
 });
}
test('Mean solar and sidereal period arithmetic and lunar alignment',async()=>{const m=await api,s=m.solarSiderealPeriods();close(s.siderealDay,86164.090538,2e-6);close(s.spinRate-s.orbitalRate,2*Math.PI/86400,1e-19);close(m.synodicPeriod(27.32166,365.25636),29.530588,2e-6);assert.equal(m.synodicPeriod(10,10),null);assert.throws(()=>m.synodicPeriod(0,1));});
test('Inclined GEO geometry independent rotating Cartesian state',async()=>{const m=await api;for(const i of [.1,.4,1.2,2.1])for(const u of [0,.4,1.8,3,5]){const r=[Math.cos(u),Math.cos(i)*Math.sin(u),Math.sin(i)*Math.sin(u)],g=m.groundTrackPoint(r,0,{rotationAngle:u}),q=m.inclinedGeoPoint(i,u);close(q.latitude,g.latitude,1e-14);close(m.wrapPi(q.longitudeOffset-g.longitude),0,1e-14);}assert.equal(m.inclinedGeoPoint(Math.PI/2,Math.PI/2).longitudeOffset,null);});
test('SRP lesson integrated eccentricity derivative and tidal limit',async()=>{const m=await api,acc=1e-9,speed=3,sunRate=2e-7,t=1e6,q=m.solarPressureEccentricity(t,{acceleration:acc,speed,sunRate});let ex=0,ey=0;const N=10000;for(let k=0;k<N;k++){const L=sunRate*(k+.5)*t/N;ex-=1.5*acc/speed*Math.sin(L)*t/N;ey+=1.5*acc/speed*Math.cos(L)*t/N;}near([q.ex,q.ey],[ex,ey],1e-12);assert.equal(m.solarPressureEccentricity(0,{acceleration:acc,speed,sunRate}).argp,null);const r=7000,d=1e10,mu=132712440018;close(m.thirdBodyAcceleration([r,0,0],[d,0,0],mu)[0]/m.tidalAccelerationScale(mu,r,d),1,2e-6);});
test('Empirical tilt derivative and elliptic-integral boundary',async()=>{const m=await api;const o={maxInclination:.25,period:53*365.25*86400},t=o.period*.25,h=1000,q=m.geoTiltLesson(t,o);close(q.rate,(m.geoTiltLesson(t+h,o).signedInclination-m.geoTiltLesson(t-h,o).signedInclination)/(2*h),1e-19);close(m.completeEllipticK(0),Math.PI/2,1e-15);assert.equal(m.completeEllipticK(1),Infinity);assert.equal(m.geoLibrationPeriod(1,Math.PI/2),Infinity);});
for(const profile of ['otc','wgs84'])test(`Supplementary lesson magnitudes against original models ${profile}`,async()=>{
 const m=await api,p=m.getProfile(profile),OM=require('./load-math.js'),old=OM.bind(require("../math/index.mjs").constants.SETS[profile]).perturbation;
 for(const h of [400,1000,10000,35786]){const a=m.perturbationMagnitudeEstimates(h,p),b=old.accelerationsAt(h);for(const k of Object.keys(a))a[k]===null?assert.equal(b[k],null):close(a[k]*1000,b[k],Math.max(1e-15,Math.abs(b[k])*1e-13));}
 const r=m.geosynchronousRadius(p.mu,p.omegaE);close(Math.sqrt(p.mu/r**3),p.omegaE,1e-18);close(m.apoapsisLatitude(.9,.4),old.apogeeLatitude(.9*180/Math.PI,.4*180/Math.PI)*Math.PI/180,1e-14);
 close(m.dragHeatProxy(400,7.6),Math.log10(m.atmosphericDensity(400)*7.6**2),1e-14);const sk=m.geoStationkeepingLesson(.5,p.LON22*Math.PI/180);close(sk.eastWest,old.eastWestDvPerYear(.5*180/Math.PI),1e-14);close(sk.northSouth,51.4,1e-14);
});
