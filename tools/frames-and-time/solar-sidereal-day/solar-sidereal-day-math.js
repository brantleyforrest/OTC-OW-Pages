// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';

export function createEarthRotationModel(C, OC){
    const D2R = Math.PI / 180;

    const periods=API.solarSiderealPeriods(OC.TIME.DAY_S,OC.TIME.TROPICAL_YEAR_DAYS*OC.TIME.DAY_S);
    const SOLAR_DAY=periods.solarDay,TROPICAL_YEAR=periods.year;
    const REAL_ORBIT_RATE=periods.orbitalRate/D2R,SIDEREAL_DAY=periods.siderealDay,SPIN_RATE=periods.spinRate/D2R;
    const EXTRA_ROTATION_PER_DAY=periods.extraRotation/D2R,SOLAR_DAY_ROTATION=360+EXTRA_ROTATION_PER_DAY;

    const timeForRotation = (deg) => deg / SPIN_RATE;                  // s
    const orbitTravelDuring = (seconds) => REAL_ORBIT_RATE * seconds;  // deg
    return { D2R, SOLAR_DAY, TROPICAL_YEAR, REAL_ORBIT_RATE, SIDEREAL_DAY, SPIN_RATE, SOLAR_DAY_ROTATION, EXTRA_ROTATION_PER_DAY, timeForRotation, orbitTravelDuring };
}
export const getEarthRotationModel=perProfile(C=>createEarthRotationModel(C,modelInputs));


// Mathematical relationships used by this tool (MATHEMATICS.md, stable equation IDs):
// CEL-001: Equation (174); see the traceability matrix for exact source ranges.
