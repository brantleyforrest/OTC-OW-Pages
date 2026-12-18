// Application-specific composition: explicit profile, display units, and/or trajectory policy.
// Scientific equations are imported from math/index.mjs; no global mathematical namespace.
import * as canonical from '../math/index.mjs';
import {modelInputs} from './model-inputs.mjs';
import {perProfile} from './profile-cache.mjs';
import {LOAD_TIME_MS} from './settings.mjs';

export function createTimeDisplay(C, OC) {
        const D2R = Math.PI / 180;
        const T = OC.TIME;
        function toMs(epoch) {
            if (epoch === undefined || epoch === null) return LOAD_TIME_MS;
            if (epoch instanceof Date) return epoch.getTime();
            if (typeof epoch === 'number') return epoch;
            const ms = Date.parse(epoch);
            if (Number.isNaN(ms)) throw new Error(`Cannot read the start time "${epoch}"`);
            return ms;
        }
        const K=canonical;
        const julianDate=ms=>K.julianDate(ms);
        const fromJD=jd=>(jd-T.JD_UNIX_EPOCH)*T.DAY_S*1000;
        function gmst(jd){return K.earthRotation(fromJD(jd)).theta;}
        function sunPosition(jd,AU=OC.THIRD_BODY.AU){return K.approximateSun(fromJD(jd),AU);}
        function moonPosition(jd){return K.approximateMoon(fromJD(jd));}
        return { LOAD_TIME_MS, toMs, julianDate, gmst, sunPosition, moonPosition };
    }
export const getTimeDisplay=perProfile(C=>createTimeDisplay(C,modelInputs));
