// Diagnostic reproducer, not a passing acceptance test. The assertions confirm the existence
// of the known discrepancies on the audited snapshot, not their desirability.
import assert from 'node:assert/strict';
import {getProfile} from '../math/index.mjs';
import {curvilinearFromRect,rectFromCurvilinear} from '../math/relative-motion/exact.mjs';
import {getCwDisplay} from '../app/cw-display.mjs';
for(const profile of ['otc','wgs84']){
  const C=getProfile(profile);
  for(const state of [[0,100,50,0,0,0],[0,-10,0,0,0,0]]){
    const dv=[0,.01,0],rt=7000,rtDot=0;
    const rect=rectFromCurvilinear(state,rt,rtDot);
    const correct=curvilinearFromRect(getCwDisplay(C).applyBurn(rect,dv),rt,rtDot);
    const recorded=getCwDisplay(C).applyBurn(state,dv);
    const error=recorded.slice(3).map((x,i)=>(x-correct[3+i])*1000);
    assert(Math.hypot(...error)>1e-3);
    console.log(JSON.stringify({finding:'SEM-02',profile,curvilinearBefore:state,rectilinearBefore:rect,physicalImpulse_km_s:dv,correctCurvilinearAfter:correct,recordedCurvilinearAfter:recorded,error_m_s:error}));
  }
}
