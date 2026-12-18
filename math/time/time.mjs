// Portable educational time model. All epochs explicit; no ambient clock.
import {finite, radians, wrapPositive, TWO_PI} from '../foundations/vectors.mjs';
import {constants} from '../foundations/constants/profiles.mjs';
const T=constants.TIME, GMST_LINEAR=Number((constants.GMST[1]-360).toFixed(11));
/** POSIX UTC milliseconds, or an explicitly offset ISO timestamp / Date. No leap seconds. */
export function epochMilliseconds(epoch) {
    if (typeof epoch === 'number') return finite(epoch,'epoch milliseconds');
    if (epoch instanceof Date) return finite(epoch.getTime(),'epoch milliseconds');
    if (typeof epoch !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(epoch)) throw new TypeError('Explicit ISO timestamp with UTC offset required');
    // Reject calendar normalization (e.g. February 30) and unsupported leap seconds.
    const [y,m,d,H,M,S]=epoch.match(/\d+/g).slice(0,6).map(Number);
    const cal=new Date(0); cal.setUTCFullYear(y,m-1,d); cal.setUTCHours(H,M,S,0);
    if(cal.getUTCFullYear()!==y||cal.getUTCMonth()!==m-1||cal.getUTCDate()!==d||cal.getUTCHours()!==H||cal.getUTCMinutes()!==M||cal.getUTCSeconds()!==S) throw new RangeError('Invalid calendar date/time');
    return finite(Date.parse(epoch),'epoch milliseconds');
}
/** Conventional UTC-like JD on POSIX time; optional UT1-UTC in seconds. */
export function julianDate(epoch, dut1=0) {
    // @eq TIM-001 — Equation (25)
    return finite(T.JD_UNIX_EPOCH+(epochMilliseconds(epoch)/1000+finite(dut1,'UT1-UTC'))/T.DAY_S);
}
/** GMST angle and analytic rate; reduced linear term avoids large-angle loss.
 * Model: legacy IAU-1982-style polynomial; not GCRF/ITRF precision. */
export function earthRotation(epoch, dut1=0) {
    // @eq TIM-002 — Equation (26)
    const ms=epochMilliseconds(epoch), dayMs=T.DAY_S*1000;
    const days=Math.floor(ms/dayMs), fraction=(ms-days*dayMs)/dayMs+finite(dut1,'UT1-UTC')/T.DAY_S;
    const d0=days+T.JD_UNIX_EPOCH-T.JD_J2000, d=d0+fraction;
    const c=d/T.DAYS_PER_CENTURY, k=constants.GMST;
    // @eq TIM-003 — Equation (27)
    // Preserve the published 11 decimal places after subtracting 360.
    const deg=k[0]+360*((fraction+d0%1)%1)+GMST_LINEAR*d+k[2]*c*c+k[3]*c*c*c;
    const theta=wrapPositive(radians(deg),TWO_PI);
    // @eq TIM-004 — Equation (28)
    const rate=radians(k[1]+(2*k[2]*c+3*k[3]*c*c)/T.DAYS_PER_CENTURY)/T.DAY_S;
    return {theta,rate:finite(rate),dut1};
}

/** Uniform angular motion, unwrapped radians, no epoch or GMST inference. */
export function advanceUniformAngle(theta0,omega,t){
    // @eq GND-002 — Equation (171) (before reduction modulo 2pi)
    return finite(finite(theta0)+finite(omega)*finite(t));
}
