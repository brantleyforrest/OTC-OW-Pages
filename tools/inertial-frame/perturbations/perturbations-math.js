// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';
import {anomalies} from '../../../app/orbit-units.mjs';
import {getForceInputs} from '../../../app/force-inputs.mjs';

export function createPerturbationModel(C, OC, K, FO){
    const PI = Math.PI;
    const D2R = PI / 180;
    const R2D = 180 / PI;
    const L = OC.LESSON;

    /* 1. Constants */
    const MU = C.mu, RE = C.re, J2 = C.J2, J22 = C.J22, LON22 = C.LON22;
    const R_GEO = L.rGeo, MU_MOON = L.muMoon, D_MOON = L.dMoon, MU_SUN = L.muSun, D_SUN = L.dSun;
    const P_SUN = L.pSun, CD = L.cd, CR = L.cr;
    const DAY_S = OC.TIME.DAY_S;
    const YEAR_DAYS = OC.TIME.JULIAN_YEAR_DAYS;
    const GEO_TILT_PERIOD = L.geoTiltPeriodYears;
    const SUN_RATE = 2 * PI / (YEAR_DAYS * DAY_S); // rad/s
    const SSO_RATE = L.ssoRateDegPerDay;
    const CRITICAL_INC = L.criticalInc;

    /* 2. General orbit helpers */
    const wrap180 = (deg) => ((deg % 360) + 540) % 360 - 180;
    const wrap360 = (deg) => ((deg % 360) + 360) % 360;
    const meanMotion = (a) => API.circularMeanMotion(a,MU);       // rad/s
    const periodSeconds = (a) => 2 * PI / meanMotion(a);

    function elementsFromAltitudes(hp, ha) {
        const {a,e}=API.ellipseFromApsisAltitudes(hp,ha,RE);return {a,e};
    }
    function altitudesFromElements(a, e) {
        const {rp,ra}=API.ellipseGeometry(a,e);return {hp:rp-RE,ha:ra-RE};
    }
    const radiusAt = (a, e, nu) => API.ellipseRadius(a,e,nu);
    const speedAt = (a, r) => API.ellipticalSpeed(r,a,MU);
    const circularSpeed = (r) => API.circularSpeed(r,MU);
    const specificEnergy = (a) => API.ellipseEnergy(a,MU);
    const radiusForMeanMotion = (n) => API.geosynchronousRadius(MU,n);         // circular orbit, km
    const planeChangeDv = (v, deg) => API.combinedBurnMagnitude(v,v,Math.abs(API.wrapPi(deg*D2R)));   // same units as v

    const solveKepler = K.solve;
    const trueFromEccentric = K.trueFromEccentric;

    /* 3. Atmospheric drag */
    // The mean atmosphere and solar-activity scale the Cowell drag force uses (math/propagation/perturbations.js).
    const { DENSITY, density, SOLAR } = FO;
    const AREA = OC.ATMOSPHERE.AREA;   // A/m, m^2/kg

    // m/s^2
    function dragAccel(h, speedKmS, areaToMass, solarKey) {
        return 0.5 * density(h) * SOLAR[solarKey] * speedKmS * speedKmS * 1e6 * CD * areaToMass;
    }

    // Orbit-averaged rates, per second. B = CD * A/m * solar factor, m^2/kg.
    const N_QUAD = 360;
    function dragRates(a,e,B) {
        // B already includes drag coefficient and the lesson's solar density multiplier.
        const q=API.averagedDragRates(a,e,{mu:MU,re:RE,areaToMass:B,cd:1,solar:'mean',quadrature:N_QUAD});
        return {da:q.da,de:e<=1e-5?0:q.de};
    }

    const CAP_YEARS = OC.LIMITS.decayCapYears;
    const REENTRY = OC.LIMITS.reentryAltitude;
    function decayHistory({ hp, ha, areaToMass, solar }) {
        const B = CD * areaToMass * SOLAR[solar];
        const cap = CAP_YEARS * YEAR_DAYS * DAY_S;
        let { a, e } = elementsFromAltitudes(hp, ha);
        let t = 0;
        const samples = [{ t: 0, a, e }];
        let reentered = false;
        const rates = (aa, ee) => dragRates(aa, Math.max(0, ee), B);
        for (let step = 0; step < 20000; step++) {
            if (a * (1 - e) - RE <= REENTRY) { reentered = true; break; }
            if (t >= cap) break;
            const k1 = rates(a, e);
            const dt = Math.min(5 / Math.abs(k1.da), cap - t);
            [a,e]=API.rkStep('RK4',(_t,y)=>{const q=rates(y[0],y[1]);return [q.da,q.de];},t,[a,e],dt).y;
            if (e < 0) e = 0;
            t += dt;
            samples.push({ t: t / DAY_S, a, e });
        }
        if (!reentered && a * (1 - e) - RE <= REENTRY) reentered = true;
        return { samples, days: t / DAY_S, reentered, steps: samples.length - 1 };
    }

    function sampleHistory(history, tDays) {
        const s = history.samples;
        if (tDays <= 0) return { a: s[0].a, e: s[0].e };
        if (tDays >= s[s.length - 1].t) return { a: s[s.length - 1].a, e: s[s.length - 1].e };
        let lo = 0, hi = s.length - 1;
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (s[mid].t <= tDays) lo = mid; else hi = mid;
        }
        const f = (tDays - s[lo].t) / (s[hi].t - s[lo].t);
        return { a: s[lo].a + f * (s[hi].a - s[lo].a), e: s[lo].e + f * (s[hi].e - s[lo].e) };
    }

    const dragPhase = (e) => e > 0.05 ? 1 : 2;
    function dragHeat(a, e, nu) {
        const r = radiusAt(a, e, nu);
        const v = speedAt(a, r);
        return API.dragHeatProxy(r-RE,v) ?? -Infinity;
    }

    /* 4. J2 secular drift */
    function j2Rates(a, e, incDeg) {
        const {p,n,raanRate,argpRate}=API.secularJ2Rates(a,e,incDeg*D2R,C);
        const k=DAY_S*R2D;
        // Preserve the lesson's zero display at (nearly) polar inclination.
        return {p,n,nodeDegDay:Math.abs(Math.cos(incDeg*D2R))<1e-9?0:raanRate*k,perigeeDegDay:argpRate*k};
    }
    const nodeDirection = (incDeg) => incDeg < 90 ? 'west' : incDeg > 90 ? 'east' : 'none';
    function perigeeDirection(incDeg) {
        if (CRITICAL_INC.some((c) => Math.abs(incDeg - c) <= 0.05)) return 'none';
        return incDeg > CRITICAL_INC[0] && incDeg < CRITICAL_INC[1] ? 'backward' : 'forward';
    }
    function sunSyncInclination(a) {
        const q=API.sunSynchronousInclination(a,0,C,{sunRate:SSO_RATE*D2R/DAY_S});
        return q.inclination===null?NaN:q.inclination*R2D;
    }
    const apogeeLatitude = (incDeg, argpDeg) => API.apoapsisLatitude(incDeg*D2R,argpDeg*D2R)*R2D;

    /* 5. J2,2 longitude drift at GEO. Longitude is east-positive. */
    const geoModel=API.geoLongitudeModel({mu:MU,re:RE,J22,phase:LON22*D2R,rGeo:R_GEO});
    // @eq APP-011 — Equation (219)
    const STABLE_LON = Object.freeze(geoModel.stable.map(lon => wrap180(lon * R2D)));
    const UNSTABLE_LON = Object.freeze(geoModel.unstable.map(lon => wrap180(lon * R2D)));
    const K22=geoModel.K; // rad/s^2
    const tangentialAccel=lonDeg=>geoModel.tangentialAcceleration(lonDeg*D2R)*1000; // m/s^2
    const longitudeAccel=lonDeg=>geoModel.longitudeAcceleration(lonDeg*D2R);
    const driftPotential=lonDeg=>2*geoModel.energy(lonDeg*D2R,0)/K22;

    // Preserve the classic mutable {lon,rate} state shape and day-based controls.
    function stepLongitude(s,dtDays) {
        const q=API.advanceGeoLongitude({longitude:s.lon,rate:s.rate},geoModel,dtDays*DAY_S,{maxStep:DAY_S});
        s.lon=q.longitude;s.rate=q.rate;return s;
    }

    function nearestStable(lonDeg) {
        let best = STABLE_LON[0];
        for (const s of STABLE_LON) {
            if (Math.abs(wrap180(lonDeg - s)) < Math.abs(wrap180(lonDeg - best))) best = s;
        }
        return { lon: best, amplitudeDeg: Math.min(90, Math.abs(wrap180(lonDeg - best))) };
    }
    function ellipticK(m) {
        return API.completeEllipticK(m);
    }
    const LIBRATION_T0_DAYS = API.geoLibrationPeriod(K22,0)/DAY_S;
    function librationPeriodDays(amplitudeDeg) {
        if (amplitudeDeg > 89.9) return Infinity;
        return API.geoLibrationPeriod(K22,Math.abs(amplitudeDeg)*D2R)/DAY_S;
    }
    // Positive means above GEO. The satellite is above GEO while it drifts west.
    const semiMajorOffsetKm = rateRadS=>geoModel.semimajorOffset(rateRadS);
    const eastWestDvPerYear = lonDeg=>API.geoStationkeepingLesson(lonDeg*D2R,LON22*D2R,{eastWestMaximum:L.eastWestDvPerYear}).eastWest; // m/s/yr, the lesson's printed maximum

    /* 6. Third-body gravity */
    // m/s^2. Both positions from Earth's center, km.
    function thirdBodyAccel(mu3, body, sat) {
        return API.thirdBodyAcceleration(Array.from(sat),Array.from(body),mu3).map(a=>a*1000);
    }
    const OBLIQUITY = L.obliquityDeg * D2R;
    const BODY_DIRECTION = [0, Math.cos(OBLIQUITY), Math.sin(OBLIQUITY)];
    function geoTilt(tYears){const q=API.geoTiltLesson(tYears,{maxInclination:L.geoTiltMaxDeg,period:GEO_TILT_PERIOD});return {incDeg:q.signedInclination,nodeDeg:90-180*tYears/GEO_TILT_PERIOD};}
    const geoTiltRate = (tYears) => API.geoTiltLesson(tYears,{maxInclination:L.geoTiltMaxDeg,period:GEO_TILT_PERIOD}).rate; // deg/yr
    function figureEight(incDeg,count){
        return Array.from({length:count+1},(_,k)=>{const q=API.inclinedGeoPoint(Math.abs(incDeg)*D2R,2*PI*k/count);return {lat:Math.sign(incDeg)*q.latitude*R2D,lonOffset:q.longitudeOffset===null?NaN:wrap180(q.longitudeOffset*R2D)};});
    }
    const NORTH_SOUTH_DV = L.northSouthDv; // m/s/yr, lesson's SMAD table

    /* 7. Solar radiation pressure */
    const AREA_SRP = L.areaSrp; // A/m, m^2/kg
    const srpAccel = (areaToMass) => P_SUN * CR * areaToMass; // m/s^2
    const V_GEO = meanMotion(R_GEO) * R_GEO; // km/s
    const srpRadius = (areaToMass) => 3 * (srpAccel(areaToMass) / 1000) / (2 * V_GEO * SUN_RATE);
    function srpEccVector(tDays, areaToMass) {
        const {ex,ey,e,argp}=API.solarPressureEccentricity(tDays*DAY_S,{acceleration:srpAccel(areaToMass)/1000,speed:V_GEO,sunRate:SUN_RATE});
        return {ex,ey,e,perigeeDeg:argp===null?0:argp*R2D};
    }
    const srpPerigeeDipKm = (e) => R_GEO * e;

    /* 8. Perturbation size versus altitude (lesson figure) */
    function accelerationsAt(h) {
        const q=API.perturbationMagnitudeEstimates(h,C,{areaToMass:AREA.nominal,cd:CD,cr:CR,pressure:P_SUN,muSun:MU_SUN,muMoon:MU_MOON,dSun:D_SUN,dMoon:D_MOON});
        return Object.fromEntries(Object.entries(q).map(([k,v])=>[k,v===null?null:v*1000]));
    }
    function leadingPerturbation(h) {
        const acc = accelerationsAt(h);
        let best = 'j2';
        for (const k of ['j22', 'thirdBody', 'srp', 'drag']) {
            if (acc[k] !== null && acc[k] > acc[best]) best = k;
        }
        return best;
    }
    function leadingNonGravitational(h) {
        const acc = accelerationsAt(h);
        return acc.drag !== null && acc.drag > acc.srp ? 'drag' : 'srp';
    }

    return {
        MU, RE, J2, J22, LON22, R_GEO, MU_MOON, D_MOON, MU_SUN, D_SUN, P_SUN, CD, CR, DAY_S, YEAR_DAYS,
        GEO_TILT_PERIOD, SUN_RATE, SSO_RATE, CRITICAL_INC, STABLE_LON, UNSTABLE_LON, CAP_YEARS,
        wrap180, wrap360, meanMotion, periodSeconds, elementsFromAltitudes, altitudesFromElements,
        radiusAt, speedAt, circularSpeed, specificEnergy, radiusForMeanMotion, planeChangeDv,
        solveKepler, trueFromEccentric,
        DENSITY, density, SOLAR, AREA, dragAccel, dragRates, decayHistory, sampleHistory,
        dragPhase, dragHeat,
        j2Rates, nodeDirection, perigeeDirection, sunSyncInclination, apogeeLatitude,
        K22, tangentialAccel, longitudeAccel, driftPotential, stepLongitude, nearestStable, ellipticK,
        LIBRATION_T0_DAYS, librationPeriodDays, semiMajorOffsetKm, eastWestDvPerYear,
        thirdBodyAccel, BODY_DIRECTION, geoTilt, geoTiltRate, figureEight, NORTH_SOUTH_DV,
        AREA_SRP, srpAccel, V_GEO, srpRadius, srpEccVector, srpPerigeeDipKm,
        accelerationsAt, leadingPerturbation, leadingNonGravitational
    };
}
export const getPerturbationModel=perProfile(C=>createPerturbationModel(C,modelInputs,anomalies,getForceInputs(C)));


// Mathematical relationships used by this tool (MATHEMATICS.md, stable equation IDs):
// FOR-007: Equation (77); see the traceability matrix for exact source ranges.
// SEC-001: Equation (179); see the traceability matrix for exact source ranges.
// SEC-002: Equation (180); see the traceability matrix for exact source ranges.
// SEC-004: Equation (182); see the traceability matrix for exact source ranges.
// SEC-005: Equation (183); see the traceability matrix for exact source ranges.
// SEC-006: Equation (184); see the traceability matrix for exact source ranges.
// SEC-007: Equation (185); see the traceability matrix for exact source ranges.
// SEC-008: Equation (186); see the traceability matrix for exact source ranges.
// SEC-009: Equation (187); see the traceability matrix for exact source ranges.
// SEC-010: Equation (188); see the traceability matrix for exact source ranges.
// SEC-011: Equation (189); see the traceability matrix for exact source ranges.
// SEC-012: Equation (190); see the traceability matrix for exact source ranges.
// SEC-013: Equation (191); see the traceability matrix for exact source ranges.
// SEC-014: Equation (192); see the traceability matrix for exact source ranges.
// SEC-016: Equation (194); see the traceability matrix for exact source ranges.
// SEC-017: Equation (195); see the traceability matrix for exact source ranges.
// SEC-018: Equation (196); see the traceability matrix for exact source ranges.
// SEC-019: Equation (197); see the traceability matrix for exact source ranges.
