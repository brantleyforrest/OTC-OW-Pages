// Application-specific composition: explicit profile, display units, and/or trajectory policy.
// Scientific equations are imported from math/index.mjs; no global mathematical namespace.
import * as canonical from '../math/index.mjs';
import {modelInputs} from './model-inputs.mjs';
import {perProfile} from './profile-cache.mjs';
import {vectors} from './orbit-units.mjs';

export function createTwoBodyDisplay(C) {
        const K=canonical;
        const c2=psi=>K.stumpff(psi).C;
        const c3=psi=>K.stumpff(psi).S;
        const state=({r,v})=>({r,v});
        function universal(r0,v0,dt,mu=C.mu){return state(K.propagateUniversal(Array.from(r0),Array.from(v0),dt,mu));}
        function kepler(r0,v0,dt){return state(K.propagateKepler(Array.from(r0),Array.from(v0),dt,C.mu));}
        return {c2,c3,universal,kepler};
    }
export const getTwoBodyDisplay=perProfile(C=>createTwoBodyDisplay(C,modelInputs,vectors));
