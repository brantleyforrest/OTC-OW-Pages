// Educational Sun–Earth–Moon geometry. Reuse the force-model ephemerides, not a second series.
import {finite,norm,unit,dot,cross,subtract,scale,matVec,wrapPositive,TWO_PI,radians} from '../foundations/vectors.mjs';
import {constants,validateMu} from '../foundations/constants/profiles.mjs';
import {epochMilliseconds} from '../time/time.mjs';
import {rotationX,earthFrame} from '../frames/frames.mjs';
import {approximateSun,approximateMoon} from '../propagation/forces.mjs';
const {TIME:T,THIRD_BODY:B,LESSON:L}=constants;
function positive(x){if(!(finite(x)>0))throw new RangeError('Positive parameter required');return x;}
/** Ideal mean solar/sidereal periods and rotation rates (s, rad/s). */
export function solarSiderealPeriods(solarDay=T.DAY_S,year=T.TROPICAL_YEAR_DAYS*T.DAY_S){
    positive(solarDay);positive(year);
    // @eq CEL-001 — Equation (174)
    const orbitalRate=TWO_PI/year,spinRate=TWO_PI/solarDay+orbitalRate,siderealDay=TWO_PI/spinRate;
    return {solarDay,year,siderealDay,orbitalRate,spinRate,extraRotation:orbitalRate*solarDay};
}
/** Relative alignment period of two uniform angular motions; null if equal rates. */
export function synodicPeriod(periodA,periodB){
    positive(periodA);positive(periodB);
    // @eq CEL-002 — Equation (175)
    if(periodA===periodB)return null;const lo=Math.min(periodA,periodB),hi=Math.max(periodA,periodB);return finite(lo/((hi-lo)/hi));
}
/** Angle between two nonzero vectors; stable near zero and pi. */
export function separationAngle(a,b){const u=unit(a),v=unit(b);return Math.atan2(norm(cross(u,v)),dot(u,v));}
/** Geometric lunar phase, ignoring light time, shadows and observer parallax. */
export function lunarPhaseGeometry(sun,moon,obliquity=radians(L.obliquityDeg)){
    const elongation=separationAngle(sun,moon),moonToSun=subtract(sun,moon),moonToEarth=scale(moon,-1);
    // @eq CEL-003 — Equation (176)
    const phaseAngle=separationAngle(moonToSun,moonToEarth),illuminatedFraction=Math.cos(phaseAngle/2)**2;
    const Q=rotationX(-finite(obliquity)),s=matVec(Q,sun),m=matVec(Q,moon);
    const longitudeOffset=Math.hypot(s[0],s[1])<=32*Number.EPSILON*norm(s)||Math.hypot(m[0],m[1])<=32*Number.EPSILON*norm(m)?null:wrapPositive(Math.atan2(m[1],m[0])-Math.atan2(s[1],s[0]),TWO_PI);
    return {elongation,phaseAngle,illuminatedFraction,longitudeOffset};
}
/** Position provider contract: same Earth-centered, right-handed equatorial axes, km, epochMs.
 * Default uses the approximate series in Equations (80) and (81). Custom providers
 * must explicitly identify model and common axes; no implicit frame conversions. */
export function sunEarthMoonGeometry(epoch,{muEarth,muMoon=B.muMoon,provider,model,axes,obliquity=radians(L.obliquityDeg),dut1=0}={}){
    validateMu(muEarth);validateMu(muMoon);const epochMs=epochMilliseconds(epoch);
    if(provider!==undefined&&(typeof provider!=='function'||typeof model!=='string'||!model.trim()||typeof axes!=='string'||!axes.trim()))throw new TypeError('Custom provider requires model and axes identifiers');
    if(provider!==undefined&&axes!=='educational-equatorial')throw new RangeError('Convert provider positions to educational equatorial axes before use');
    const {sun,moon}=provider?provider(epochMs):{sun:approximateSun(epochMs),moon:approximateMoon(epochMs)};
    const moonCopy=moon.slice(),sunCopy=sun.slice();positive(norm(sun));positive(norm(moon));
    // @eq CEL-004 — Equation (177)
    const earthFromSun=scale(sun,-1),moonFromSun=subtract(moon,sun),barycenter=scale(moon,muMoon/(muEarth+muMoon));
    const {Q}=earthFrame(epochMs,dut1);
    // @eq CEL-005 — Equation (178)
    const sunFixed=matVec(Q,sun),moonFixed=matVec(Q,moon);
    return {epochMs,model:provider?model:'legacy-low-order-solar-lunar-series',axes:'educational-equatorial',
        geocentric:{earth:[0,0,0],sun:sunCopy,moon:moonCopy},sunCentered:{sun:[0,0,0],earth:earthFromSun,moon:moonFromSun},
        earthMoonBarycentric:{earth:scale(barycenter,-1),moon:subtract(moon,barycenter),sun:subtract(sun,barycenter)},
        earthFixed:{earth:[0,0,0],sun:sunFixed,moon:moonFixed},distances:{earthSun:norm(sun),earthMoon:norm(moon),sunMoon:norm(moonFromSun)},
        phase:lunarPhaseGeometry(sun,moon,obliquity)};
}
export function sampleSunEarthMoon(epochs,options){
    if(!Array.isArray(epochs)||epochs.length>20000)throw new RangeError('Expected at most 20000 epochs');
    return Array.from(epochs,epoch=>sunEarthMoonGeometry(epoch,options));
}

/** Ideal mean Sun at uniform longitude, zero at March equinox; unit ECI direction. */
export function uniformSunDirection(t,year,obliquity){
    positive(year);finite(t);finite(obliquity);const l=TWO_PI*t/year;
    // @eq CEL-006 — Equation (205)
    return matVec(rotationX(obliquity),[Math.cos(l),Math.sin(l),0]);
}
