// Independent scientific acceptance tests; all former legacy failures are required.
// No TODO exemption or environment-variable bypass.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const OM=require('./load-math.js');
const F=require('./reference-data.json');
const d=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const near=(a,b,t,msg)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=t,`${msg}: got ${a}, expected ${b}, tol ${t}`);
const bind=p=>OM.bind(OM.OC.SETS[p]);
const epoch=F.provenance.epoch;
const known=(id,fn)=>test(id,fn);
for(const f of F.twoBody){
    const m=bind(f.profile), t=F.tolerances;
    test(`KEP-001/KEP-002 ${f.id}`,()=>{
        const s=m.keplerPropagator.kepler(f.r,f.v,f.dt);
        near(d(s.r,f.expected.r),0,t.keplerPositionKm,'position km');
        near(d(s.v,f.expected.v),0,t.keplerVelocityKmS,'velocity km/s');
    });
    test(`INT-002 ${f.id}`,()=>{
        const s=m.cowell.propagate(f.r,f.v,f.dt,{constants:m.constants,solver:'PD78',epoch});
        near(d(s.r,f.expected.r),0,t.pd78PositionKm,'position km');
        near(d(s.v,f.expected.v),0,t.pd78VelocityKmS,'velocity km/s');
    });
    if(f.kind==='high-e')known(`TEST-RK4-HIGH-E ${f.profile}`,()=>{
        const s=m.cowell.propagate(f.r,f.v,f.dt,{constants:m.constants,solver:'RK4',epoch});
        const dr=d(s.r,f.expected.r),dv=d(s.v,f.expected.v);
        console.log(JSON.stringify({id:'CE-01',profile:f.profile,steps:s.steps,drKm:dr,dvKmS:dv}));
        near(dr,0,t.rk4HighEPositionKm,'position km');near(dv,0,t.rk4HighEVelocityKmS,'velocity km/s');
    });
}
for(const f of F.ric){
    const m=bind(f.profile),t=F.tolerances;
    // Independent gradient of J2 potential (same model used to generate the fixture).
    const p=f.target.r,R=Math.hypot(...p),z=p[2],c=F.profiles[f.profile],k=c.mu*c.J2*c.re**2/2;
    const target={...f.target,a:p.map((x,i)=>-c.mu*x/R**3-k*(6*z*(i===2?1:0)/R**5-15*z*z*x/R**7+3*x/R**5))};
    known(`TEST-RIC-PERTURBED-RATE forward ${f.profile}`,()=>{
        const s=m.exact.relativeFromRv(target,f.chase);
        console.log(JSON.stringify({id:'CE-02-forward',profile:f.profile,rho:s.rho,rhoDot:s.rhoDot}));
        near(d(s.rho,f.rho),0,t.ricPositionKm,'position km');near(d(s.rhoDot,f.rhoDot),0,t.ricRateKmS,'rate km/s');
    });
    known(`TEST-RIC-PERTURBED-RATE inverse ${f.profile}`,()=>{
        const s=m.exact.chaseRvFromRic([...f.rho,...f.rhoDot],m.exact.basisFromRv(target));
        const dr=d(s.r,f.chase.r),dv=d(s.v,f.chase.v);
        console.log(JSON.stringify({id:'CE-02-inverse',profile:f.profile,drKm:dr,dvKmS:dv}));
        near(dr,0,t.ricPositionKm,'position km');near(dv,0,t.ricRateKmS,'velocity km/s');
    });
}
for(const f of F.conics){
    const m=bind(f.profile);
    const fn=()=>{
        if(f.kind==='radial'){
            // Permit an explicit radial diagnostic or a defined radial classification,
            // never an ordinary set of elements with unexplained NaNs.
            let s;try{s=m.elements.elementsFromRv(f.r,f.v);}catch(e){assert.match(e.message,/radial|angular momentum|degenerate/i);return;}
            console.log(JSON.stringify({id:'CE-03',profile:f.profile,expected:f.kind,actual:s.kind,angles:[s.i,s.raan,s.argp,s.nu].map(x=>String(x))}));
            assert.match(s.kind,/radial|degenerate/i);return;
        }
        const s=m.elements.elementsFromRv(f.r,f.v);
        console.log(JSON.stringify({id:'CE-03',profile:f.profile,expected:f.kind,actual:s.kind,a:s.a,e:s.e}));
        assert.equal(s.kind.split(' ')[0],f.kind);
        if(f.kind==='parabolic')assert.ok(s.a==null||!Number.isFinite(s.a),'no finite parabolic a');
    };
    if(['radial','hyperbolic','parabolic'].includes(f.kind))known(`TEST-COE-CONIC ${f.profile} ${f.kind}`,fn);else test(`ORB-CLASS ${f.profile} ${f.kind}`,fn);
}

// Controlled failure injection isolates cache bookkeeping from the physical cause.
// No production source is edited; each test uses a newly built math registry.
for(const profile of ['otc','wgs84'])for(const check of ['actual-time','opposite-direction'])known(`TEST-SVC-STOP ${profile} ${check}`,()=>{
    const S=OM.OC.Settings,previous=S.get(),m=OM.build(OM.OC.SETS[profile]),orig=m.cowell.makeStepper;
    try{
        S.set({propagator:'cowell',solver:'PD78',startMs:Date.parse(epoch),forces:Object.fromEntries(OM.OC.FORCE_IDS.map(k=>[k,false]))});
        m.cowell.makeStepper=opts=>{const step=orig(opts);return (r,v,dt,epoch)=>{if(dt>0)throw new Error('Controlled forward integrator failure');return step(r,v,dt,epoch);};};
        const sat=m.propagate.satellite([7000,0,0],[0,8,0],37),failed=m.propagate.stateAt(sat,1000);
        assert.ok(failed.stopped,'must reproduce forward stop');
        assert.deepEqual(failed.r,sat.r);assert.deepEqual(failed.v,sat.v);
        if(check==='actual-time'){
            console.log(JSON.stringify({id:'TEST-SVC-STOP',profile,actualTime:sat.t,returnedTime:failed.t,stopped:failed.stopped}));
            assert.equal(failed.t,sat.t,'returned state must have its actual time');
        }else{
            const opposite=m.propagate.stateAt(sat,-1000);
            console.log(JSON.stringify({id:'TEST-SVC-STOP',profile,oppositeStopped:!!opposite.stopped}));
            assert.ok(!opposite.stopped,'independent backward query should not inherit forward failure');
        }
    }finally{S.set(previous);}
});
// Arrival must preserve the achieved position, even when an ideal plan misses under perturbations.
for(const profile of ['otc','wgs84'])known(`TEST-RENDEZVOUS-SNAP ${profile}`,()=>{
 const S=require("../app/settings.mjs").Settings;
 try{
  S.reset();S.set({constants:profile,propagator:'cowell',forces:{j2:true}});
  const R=OM.rendezvous,plan=R.solveCoplanar({Rchase:6678,Rtarget:42164,phi0:30});
  const miss=R.missAtArrival(plan),actual=R.stateAt(plan,plan.arrival),returned=d(actual.chase.r,actual.target.r);
  console.log(JSON.stringify({id:'TEST-RENDEZVOUS-SNAP',profile,missKm:miss,returnedKm:returned}));
  assert.ok(miss>1);near(returned,miss,1e-6,'arrival separation must equal computed miss');
 }finally{S.reset();}
});
