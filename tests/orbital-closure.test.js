// Unperturbed Keplerian closure: independently construct states and periods.
const {test}=require('node:test'),assert=require('node:assert/strict');
const OM=require('./load-math.js'),api=import('../math/index.mjs');
const profiles=require('./reference-data.json').profiles;
const scenarios=[['circular LEO',7000,0,0],['eccentric inclined',10000,.25,.7],['Molniya',26600,.74,1.1065],['GEO',42164.17,0,.2]];
const err=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));
for(const [profile,{mu}] of Object.entries(profiles))for(const [name,a,e,i] of scenarios)test(`One full two-body orbit ${profile} ${name}`,async()=>{
 const m=await api,b=OM.bind(OM.OC.SETS[profile]);
 const rp=a*(1-e),speed=Math.sqrt(mu*(1+e)/rp),r=[rp,0,0],v=[0,speed*Math.cos(i),speed*Math.sin(i)],T=2*Math.PI*Math.sqrt(a**3/mu);
 const epoch=Date.UTC(2026,0,1), results=[];
 for(const [solver,fn,rt,vt] of [
 ['elliptical',(t)=>m.propagateElliptical(r,v,t,mu),1e-6,1e-9],
 ['universal',(t)=>m.propagateUniversal(r,v,t,mu),1e-6,1e-9],
 ['classic Kepler',(t)=>b.keplerPropagator.kepler(r,v,t),1e-6,1e-9],
 ['RK4',(t)=>m.propagateCowell(r,v,t,{mu,epoch,solver:'RK4',stepsPerOrbit:2000}),1e-5,1e-8],
 ['PD78',(t)=>m.propagateCowell(r,v,t,{mu,epoch,solver:'PD78'}),1e-5,1e-8],
 ['classic RK4',(t)=>b.cowell.propagate(r,v,t,{constants:b.constants,epoch,solver:'RK4',stepsPerOrbit:2000}),1e-5,1e-8],
 ['classic PD78',(t)=>b.cowell.propagate(r,v,t,{constants:b.constants,epoch,solver:'PD78'}),1e-5,1e-8]]){
  for(const direction of [1,-1]){const s=fn(direction*T),dr=err(s.r,r),dv=err(s.v,v);results.push({solver,direction,drKm:dr,dvKmS:dv});assert.ok(dr<=rt&&dv<=vt,`${profile} ${name} ${solver}: ${dr} km, ${dv} km/s`);}
 }
 console.log(JSON.stringify({profile,name,periodSeconds:T,results}));
});
