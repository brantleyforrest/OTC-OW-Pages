const {test}=require('node:test');
const assert=require('node:assert/strict');
const d=require('./reference-data.json'),api=import('../math/index.mjs');
const epoch=Date.parse('2026-01-01T00:00:00Z');
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function near(a,b,tol,label){assert.ok(dist(a,b)<=tol,`${label}: ${dist(a,b)} > ${tol}`);}
for(const profile of ['otc','wgs84'])for(const label of ['elliptical','inclined-j2','hyperbolic','high-e'])for(const solver of ['RK4','PD78'])test(`Sampled ${solver} independent trajectory ${profile} ${label}`,async()=>{
    const m=await api,C=m.getProfile(profile),cases=d.propagation.cases.filter(c=>c.profile===profile&&c.label===label),c=cases[0];
    const opts={mu:C.mu,earth:C,method:'cowell',solver,forces:{j2:c.j2},epoch,stepsPerOrbit:2000};
    const svc=m.createPropagationService({r:c.r,v:c.v,t:37},opts),ts=cases.map(c=>c.dt+37);
    // Ask out of chronological order, both directions, then replay without more integrations.
    const order=[4,0,3,1,2],results=order.map(i=>svc.stateAt(ts[i]));
    for(let j=0;j<order.length;j++){
        const x=results[j],ref=cases[order[j]];assert.equal(x.status,'ok',JSON.stringify(x.stop));assert.equal(x.t,ts[order[j]]);assert.equal(x.requestedT,x.t);assert.equal(x.epochMs,epoch+1000*x.t);
        near(x.r,ref.expected.r,1e-5,'position km');near(x.v,ref.expected.v,1e-7,'velocity km/s');near(x.a,ref.expected.a,1e-10,'physical acceleration km/s²');
        let direct=svc.stateAt(x.t,{sampled:false});
        if(solver==='RK4'&&label==='inclined-j2'&&ref.dt===-1800){assert.equal(direct.status,'stopped');assert.match(direct.stop.message,/reduce maxStep/);assert.ok(direct.t>x.t);direct=m.propagateState({r:c.r,v:c.v,t:37},x.t,{...opts,maxStep:1});}
        assert.equal(direct.status,'ok');near(direct.r,ref.expected.r,1e-5,'direct position');near(direct.v,ref.expected.v,1e-7,'direct velocity');
        if(x.source==='interpolated')assert.ok(x.polynomialAcceleration!==null);
    }
    const before=svc.cacheInfo();assert.ok(before.forwardNodes>1&&before.backwardNodes>1);
    assert.deepEqual(order.map(i=>svc.stateAt(ts[i])),results);assert.equal(svc.cacheInfo().integrations,before.integrations);
    console.log({profile,label,solver,maxDrKm:Math.max(...results.map((x,j)=>dist(x.r,cases[order[j]].expected.r))),maxDvKmS:Math.max(...results.map((x,j)=>dist(x.v,cases[order[j]].expected.v))),nodes:[before.forwardNodes,before.backwardNodes]});
});
for(const c of d.propagation.events)test(`Conservative Kepler surface stop ${c.profile} ${c.label} ${c.direction}`,async()=>{
    const m=await api,C=m.getProfile(c.profile),s=m.createPropagationService({r:c.r,v:c.v,t:0},{mu:C.mu,epoch,minRadius:c.limit});
    const before=s.stateAt(c.time*.9);assert.equal(before.status,'ok');assert.ok(Math.hypot(...before.r)>c.limit);
    const after=s.stateAt(c.time+c.direction*3000);assert.equal(after.status,'stopped');assert.equal(after.stop.code,'surface-proximity');assert.ok(c.direction*(c.time-after.t)>=-1e-9,'must not report past crossing');assert.ok(Math.abs(c.time-after.t)<2e-6,'near reference event');assert.ok(Math.hypot(...after.r)>c.limit);assert.equal(after.epochMs,epoch+1000*after.t);assert.notEqual(after.t,after.requestedT);near(after.r,c.state.r,1e-5,'event proximity');
    assert.deepEqual(s.stateAt(c.time*.9),before);assert.equal(s.stateAt(0).status,'ok');
    console.log({profile:c.profile,label:c.label,direction:c.direction,eventTime:c.time,lastValid:after.t,clearanceKm:Math.hypot(...after.r)-c.limit});
});
for(const c of d.cowell.trajectories.filter(c=>c.forces.includes('j22')))test(`Epoch offset with rotating gravity ${c.profile} ${c.dt} ${c.forces}`,async()=>{
    const m=await api,C=m.getProfile(c.profile),t=1234.5,svc=m.createPropagationService({r:c.r,v:c.v,t},{mu:C.mu,earth:C,forces:Object.fromEntries(c.forces.map(id=>[id,true])),epoch:c.epoch-1000*t});
    assert.equal(svc.method,'cowell');const x=svc.stateAt(t+c.dt);assert.equal(x.status,'ok');assert.equal(x.epochMs,c.epoch+1000*c.dt);near(x.r,c.expected.r,1e-5,'position');near(x.v,c.expected.v,1e-7,'velocity');
});
test('Method selection, zero time, caller order, and explicit force policy',async()=>{
    const m=await api,mu=398600.4418,r=[7000,0,0],v=[0,8,0],initial={r,v,t:17};
    const s=m.createPropagationService(initial,{mu,epoch});assert.equal(s.method,'kepler');
    const x=s.stateAt(17);assert.deepEqual(x.r,r);assert.deepEqual(x.v,v);assert.equal(x.source,'initial');assert.equal(x.epochMs,epoch+17000);assert.equal(x.solver,null);
    const times=[190,17,-40,190];assert.deepEqual(s.trajectory(times).map(x=>x.t),times);assert.equal(s.cacheInfo().forwardNodes,1);
    for(const method of ['kepler','elliptical','universal']){const a=m.propagateState(initial,1817,{mu,epoch,method});assert.equal(a.status,'ok');assert.equal(a.formulation,method==='universal'?'universal':'elliptical');near(a.r,[-2128.835114312539,7847.742949026,0],1e-6,'analytic');}
    const open=m.propagateState({r,v:[0,12,0]},100,{mu,epoch,method:'elliptical'});assert.equal(open.status,'stopped');assert.equal(open.t,0);
    assert.throws(()=>m.createPropagationService(initial,{mu,epoch,method:'kepler',forces:{j2:true},earth:m.getProfile('wgs84')}));
});
test('Cache independence, copied configuration and copied outputs',async()=>{
    const m=await api,C=m.getProfile('wgs84'),initial={r:[7000,0,0],v:[0,7.2,2]},forces={j2:true},earth={...C},opts={mu:C.mu,earth,forces,epoch,method:'cowell'},s=m.createPropagationService(initial,opts);
    const x=s.stateAt(111.5),expected=JSON.parse(JSON.stringify(x));initial.r[0]=1;initial.v[1]=0;forces.j2=false;earth.mu=1;opts.epoch=0;x.r[0]=1;x.v[0]=1;x.a[0]=1;x.polynomialAcceleration[0]=1;
    assert.deepEqual(s.stateAt(111.5),expected);assert.equal(s.cacheInfo().integrations>0,true);s.clearCache();assert.deepEqual(s.cacheInfo(),{forwardNodes:1,backwardNodes:1,integrations:0,interpolations:0});assert.deepEqual(s.stateAt(111.5),expected);
    const fresh=m.createPropagationService({r:[7000,0,0],v:[0,7.2,2]},{mu:C.mu,epoch});assert.notDeepEqual(fresh.stateAt(111.5).r,expected.r);
});
test('No extrapolation; signed binary search and sample interval limits',async()=>{
    const m=await api,mu=398600.4418,r=[7000,0,0],v=[0,Math.sqrt(mu/7000),0],T=2*Math.PI*Math.sqrt(7000**3/mu);
    assert.ok(Math.abs(m.trajectorySampleStep(r,v,mu)-T/192)<1e-12);assert.equal(m.trajectorySampleStep(r,v,mu,192,3),3);
    assert.ok(m.trajectorySampleStep(r,[0,12,0],mu)<T/192);
    for(const dir of [1,-1]){const nodes=[0,1,3,8,11].map(t=>({t:dir*t}));assert.deepEqual(m.sampleBracket(nodes,dir*5,dir),[2,3]);assert.deepEqual(m.sampleBracket(nodes,dir*3,dir),[2,2]);assert.deepEqual(m.sampleBracket(nodes,dir*11,dir),[4,4]);assert.throws(()=>m.sampleBracket(nodes,dir*12,dir));}
});
test('Interpolation velocity is the derivative of the same position curve; force acceleration is separate',async()=>{
    const m=await api,mu=398600.4418,s=m.createPropagationService({r:[7000,0,0],v:[0,8,0]},{mu,epoch,method:'cowell'}),t=310.123,h=.01;
    const x=s.stateAt(t),l=s.stateAt(t-h),r=s.stateAt(t+h);assert.equal(x.source,'interpolated');near(x.v,r.r.map((z,i)=>(z-l.r[i])/(2*h)),1e-8,'derivative');near(x.polynomialAcceleration,r.v.map((z,i)=>(z-l.v[i])/(2*h)),1e-9,'second derivative');near(x.a,m.centralAcceleration(x.r,mu),0,'physical acceleration');
});
test('Cowell radius termination retains accepted state and actual time; opposite cache independent',async()=>{
    const m=await api,mu=398600.4418,initial={r:[7000,0,0],v:[-1,0,0],t:5},s=m.createPropagationService(initial,{mu,epoch,method:'cowell',minRadius:6500,maxSampleStep:40});
    const x=s.stateAt(1200);assert.equal(x.status,'stopped');assert.equal(x.stop.code,'minimum-radius');assert.ok(x.t>=5&&x.t<1200);assert.ok(Math.hypot(...x.r)>6500);assert.equal(x.epochMs,epoch+1000*x.t);assert.equal(x.requestedT,1200);assert.equal(s.stateAt(4).status,'ok');assert.equal(s.stateAt(6).status,'ok');
    const direct=s.stateAt(1200,{sampled:false});assert.equal(direct.status,'stopped');assert.ok(direct.t>5&&direct.t<1200);assert.ok(Math.hypot(...direct.r)>6500);
    console.log({cowellStopTime:x.t,cowellDirectStopTime:direct.t});
});
test('Speculative cache interval failing after the requested time retries only to the requested time',async()=>{
    const m=await api,mu=398600.4418,initial={r:[7000,0,0],v:[-1,0,0]},s=m.createPropagationService(initial,{mu,epoch,method:'cowell',minRadius:6999,maxSampleStep:30});
    const x=s.stateAt(.1);assert.equal(x.status,'ok');assert.equal(x.source,'direct-fallback');assert.equal(x.t,.1);assert.equal(s.cacheInfo().forwardNodes,1);assert.equal(s.stateAt(-.1).status,'ok');
});
test('Sample budget, failure metadata, and invalid inputs',async()=>{
    const m=await api,mu=398600.4418,initial={r:[7000,0,0],v:[0,8,0],t:13},opts={mu,epoch,method:'cowell'};
    const s=m.createPropagationService(initial,{...opts,maxNodes:2}),x=s.stateAt(1000);assert.equal(x.stop.code,'sample-budget');assert.equal(x.status,'stopped');assert.ok(x.t<1000);assert.equal(x.requestedT,1000);assert.equal(s.stateAt(-1).status,'ok');assert.equal(s.stateAt(14).status,'ok');
    for(const bad of [{mu:-1},{epoch:undefined},{method:'other'},{solver:'DP45'},{maxNodes:1},{minRadius:7000},{maxSampleStep:0},{samplesPerOrbit:1},{maxIterations:0},{surfaceTolerance:0},{rtol:0},{forces:{j2:true}},{onStep:()=>{}}])assert.throws(()=>m.createPropagationService(initial,{...opts,...bad}),JSON.stringify(bad));
    assert.throws(()=>s.stateAt(NaN));assert.throws(()=>s.stateAt(1,{sampled:1}));
});

test('Kepler full revolution cannot skip a protected periapsis; safe exterior orbits remain direct',async()=>{
 const m=await api,mu=398600.4418,initial={r:[7000,0,0],v:[0,6,0]},opts={mu,epoch,minRadius:6500};
 const a=m.orbitalInvariants(initial.r,initial.v,mu).a,period=2*Math.PI*Math.sqrt(a**3/mu);
 const raw=m.propagateKepler(initial.r,initial.v,period,mu);near(raw.r,initial.r,1e-7,'raw periodic endpoint');
 const guarded=m.propagateState(initial,period,opts);assert.equal(guarded.stop.code,'surface-proximity');assert.ok(guarded.t<period);
 const safe=m.propagateState({r:[7000,0,0],v:[0,8,0]},1800,opts);assert.equal(safe.status,'ok');assert.equal(safe.source,'direct');
});
for(const c of d.propagation.longArcs)for(const solver of ['RK4','PD78'])test(`Multi-orbit cache ${c.profile} ${c.label} ${solver}`,async()=>{
    const m=await api,C=m.getProfile(c.profile),s=m.createPropagationService({r:c.r,v:c.v},{mu:C.mu,epoch,method:'cowell',solver,stepsPerOrbit:2000});
    const results=s.trajectory(c.times);let dr=0,dv=0;
    for(let i=0;i<results.length;i++){const x=results[i];assert.equal(x.status,'ok',JSON.stringify(x.stop));dr=Math.max(dr,dist(x.r,c.expected[i].slice(0,3)));dv=Math.max(dv,dist(x.v,c.expected[i].slice(3)));}
    assert.ok(dr<=1e-5,`position ${dr} km`);assert.ok(dv<=1e-7,`velocity ${dv} km/s`);
    const before=s.cacheInfo().integrations;assert.deepEqual(s.stateAt(c.times[5]),results[5]);assert.equal(s.cacheInfo().integrations,before);
    console.log({longArc:c.label,profile:c.profile,solver,maxDrKm:dr,maxDvKmS:dv,nodes:s.cacheInfo().forwardNodes});
});
