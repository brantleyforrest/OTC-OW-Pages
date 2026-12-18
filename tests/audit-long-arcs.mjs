import * as K from '../math/index.mjs';
import {readFileSync} from 'node:fs';
const D=JSON.parse(readFileSync(new URL('./audit-reference.json',import.meta.url))),epoch=Date.UTC(2026,0,1),dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
for(const c of D.elliptic)for(const solver of ['Kepler','Universal','PD78','RK4']){
 if(solver==='RK4'&&c.rev>100||solver==='PD78'&&c.rev===1000&&c.label!=='circular')continue;
 try{
  const q=solver==='Kepler'?K.propagateElliptical(c.r,c.v,c.t,c.mu):solver==='Universal'?K.propagateUniversal(c.r,c.v,c.t,c.mu):K.propagateCowell(c.r,c.v,c.t,{mu:c.mu,solver,epoch,stepsPerOrbit:2000,maxSteps:3000000});
  const a=K.orbitalInvariants(c.r,c.v,c.mu),b=K.orbitalInvariants(q.r,q.v,c.mu);
  console.log(JSON.stringify({profile:c.profile,label:c.label,rev:c.rev,solver,drKm:dist(q.r,c.expected.slice(0,3)),dvKmS:dist(q.v,c.expected.slice(3)),steps:q.steps??null,energyRelative:Math.abs((b.energy-a.energy)/a.energy)}));
 }catch(e){console.log(JSON.stringify({profile:c.profile,label:c.label,rev:c.rev,solver,error:e.message}));}
}
for(const c of D.j2)for(const solver of ['PD78','RK4']){try{const q=K.propagateCowell(c.r,c.v,c.t,{mu:c.mu,earth:K.getProfile(c.profile),forces:{j2:true},epoch,solver,stepsPerOrbit:2000,maxStep:2});console.log(JSON.stringify({profile:c.profile,label:'J2',rev:10,solver,drKm:dist(q.r,c.expected.slice(0,3)),dvKmS:dist(q.v,c.expected.slice(3)),steps:q.steps,referenceUncertaintyKm:c.referencePositionDifferenceKm}));}catch(e){console.log(JSON.stringify({profile:c.profile,label:'J2',rev:10,solver,error:e.message}));}}
