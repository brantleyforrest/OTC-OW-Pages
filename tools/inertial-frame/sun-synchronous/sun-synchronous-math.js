// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';

export function createSunSyncModel(C, OC){
    const MU = C.mu;             // km^3/s^2
    const RE = C.re;             // km
    const J2 = C.J2;
    const YEAR_DAYS = OC.TIME.TROPICAL_YEAR_DAYS;
    const DAY_S = OC.TIME.DAY_S;
    const SUN_RATE = 2 * Math.PI / (YEAR_DAYS * DAY_S); // rad/s, mean Sun's motion in right ascension
    const D2R = Math.PI / 180;
    const R2D = 180 / Math.PI;

    const wrap180 = (deg) => ((deg % 360) + 540) % 360 - 180;
    const wrap360 = (deg) => ((deg % 360) + 360) % 360;
    const wrap12 = (hours) => ((hours % 24) + 36) % 24 - 12;

    // RAAN rate: dOmega/dt = -(3/2) J2 n (RE/a)^2 cos i, for e = 0.
    const meanMotion = (a) => API.circularMeanMotion(a,MU);
    const j2Factor = (a) => -API.secularJ2Rates(a,0,0,C).raanRate;
    const nodalRate = (a, inc) => API.secularJ2Rates(a,0,inc,C).raanRate;

    // Sun-synchronous: set dOmega/dt equal to the Sun's rate and solve for cos i.
    const sunSyncSolution = (a) => API.sunSynchronousInclination(a,0,C,{sunRate:SUN_RATE});
    const sunSyncCos = (a) => sunSyncSolution(a).cosInclination ?? NaN;
    const sunSyncInclination = (a) => sunSyncSolution(a).inclination ?? NaN;

    // Angles after a number of days, in degrees.
    const sunRightAscension = (days) => days * DAY_S * SUN_RATE * R2D;
    const raanAfter = (raan0Deg, a, inc, days) => raan0Deg + nodalRate(a, inc) * days * DAY_S * R2D;

    // Local time at the node: 12:00 when the node points at the Sun, 15 deg per hour.
    const nodeLocalTime = (raanDeg, sunDeg) => API.nodeMeanLocalTime(raanDeg*D2R,sunDeg*D2R).ascending;
    const raanForNodeTime = (hours, sunDeg) => sunDeg + (hours - 12) * 15;

    // Position on a circular orbit of the given radius at argument of latitude u (deg).
    function circularOrbitPosition(radius,raanDeg,inc,uDeg){const [x,y,z]=API.circularOrbitGeometry(radius,inc,raanDeg*D2R,uDeg*D2R).r;return {x,y,z};}
    return { MU, RE, J2, YEAR_DAYS, DAY_S, SUN_RATE, D2R, R2D, wrap180, wrap360, wrap12, meanMotion, j2Factor, nodalRate, sunSyncCos, sunSyncInclination, sunRightAscension, raanAfter, nodeLocalTime, raanForNodeTime, circularOrbitPosition };
}
export const getSunSyncModel=perProfile(C=>createSunSyncModel(C,modelInputs));


// Mathematical relationships used by this tool (MATHEMATICS.md, stable equation IDs):
// SEC-001: Equation (179); see the traceability matrix for exact source ranges.
// SEC-002: Equation (180); see the traceability matrix for exact source ranges.
// SEC-003: Equation (181); see the traceability matrix for exact source ranges.
