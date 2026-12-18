const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const load=async()=>({...await import('../math/index.mjs'),
 createEarthRotationLessonModel:require('../tools/frames-and-time/solar-sidereal-day/solar-sidereal-day-math.js').createEarthRotationModel,
 createOrbitLessonModel:require('../tools/inertial-frame/orbit-equation/orbit-equation-math.js').createOrbitModel,
 createEnergyLessonModel:require('../tools/inertial-frame/mechanical-energy/mechanical-energy-math.js').createEnergyModel,
 createToolTemplateLessonModel:require('../tools/_template/tool-template/tool-template-math.js').createToolTemplateModel,
 createManeuverGeometryLessonModel:require('../tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js').createManeuverGeometryModel});
const near=(x,y,t=1e-11)=>assert.ok(Math.abs(x-y)<=t*Math.max(1,Math.abs(y)),`${x} != ${y}`);
test('Bound ellipse geometry, focal position and energy satisfy independent conic identities',async()=>{
 const m=await load(),mu=398600.4418,a=12000;
 for(const e of [0,.2,.75,.99]){
  const g=m.ellipseGeometry(a,e);near(g.p,a*(1-e*e));near(g.b*g.b+a*a*e*e,a*a);near(g.rp+g.ra,2*a);
  for(const E of [0,.3,Math.PI/2,Math.PI,5]){
   const r=m.ellipsePositionFromE(a,e,E),R=Math.hypot(...r),nu=Math.atan2(r[1],r[0]);near(R,a*(1-e*Math.cos(E)));near(m.conicRadius(g.p,e,nu),R);near(((r[0]+a*e)/a)**2+(r[1]/g.b)**2,1);
   const v=m.conicVelocity(g.p,e,nu,mu),V=Math.hypot(...v);near(V,m.ellipticalSpeed(R,a,mu));near(V*V/2-mu/R,-mu/(2*a));near(m.ellipseEnergy(a,mu),-mu/(2*a));near(r[0]*v[1]-r[1]*v[0],Math.sqrt(mu*g.p));
   const q=m.specificEnergies(R,V,mu);near(q.ke+q.pe,-mu/(2*a));
  }
 }
 near(m.circularSpeed(a,mu),Math.sqrt(mu/a));near(m.ellipsePeriod(a,mu),2*Math.PI*Math.sqrt(a**3/mu));near(m.ellipseRadius(a,-.2,0),1.2*a);assert.throws(()=>m.ellipseGeometry(a,1));assert.throws(()=>m.ellipticalSpeed(3*a,a,mu));
});
test('Ideal mean Sun and solar/sidereal lesson agree with independent angular geometry',async()=>{
 const m=await load(),day=86400,year=365.2422*day,ob=23.44*Math.PI/180;
 const model=m.createEarthRotationLessonModel({}, {TIME:{DAY_S:day,TROPICAL_YEAR_DAYS:365.2422}});
 near(model.SIDEREAL_DAY,day*year/(day+year));near(model.EXTRA_ROTATION_PER_DAY,360*day/year);near(model.SPIN_RATE*model.SIDEREAL_DAY,360);near(model.timeForRotation(360),model.SIDEREAL_DAY);
 for(const [t,expected] of [[0,[1,0,0]],[year/4,[0,Math.cos(ob),Math.sin(ob)]],[year/2,[-1,0,0]]])m.uniformSunDirection(t,year,ob).forEach((x,i)=>near(x,expected[i]));
});
test('Lesson energy, orbit and template use explicit constant inputs',async()=>{
 const m=await load(),C=m.getProfile('otc'),K={solve:m.solveEllipticAnomaly},a=8000,e=.1;
 const o=m.createOrbitLessonModel(C,{},K);near(o.radiusAt(a,e,0),a*(1-e));near(o.circularSpeed(a),Math.sqrt(C.mu/a));
 const q=m.createEnergyLessonModel(C,{},K),el=q.orbitFromAltitudes(400,1000),s=q.pointAt(el,1.2);near(s.ke+s.pe,-C.mu/(2*el.a));near(s.V,Math.hypot(s.vx,s.vy));
 near(m.createToolTemplateLessonModel(C,{}).circularPeriod(a),2*Math.PI*Math.sqrt(a**3/C.mu));
});
test('Perifocal circular geometry and uniform angular advance preserve orthogonal state',async()=>{
 const m=await load(),r=7000,i=.6,O=1.2,u=.9;
 const {r:p,direction:v}=m.circularOrbitGeometry(r,i,O,u);near(Math.hypot(...p),r);near(Math.hypot(...v),1);near(p.reduce((s,x,k)=>s+x*v[k],0),0,1e-8);near(p[2],r*Math.sin(i)*Math.sin(u));near(v[2],Math.sin(i)*Math.cos(u));
 const geo=m.createManeuverGeometryLessonModel({},{});near(geo.planeChangeDv(7.5,60),7.5);const lower=geo.transferEllipse(10000,7000);near(lower.radiusAt(0),10000);near(lower.radiusAt(180),7000);
 near(m.advanceUniformAngle(.7,.2,5),1.7);near(m.ellipticMeanFromEccentric(1.3,.4),1.3-.4*Math.sin(1.3));
});
test('Shared rendezvous timing closes phase for ordinary signed rate differences and reports equal rates',async()=>{
 const m=await load();for(const [nc,nt] of [[.001,.0009],[.0009,.001]])for(const lessonTimeWrap of [false,true]){
  const q=m.rendezvousPhaseTiming(nc,nt,2500,1.4,{lessonTimeWrap});assert.equal(q.status,'planned');assert.ok(q.wait>=0&&q.wait<q.synodicPeriod);near(Math.sin(1.4+(nc-nt)*q.wait-q.desired),0);near(Math.cos(1.4+(nc-nt)*q.wait-q.desired),1);
 }assert.equal(m.rendezvousPhaseTiming(.001,.001,2500,1.4).wait,null);
});
test('Dedicated tool math files import the canonical API and expose tool-local models',async()=>{
 const root=path.join(__dirname,'../tools');const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(d=>d.isDirectory()?walk(path.join(p,d.name)):[path.join(p,d.name)]);const files=walk(root).filter(p=>p.endsWith('-math.js'));assert.equal(files.length,12);
 for(const p of files){const s=fs.readFileSync(p,'utf8');assert.match(s,/import \* as API from .*math\/index\.mjs/);assert.doesNotMatch(s,/\.define\(|(?:window|globalThis|global)\.Orbit(?:Math|Constants)/);const m=require(p);assert.ok(Object.keys(m).some(k=>/^get.*Model$/.test(k)),p);}
});
