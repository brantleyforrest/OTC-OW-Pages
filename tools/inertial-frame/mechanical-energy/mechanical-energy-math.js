// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';
import {anomalies} from '../../../app/orbit-units.mjs';

export function createEnergyModel(C, OC, K){
    const MU = C.mu;           // km^3/s^2
    const RE = C.re;           // km
    const D2R = Math.PI / 180;
    const TWO_PI = 2 * Math.PI;

    const wrap = (angle) => ((angle % TWO_PI) + TWO_PI) % TWO_PI;

    // The orbit set by perigee and apogee altitudes (km).
    function orbitFromAltitudes(hp,ha){
        const {rp:Rp,ra:Ra,a,e}=API.ellipseFromApsisAltitudes(hp,ha,RE);
        const {p}=API.ellipseGeometry(a,e),eps=API.ellipseEnergy(a,MU),period=API.ellipsePeriod(a,MU);
        const speedAt=R=>API.ellipticalSpeed(R,a,MU);
        return {Rp,Ra,a,e,p,eps,period,Vp:speedAt(Rp),Va:speedAt(Ra),speedAt};
    }

    // Kepler's equation, M = E - e sin E, solved for E (shared solver).
    const eccentricAnomaly = K.solve;

    function trueFromMean(M,e){return wrap(API.ellipticTrueFromEccentric(eccentricAnomaly(M,e),e));}
    function meanFromTrue(nu,e){return wrap(API.ellipticMeanFromTrue(nu,e));}

    // Point on the ellipse from eccentric anomaly E, perigee along +x. Even steps in E draw a smooth curve.
    function ellipsePoint(o,E){const [x,y]=API.ellipsePositionFromE(o.a,o.e,E);return {x,y};}

    // State at true anomaly nu, in the orbit plane with perigee along +x.
    // Velocity components: v = sqrt(mu/p) [-sin nu, e + cos nu].
    function pointAt(o,nu){
        const R=API.conicRadius(o.p,o.e,nu),V=o.speedAt(R),[x,y]=API.planarPosition(R,nu),[vx,vy]=API.conicVelocity(o.p,o.e,nu,MU);
        return {nu,R,V,x,y,vx,vy,...API.specificEnergies(R,V,MU)};
    }
    // Mean motion, rad/s; and the specific kinetic and potential energy at radius R, speed V.
    const meanMotion = (a) => API.circularMeanMotion(a,MU);
    const energies = (R, V) => API.specificEnergies(R,V,MU);
    return { MU, RE, D2R, TWO_PI, wrap, orbitFromAltitudes, eccentricAnomaly, trueFromMean, meanFromTrue, ellipsePoint, pointAt, meanMotion, energies };
}
export const getEnergyModel=perProfile(C=>createEnergyModel(C,modelInputs,anomalies));


// Mathematical relationships used by this tool (MATHEMATICS.md, stable equation IDs):
// RMO-009: Equation (120); see the traceability matrix for exact source ranges.
// RMO-010: Equation (121); see the traceability matrix for exact source ranges.
