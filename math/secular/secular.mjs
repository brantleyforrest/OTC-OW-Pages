// Averaged educational perturbation models; NOT osculating-state propagation.
import {finite,wrapPi,TWO_PI} from '../foundations/vectors.mjs';
import {constants,validateMu} from '../foundations/constants/profiles.mjs';
import {atmosphericDensity} from '../propagation/forces.mjs';
import {rkStep} from '../propagation/integrators.mjs';
const {TIME:T}=constants;
function positive(x){if(!(finite(x)>0))throw new RangeError('Positive parameter required');return x;}
function ellipse(a,e){positive(a);if(finite(e)<0||e>=1)throw new RangeError('Bound ellipse required');}
function inclination(i){if(finite(i)<0||i>Math.PI)throw new RangeError('Inclination outside [0,pi]');}
/** First-order, orbit-averaged J2 node and apsis rates, rad/s. */
export function secularJ2Rates(a,e,i,{mu,re,J2}){
    ellipse(a,e);inclination(i);validateMu(mu);positive(re);finite(J2);
    if(a*(1-e)<=re)throw new RangeError('Ellipse intersects reference surface');
    const p=a*(1-e)*(1+e),n=Math.sqrt(mu/a)/a,c=Math.cos(i),f=J2*n*(re/p)**2;
    // @eq SEC-001 — Equation (179)
    return {p,n,raanRate:finite(-1.5*f*c),argpRate:finite(.75*f*(5*c*c-1)),
        raanDefined:Math.abs(Math.sin(i))>32*Number.EPSILON,argpDefined:e>0&&Math.abs(Math.sin(i))>32*Number.EPSILON};
}
/** Mean-Sun rate matching, with explicit feasibility rather than clamping acos. */
export function sunSynchronousInclination(a,e,earth,{sunRate=TWO_PI/(T.TROPICAL_YEAR_DAYS*T.DAY_S)}={}){
    finite(sunRate);const k=secularJ2Rates(a,e,0,earth).raanRate;
    // @eq SEC-002 — Equation (180)
    const c=k===0?null:sunRate/k;
    if(c===null)return {status:sunRate===0?'nonunique':'infeasible',inclination:null,cosInclination:null,sunRate};
    if(Math.abs(c)>1)return {status:'infeasible',inclination:null,cosInclination:c,sunRate};
    const i=Math.acos(c);return {status:Math.abs(c)===1?'degenerate-plane':'ok',inclination:i,cosInclination:c,sunRate};
}
/** Mean local solar time (hours) at an ascending node; angles in rad. */
export function nodeMeanLocalTime(raan,meanSunRa){
    // @eq SEC-003 — Equation (181)
    const asc=(12+wrapPi(finite(raan)-finite(meanSunRa))*12/Math.PI)%24;
    return {ascending:asc,descending:(asc+12)%24};
}
/** Ellipse from apsis altitudes; no artificial circular threshold. */
export function ellipseFromApsisAltitudes(hp,ha,re){
    positive(re);if(finite(hp)<0||finite(ha)<hp)throw new RangeError('Expected 0 <= periapsis altitude <= apoapsis altitude');
    // @eq SEC-004 — Equation (182)
    const rp=re+hp,ra=re+ha,a=(rp+ra)/2,e=(ra-rp)/(ra+rp);return {a:finite(a),e:finite(e),rp,ra};
}
/** Average drag on a fixed Kepler ellipse with a nonrotating atmosphere.
 * B=Cd*A/m in m²/kg; solar density scale supplied to existing density model. */
export function averagedDragRates(a,e,{mu,re,areaToMass,cd=2.2,solar='mean',quadrature=360}){
    ellipse(a,e);validateMu(mu);positive(re);if(a*(1-e)<re)throw new RangeError('Ellipse intersects reference surface');
    if(finite(areaToMass)<0||finite(cd)<0||!Number.isSafeInteger(quadrature)||quadrature<4||quadrature>100000)throw new RangeError('Invalid drag or quadrature parameters');
    let sumA=0,sumE=0;const w=TWO_PI/quadrature,P=TWO_PI*a/Math.sqrt(mu/a),B=cd*areaToMass;
    // @eq SEC-005 — Equation (183)
    for(let k=0;k<quadrature;k++){const c=Math.cos(w*(k+.5)),q=1-e*c,rho=atmosphericDensity(a*q-re,solar);sumA+=rho*(1+e*c)**1.5/Math.sqrt(q);sumE+=rho*c*Math.sqrt((1+e*c)/q);}
    return {da:finite(-1000*B*a*a*w*sumA/P),de:e===0?0:finite(-1000*B*a*(1-e*e)*w*sumE/P)};
}
/** Averaged drag history with limited semimajor-axis change, explicit stop metadata.
 * Surface crossing is only checked on accepted/stage states, not located continuously. */
export function averagedDecayHistory(initial,options,{duration,maxStep=86400,maxDeltaA=1,minAltitude=120,maxSteps=20000}={}){
    finite(duration);positive(maxStep);positive(maxDeltaA);if(duration<0||finite(minAltitude)<0||!Number.isSafeInteger(maxSteps)||maxSteps<1||maxSteps>100000)throw new RangeError('Invalid decay controls');
    let {a,e}=initial;ellipse(a,e);positive(options.re);let t=0;const samples=[{t,a,e}];
    const below=(aa,ee)=>aa*(1-ee)-options.re<=minAltitude;
    const f=(_t,y)=>{if(below(...y))throw new RangeError('Stage at or below minimum altitude');const q=averagedDragRates(y[0],y[1],options);return [q.da,q.de];};
    if(below(a,e))return {status:'minimum-altitude',samples,t};
    // @eq SEC-006 — Equation (184)
    for(let k=0;k<maxSteps&&t<duration;k++){
        try{const rate=f(t,[a,e]),h=Math.min(duration-t,maxStep,rate[0]===0?Infinity:maxDeltaA/Math.abs(rate[0]));
            if(!(h>0)||t+h===t)return {status:'step-resolution',samples,t};
            const next=rkStep('RK4',f,t,[a,e],h).y;
            if(next[0]<=0||next[1]<0||next[1]>=1||below(...next))return {status:'minimum-altitude-or-invalid-stage',samples,t};
            [a,e]=next;t=h===duration-t?duration:t+h;samples.push({t,a,e});
        }catch(err){if(!(err instanceof RangeError))throw err;return {status:'invalid-stage',samples,t,reason:err.message};}
    }
    return {status:t===duration?'ok':'step-limit',samples,t};
}
/** Circular GEO longitudinal libration model, same sign convention as the lesson. */
export function geoLongitudeModel({mu,re,J22,phase,rGeo}){
    validateMu(mu);positive(re);positive(rGeo);positive(J22);finite(phase);
    // @eq SEC-007 — Equation (185)
    const K=18*mu*re**2*J22/rGeo**5,n=Math.sqrt(mu/rGeo)/rGeo;
    return {K,n,stable:[wrapPi(phase+Math.PI/2),wrapPi(phase-Math.PI/2)],unstable:[wrapPi(phase),wrapPi(phase+Math.PI)],
        tangentialAcceleration:lon=>finite(-K*rGeo/3*Math.sin(2*(finite(lon)-phase))),longitudeAcceleration:lon=>finite(K*Math.sin(2*(finite(lon)-phase))),
        energy:(lon,rate)=>finite(rate**2/2+K/2*Math.cos(2*(finite(lon)-phase))),semimajorOffset:rate=>finite(-2*rGeo*finite(rate)/(3*n))};
}
/** Velocity Verlet for this scalar conservative teaching model, not a Cowell integrator. */
export function advanceGeoLongitude(initial,model,dt,{maxStep=86400,maxSteps=100000}={}){
    finite(dt);positive(maxStep);let {longitude,rate}=initial;finite(longitude);finite(rate);
    const count=Math.max(1,Math.ceil(Math.abs(dt)/maxStep));if(!Number.isSafeInteger(maxSteps)||maxSteps<1||count>maxSteps)throw new RangeError('Longitude step limit');
    const h=dt/count;let a=model.longitudeAcceleration(longitude);
    // @eq SEC-008 — Equation (186)
    for(let j=0;j<count;j++){longitude=finite(longitude+rate*h+.5*a*h*h);const next=model.longitudeAcceleration(longitude);rate=finite(rate+.5*(a+next)*h);a=next;}
    return {longitude,rate,steps:count};
}
/** Complete elliptic integral K(m), via arithmetic-geometric mean; m in [0,1]. */
export function completeEllipticK(m){if(finite(m)<0||m>1)throw new RangeError('Parameter outside [0,1]');if(m===1)return Infinity;
    // @eq SEC-009 — Equation (187)
    let a=1,b=Math.sqrt(1-m);for(let i=0;i<64;i++){if(Math.abs(a-b)<=4*Number.EPSILON*a)return Math.PI/(2*a);const next=(a+b)/2;b=Math.sqrt(a*b);a=next;}throw new RangeError('AGM did not converge');
}
export function geoLibrationPeriod(K,amplitude){positive(K);if(finite(amplitude)<0||amplitude>Math.PI/2)throw new RangeError('Amplitude outside libration region');
    // @eq SEC-010 — Equation (188)
    return amplitude===Math.PI/2?Infinity:4*completeEllipticK(Math.sin(amplitude)**2)/Math.sqrt(2*K);
}
/** Circular inclined geosynchronous ground-track figure eight; angular coordinates. */
export function inclinedGeoPoint(i,u){inclination(i);finite(u);
    // @eq SEC-011 — Equation (189)
    return {latitude:Math.atan2(Math.sin(i)*Math.sin(u),Math.hypot(Math.cos(u),Math.cos(i)*Math.sin(u))),longitudeOffset:Math.hypot(Math.cos(u),Math.cos(i)*Math.sin(u))<=32*Number.EPSILON?null:wrapPi(Math.atan2(Math.cos(i)*Math.sin(u),Math.cos(u))-u)};
}
/** Simplified SRP eccentricity-vector lesson: circular GEO, constant full illumination. */
export function solarPressureEccentricity(t,{acceleration,speed,sunRate}){
    finite(t);if(finite(acceleration)<0)throw new RangeError('Negative SRP magnitude');positive(speed);positive(sunRate);
    // @eq SEC-012 — Equation (190)
    const radius=3*acceleration/(2*speed*sunRate),L=sunRate*t,ex=-2*radius*Math.sin(L/2)**2,ey=radius*Math.sin(L);
    return {ex:finite(ex),ey:finite(ey),e:Math.hypot(ex,ey),argp:ex===0&&ey===0?null:Math.atan2(ey,ex)};
}
/** Leading radial tidal acceleration estimate (km/s²), not full third-body force. */
export function tidalAccelerationScale(muThird,r,d){validateMu(muThird);positive(r);positive(d);
    // @eq SEC-013 — Equation (191)
    return finite(2*muThird/d/d*(r/d));
}
/** Prescribed empirical GEO inclination lesson curve; does not integrate third-body gravity. */
export function geoTiltLesson(t,{maxInclination,period}){finite(t);if(finite(maxInclination)<0)throw new RangeError('Invalid amplitude');positive(period);
    // @eq SEC-014 — Equation (192)
    const q=Math.PI*t/period;return {signedInclination:maxInclination*Math.sin(q),rate:maxInclination*Math.PI/period*Math.cos(q),node:wrapPi(Math.PI/2-q)};
}
/** Radius at which the circular angular rate equals the specified rotation rate. */
export function geosynchronousRadius(mu,omega){validateMu(mu);positive(omega);
    // @eq SEC-015 — Equation (193)
    return finite(Math.cbrt(mu/omega/omega));
}
/** Geocentric latitude at apoapsis of an inclined noncircular ellipse. */
export function apoapsisLatitude(i,argp){inclination(i);finite(argp);
    // @eq SEC-016 — Equation (194)
    return Math.asin(Math.max(-1,Math.min(1,-Math.sin(i)*Math.sin(argp))));
}
/** Lesson-scale characteristic magnitudes, not total force; km/s². */
export function perturbationMagnitudeEstimates(h,earth,{areaToMass=constants.ATMOSPHERE.AREA.nominal,cd=constants.LESSON.cd,cr=constants.LESSON.cr,solar='mean',pressure=constants.LESSON.pSun,muSun=constants.LESSON.muSun,muMoon=constants.LESSON.muMoon,dSun=constants.LESSON.dSun,dMoon=constants.LESSON.dMoon}={}){
    if(finite(h)<0||finite(areaToMass)<0||finite(cd)<0||finite(cr)<0||finite(pressure)<0)throw new RangeError('Invalid magnitude estimate parameters');
    const {mu,re,J2,J22}=earth;validateMu(mu);positive(re);finite(J2);finite(J22);const r=re+h,g=mu/r/r;
    // @eq SEC-017 — Equation (195)
    const j2=1.5*Math.abs(J2)*g*(re/r)**2,j22=6*Math.abs(J22)*g*(re/r)**2,moon=tidalAccelerationScale(muMoon,r,dMoon),sun=tidalAccelerationScale(muSun,r,dSun);
    const srp=pressure*cr*areaToMass/1000,drag=h<=constants.ATMOSPHERE.DENSITY.at(-1)[0]?500*atmosphericDensity(h,solar)*cd*areaToMass*(mu/r):null;
    return {central:g,j2,j22,moon,sun,thirdBody:moon+sun,srp,drag};
}
/** Dimensionless visualization proxy; numerical density in kg/m³ and speed in km/s. */
export function dragHeatProxy(h,speed){positive(speed);const rho=atmosphericDensity(h);
    // @eq SEC-018 — Equation (196)
    return rho===0?null:finite(Math.log10(rho)+2*Math.log10(speed));
}
/** Empirical stationkeeping lesson budget; m/s per year, not a design prediction. */
export function geoStationkeepingLesson(lon,phase,{eastWestMaximum=constants.LESSON.eastWestDvPerYear,moon=constants.LESSON.northSouthDv.moon,sun=constants.LESSON.northSouthDv.sun}={}){
    for(const x of [eastWestMaximum,moon,sun])if(finite(x)<0)throw new RangeError('Negative budget');
    // @eq SEC-019 — Equation (197)
    return {eastWest:eastWestMaximum*Math.abs(Math.sin(2*(finite(lon)-finite(phase)))),moon,sun,northSouth:moon+sun};
}
