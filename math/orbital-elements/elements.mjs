// Explicit mu, radians, p-based conic reconstruction (including parabola).
import {finite,norm,dot,cross,scale,subtract,unit,matVec,wrapPositive,TWO_PI} from '../foundations/vectors.mjs';
import {validateMu} from '../foundations/constants/profiles.mjs';
import {pqwToEciMatrix} from '../frames/frames.mjs';
/** Osculating invariants. Radial states are physically valid, but have no orbit plane. */
export function orbitalInvariants(r,v,mu) {
    validateMu(mu); const R=norm(r),V=norm(v);
    if(!(R>0)) throw new RangeError('Collision singularity: zero radius');
    // @eq COE-001 — Equation (38)
    const h=cross(r,v), H=norm(h);
    // @eq COE-002 — Equation (39)
    const kinetic=dot(v,v)/2,potential=mu/R,energy=finite(kinetic-potential);
    // @eq COE-003 — Equation (40)
    const eVec=subtract(scale(cross(v,h),1/mu),unit(r)),e=norm(eVec);
    // @eq COE-004 — Equation (41)
    const p=finite(H*(H/mu));
    // @eq COE-005 — Equation (42)
    const energyScale=Math.max(kinetic,potential), relativeEnergy=energy/energyScale;
    const radial=V===0||H===0;
    const planeUnresolved=radial||norm(cross(unit(r),unit(v)))<=32*Number.EPSILON;
    const energyKind=Math.abs(relativeEnergy)<=32*Number.EPSILON?'parabolic':energy<0?'elliptical':'hyperbolic';
    const a=energyKind==='parabolic'?null:finite(-mu/(2*energy));
    return {R,V,h,H,eVec,e,p,energy,a,relativeEnergy,radial,planeUnresolved,energyKind};
}
/** Oriented angle between directions, using normalized operands. */
export function angleAbout(a,b,axis) {
    const u=unit(a),v=unit(b),w=unit(axis);
    // @eq COE-006 — Equation (43)
    return wrapPositive(Math.atan2(dot(cross(u,v),w),dot(u,v)),TWO_PI);
}
/** Display stand-ins for undefined angles; undefined classical values are null in angles.
 * Canonical reconstruction preserves resolved small eccentricity/inclination independently of display tolerances. */
export function elementsFromState(r,v,mu,{circularTol=1e-10,equatorialTol=1e-10}={}) {
    for(const t of [circularTol,equatorialTol]) if(!Number.isFinite(t)||t<0||t>=1e-2) throw new RangeError('Invalid angular singularity tolerance');
    const inv=orbitalInvariants(r,v,mu);
    if(inv.planeUnresolved) return {...inv,kind:inv.radial?'radial':'near-radial',i:null,raan:null,argp:null,nu:null,angles:{i:null,raan:null,argp:null,nu:null},canonical:null,displayCanonical:null};
    // @eq COE-007 — Equation (44)
    const n=[-inv.h[1],inv.h[0],0], N=norm(n),i=Math.atan2(N,inv.h[2]);
    const circular=inv.energyKind==='elliptical'&&inv.e<=circularTol,equatorial=N/inv.H<=equatorialTol;
    const x=[1,0,0],z=[0,0,1];
    // @eq COE-008 — Equation (45)
    const raan=equatorial?0:angleAbout(x,n,z);
    const argp=circular?0:angleAbout(equatorial?x:n,inv.eVec,inv.h);
    const nu=angleAbout(circular?(equatorial?x:n):inv.eVec,r,inv.h);
    const angles={i,raan:equatorial?null:raan,argp:circular||equatorial?null:argp,nu:circular?null:nu};
    const displayCanonical={p:inv.p,e:circular?0:inv.e,i:equatorial?(inv.h[2]<0?Math.PI:0):i,raan,argp,nu};
    // Preserve resolved geometry even when the caller elects to hide poorly conditioned angles.
    // At machine-resolution degeneracy the conventional zero-angle substitutes remain necessary.
    const c0=inv.energyKind==='elliptical'&&inv.e<=32*Number.EPSILON,q0=N/inv.H<=32*Number.EPSILON;
    const node=q0?x:n,pericenter=c0?node:inv.eVec;
    const canonical={p:inv.p,e:c0?0:inv.e,i:q0?(inv.h[2]<0?Math.PI:0):i,
        raan:q0?0:angleAbout(x,n,z),argp:c0?0:angleAbout(node,inv.eVec,inv.h),nu:angleAbout(pericenter,r,inv.h)};
    return {...inv,kind:circular?'circular':inv.energyKind,i,raan:angles.raan,argp:angles.argp,nu:angles.nu,angles,circular,equatorial,canonical,displayCanonical,alternateAngle:circular?(equatorial?'oriented true longitude':'argument of latitude'):equatorial?'oriented longitude of periapsis':null};
}
/** p>0, e>=0, physical branch 1+e cos(nu)>0. Open conic angles may be signed or wrapped. */
export function stateFromElements({p,e,i,raan,argp,nu},mu) {
    validateMu(mu); for(const x of [p,e,i,raan,argp,nu]) finite(x);
    if(!(p>0)||e<0||i<0||i>Math.PI) throw new RangeError('Require p>0, e>=0, inclination in [0,pi]');
    const c=Math.cos(nu),s=Math.sin(nu),den=1+e*c;
    if(!(den>0)) throw new RangeError('True anomaly outside physical conic branch');
    // @eq COE-009 — Equation (46)
    const R=conicRadius(p,e,nu), rp=scale([c,s,0],R);
    // @eq COE-010 — Equation (47)
    const vp=conicVelocity(p,e,nu,mu);
    // @eq COE-011 — Equation (48)
    const Q=pqwToEciMatrix(raan,i,argp);
    return {r:matVec(Q,rp),v:matVec(Q,vp)};
}

/** Ellipse geometry (km, rad). Signed eccentricity is permitted for an apsis-referenced
 * transfer drawing: a negative value means the reference point is apoapsis. */
export function ellipseGeometry(a,e){
    finite(a);finite(e);if(!(a>0)||Math.abs(e)>=1)throw new RangeError('Expected a positive semimajor axis and |e| < 1');
    // @eq ELL-001 — Equation (202)
    const p=finite(a*(1-e)*(1+e)),b=finite(a*Math.sqrt((1-e)*(1+e)));
    return {p,b,rp:finite(a*(1-Math.abs(e))),ra:finite(a*(1+Math.abs(e)))};
}
/** Radius on the physical branch, with signed e allowed for apsis-referenced geometry. */
export function conicRadius(p,e,nu){
    finite(p);finite(e);finite(nu);const den=1+e*Math.cos(nu);
    if(!(p>0&&den>0))throw new RangeError('Invalid conic radius');
    // @eq COE-009 — Equation (46)
    return finite(p/den);
}
/** Radius from semimajor axis and eccentricity of a bound ellipse. */
export function ellipseRadius(a,e,nu){return conicRadius(ellipseGeometry(a,e).p,e,nu);}
/** Planar polar coordinates, also useful for circular orbits and plotting. */
export function planarPosition(r,nu){finite(r);finite(nu);return [finite(r*Math.cos(nu)),finite(r*Math.sin(nu)),0];}
/** Focus-centered PQW ellipse point at eccentric anomaly E, km. */
export function ellipsePositionFromE(a,e,E){
    const {b}=ellipseGeometry(a,e);finite(E);
    // @eq ELL-002 — Equation (203)
    return [finite(a*(Math.cos(E)-e)),finite(b*Math.sin(E)),0];
}
/** Perifocal velocity on a conic, km/s. */
export function conicVelocity(p,e,nu,mu){
    validateMu(mu);finite(p);finite(e);finite(nu);if(!(p>0))throw new RangeError('Positive semilatus rectum required');if(!(1+e*Math.cos(nu)>0))throw new RangeError('True anomaly outside physical conic branch');
    // @eq COE-010 — Equation (47)
    return scale([-Math.sin(nu),e+Math.cos(nu),0],Math.sqrt(mu/p));
}
/** Vis-viva for a bound ellipse, km/s. */
export function ellipticalSpeed(r,a,mu){
    validateMu(mu);finite(r);finite(a);if(!(r>0&&a>0&&r<=2*a))throw new RangeError('Radius outside bound energy domain');
    // @eq ELL-003 — Equation (204)
    return finite(Math.sqrt(mu*(2/r-1/a)));
}
/** Circular speed, km/s. */
export function circularSpeed(r,mu){return ellipticalSpeed(r,r,mu);}
/** Specific kinetic and potential energy, km²/s². */
export function specificEnergies(r,v,mu){
    validateMu(mu);finite(r);finite(v);if(!(r>0&&v>=0))throw new RangeError('Positive radius and nonnegative speed required');
    // @eq COE-002 — Equation (39)
    return {ke:finite(v*v/2),pe:finite(-mu/r)};
}
/** Specific mechanical energy of a bound ellipse. */
export function ellipseEnergy(a,mu){
    validateMu(mu);if(!(finite(a)>0))throw new RangeError('Positive semimajor axis required');
    // @eq ELL-003 — Equation (204)
    return finite(-mu/(2*a));
}
/** Kepler period in seconds, for any bound ellipse. */
export function ellipsePeriod(a,mu){
    validateMu(mu);if(!(finite(a)>0))throw new RangeError('Positive semimajor axis required');
    // @eq EDU-001 — Equation (198)
    return finite(TWO_PI*a/Math.sqrt(mu/a));
}

/** Speed at a bound elliptical apsis; radius in km, speed in km/s. */
export function apsisSpeed(kind,r,e,mu){
    validateMu(mu);finite(r);finite(e);
    if(!(r>0&&e>=0&&e<1)||!['perigee','apogee'].includes(kind))throw new RangeError('Expected a bound elliptical apsis');
    // @eq EDU-005 — Equation (199)
    return finite(Math.sqrt(mu*(kind==='perigee'?1+e:1-e)/r));
}
/** Reciprocal semimajor axis, km^-1; zero for exact parabolic energy. */
export function reciprocalSemimajorAxis(r,v,mu){
    validateMu(mu);finite(r);finite(v);if(!(r>0&&v>=0))throw new RangeError('Positive radius and nonnegative speed required');
    // @eq EDU-005 — Equation (199)
    return finite(2/r-v*v/mu);
}

/** Inverse of the two-body period relation, period [s], semimajor axis [km]. */
export function semimajorAxisFromPeriod(period,mu){
    validateMu(mu);finite(period);if(!(period>0))throw new RangeError('Positive period required');
    // @eq EDU-001 — Equation (198)
    return finite(Math.cbrt(mu)*Math.pow(period/(2*Math.PI),2/3));
}
