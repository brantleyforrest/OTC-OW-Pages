// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';
import {anomalies} from '../../../app/orbit-units.mjs';

export function createOrbitModel(C, OC, K){
    const MU = C.mu;           // km^3/s^2
    const R_E = C.re;          // km
    const D2R = Math.PI / 180;
    const TWO_PI = 2 * Math.PI;

    const wrap360 = (deg) => ((deg % 360) + 360) % 360;

    // Orbit equation: r = a(1 - e^2) / (1 + e cos nu)
    const radiusAt = (a, e, nu) => API.ellipseRadius(a,e,nu*D2R);
    const perigeeRadius = (a, e) => API.ellipseGeometry(a,e).rp;
    const apogeeRadius = (a, e) => API.ellipseGeometry(a,e).ra;
    const semiMinorAxis = (a, e) => API.ellipseGeometry(a,e).b;

    // Vis-viva and circular speed, km/s
    const orbitSpeed = (r, a) => API.ellipticalSpeed(r,a,MU);
    const circularSpeed = (r) => API.circularSpeed(r,MU);

    // Position in the orbit plane: x toward perigee, y toward nu = 90 deg.
    function positionAt(a, e, nu) {
        const r = radiusAt(a, e, nu);
        const [x,y]=API.planarPosition(r,nu*D2R);return {x,y};
    }

    // The same ellipse from eccentric anomaly E (rad). Even steps in E give a smooth curve.
    function positionAtEccentric(a,e,E){const [x,y]=API.ellipsePositionFromE(a,e,E);return {x,y};}

    function orbitValues(a, e, nu) {
        const r = radiusAt(a, e, nu);
        return {
            r,
            rp: perigeeRadius(a, e),
            ra: apogeeRadius(a, e),
            v: orbitSpeed(r, a),
            vc: circularSpeed(r)
        };
    }

    // Mean motion, rad/s.
    const meanMotion = (a) => API.circularMeanMotion(a,MU);
    return { MU, R_E, D2R, TWO_PI, wrap360, radiusAt, perigeeRadius, apogeeRadius, semiMinorAxis, circularSpeed, positionAt, positionAtEccentric, orbitValues, meanMotion };
}
export const getOrbitModel=perProfile(C=>createOrbitModel(C,modelInputs,anomalies));

