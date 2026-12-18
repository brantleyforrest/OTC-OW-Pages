// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';
import {vectors} from '../../../app/orbit-units.mjs';
import {anomalies} from '../../../app/orbit-units.mjs';
import {getOrbitDisplay} from '../../../app/orbit-display.mjs';
import {getTrajectory} from '../../../app/trajectory.mjs';

export function createFramesModel(C, OC, V, K, EL, PR){
    const MU = C.mu;               // Earth gravitational parameter, km^3/s^2
    const RE = C.re;               // Earth equatorial radius, km
    const OMEGA_E = C.omegaE;      // Earth rotation rate, rad/s
    const D2R = Math.PI / 180;
    const SIDEREAL_DAY = 2 * Math.PI / OMEGA_E;
    const OBLIQUITY = OC.LESSON.obliquityDeg * D2R;
    const YEAR = OC.TIME.TROPICAL_YEAR_DAYS * OC.TIME.DAY_S;

    // Radius at which one orbit takes exactly one Earth rotation.
    const GEO_RADIUS = API.geosynchronousRadius(MU,OMEGA_E);

    const { dot, cross, unit } = V;

    function earthAngle(t) {
        return API.advanceUniformAngle(0,OMEGA_E,t);
    }

    const solveKepler = K.solve;

    function elements(a, e, i, raan, argp, M0) {
        const n=API.circularMeanMotion(a,MU),{P,Q}=API.perifocalBasis(raan,i,argp);
        return {a,e,n,M0,b:API.ellipseGeometry(a,e).b,P,Q,
            // The satellite itself, stored as r and v at t = 0 (app/trajectory.mjs).
            sat: satelliteAt(a, e, i, raan, argp, M0)
        };
    }

    function satelliteAt(a, e, i, raan, argp, M0) {
        const E = solveKepler(M0, e);
        const nu=API.ellipticTrueFromEccentric(E,e);
        const R2D = 180 / Math.PI;
        return PR.fromElements({ a, e, i: i * R2D, raan: raan * R2D, argp: argp * R2D, nu: nu * R2D });
    }

    // ECI position (km) at t seconds, propagated from the stored r and v.
    function positionEci(el, t) {
        return PR.stateAt(el.sat, t).r;
    }

    // Builds the scenario: a circular target orbit, a second spacecraft on a
    // slightly different orbit with the same period, and a ground site.
    // separation: the second spacecraft's radial swing above and below the target, km.
    // tiltOffset: the difference between the two orbits' inclinations, radians.
    function makeScenario(opts) {
        const a = opts.radius;
        const i = opts.inclination;
        const raan = opts.raan;
        const u0 = opts.startAngle;
        const argp2 = 40 * D2R;
        const target = elements(a, 0, i, raan, 0, u0);
        const second = elements(a, opts.separation / a, i + opts.tiltOffset, raan, argp2, u0 - argp2);
        const siteLon = opts.siteLongitude;
        return {
            a, i, raan, u0, target, second,
            period: 2 * Math.PI / target.n,
            siteEcef: API.planarPosition(RE,siteLon)
        };
    }

    function sitePositionEci(s,t){return API.matVec(API.rotationZ(earthAngle(t)),s.siteEcef);}

    // RIC unit vectors, in ECI, at time t, from the target's own r and v (so they follow it with
    // either propagator): R along r, C along r x v, I = C x R.
    function ricBasis(s,t){const st=PR.stateAt(s.target.sat,t),[R,I,C]=API.ricBasis(st.r,st.v);return {R,I,C};}

    // Coordinates of an ECI position in a frame, in the order the frame names them:
    // ECI [I, J, K], ECEF [X, Y, Z], RIC [R, I, C].
    function coordinates(frame, p, t, s) {
        if (frame === 'ECI') return [p[0], p[1], p[2]];
        if (frame === 'ECEF') {
            return API.matVec(API.rotationZ(-earthAngle(t)),Array.from(p));
        }
        const b = ricBasis(s, t);
        const o = positionEci(s.target, t);
        const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
        return [dot(d, b.R), dot(d, b.I), dot(d, b.C)];
    }

    // Screen layout of each frame. ECI and ECEF keep the third axis up. RIC keeps
    // R up, so that Earth is always below the target.
    function toDisplay(frame, c) {
        return frame === 'RIC' ? [c[1], c[2], c[0]] : c;
    }

    // Rotation from ECI into display axes, as three rows, plus the frame origin in ECI.
    function displayTransform(frame, t, s) {
        if (frame === 'ECI') {
            return { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], origin: [0, 0, 0] };
        }
        if (frame === 'ECEF') {
            return {rows:API.rotationZ(-earthAngle(t)),origin:[0,0,0]};
        }
        const b = ricBasis(s, t);
        return { rows: [b.I, b.C, b.R], origin: positionEci(s.target, t) };
    }

    // Equation (31), (35), (36): use the actual inertial state and frame angular velocity.
    // The site is stationary in the uniformly rotating Earth frame. A stopped spacecraft
    // cannot be combined with a target at another epoch; return no speed in that case.
    function speedInFrame(frame, object, t, s) {
        let state;
        if(object==='site'){
            const r=sitePositionEci(s,t);state={r,v:API.cross([0,0,OMEGA_E],r),t};
        }else{
            if(!['target','second'].includes(object))throw new RangeError('Unknown observatory object');
            state=PR.stateAt(s[object].sat,t);
        }
        if(state.stopped||state.t!==t)return null;
        if(frame==='ECI')return API.norm(state.v);
        if(frame==='ECEF')return API.norm(API.rotatingState(state.r,state.v,API.rotationZ(-earthAngle(t)),[0,0,OMEGA_E]).v);
        const target=PR.stateAt(s.target.sat,t);
        if(target.stopped||target.t!==t)return null;
        return API.norm(API.relativeRic({...target,a:PR.accelerationAt(target)},state).v);
    }

    // Unit vector toward the Sun in ECI. At t = 0 the simulation is at the March
    // equinox, when the Sun lies along +I.
    function sunDirection(t){return API.uniformSunDirection(t,YEAR,OBLIQUITY);}

    return {
        MU, RE, OMEGA_E, D2R, SIDEREAL_DAY, GEO_RADIUS,
        earthAngle, makeScenario, positionEci, sitePositionEci, ricBasis,
        coordinates, toDisplay, displayTransform, speedInFrame, sunDirection, dot, cross
    };
}
export const getFramesModel=perProfile(C=>createFramesModel(C,modelInputs,vectors,anomalies,getOrbitDisplay(C),getTrajectory(C)));


// Mathematical relationships used by this tool (MATHEMATICS.md, stable equation IDs):
// SEC-015: Equation (193); see the traceability matrix for exact source ranges.
