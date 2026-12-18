// Settings-independent numerical algorithms. All tolerances are explicit or documented.
import {finite,vector3} from './vectors.mjs';
/** Bisection of a continuous scalar function on a finite sign-changing bracket.
 * xTol: absolute x units; fTol: absolute residual units. Both required for nonexact roots.
 * Returns {root,residual,bracket,iterations,converged,reason}; invalid inputs throw.
 * Nonfinite function values throw. A nonconverged result is not an accepted root.
 */
export function solveBracketed(f, lo, hi, {xTol=1e-12,fTol=1e-12,maxIterations=128}={}) {
    if (typeof f !== 'function') throw new TypeError('Expected scalar function');
    [lo,hi,xTol,fTol].forEach(x=>finite(x));
    if (!(lo<hi && xTol>0 && fTol>=0 && Number.isSafeInteger(maxIterations) && maxIterations>0))
        throw new RangeError('Invalid bracket or solver controls');
    const evaluate=x=>finite(f(x),'function value');
    let a=lo,b=hi,fa=evaluate(a),fb=evaluate(b);
    const out=(root,value,iterations,converged,reason)=>({root,residual:Math.abs(value),bracket:[a,b],iterations,converged,reason});
    // @eq NUM-002 — Equation (15) (endpoint zero-residual acceptance)
    if (fa===0) return out(a,fa,0,true,'zero-residual');
    if (fb===0) return out(b,fb,0,true,'zero-residual');
    if (Math.sign(fa)===Math.sign(fb)) throw new RangeError('Root must be bracketed');
    for (let k=1;k<=maxIterations;k++) {
        // @eq NUM-001 — Equation (14)
        const mid = Number.isFinite(b-a) ? a+(b-a)/2 : a/2+b/2;
        const fm=evaluate(mid);
        // @eq NUM-002 — Equation (15)
        if (fm===0) return out(mid,fm,k,true,'zero-residual');
        if ((b-a)<=xTol && Math.abs(fm)<=fTol) return out(mid,fm,k,true,'tolerances');
        if (mid===a || mid===b) return out(mid,fm,k,false,'floating-point-stagnation');
        if (Math.sign(fm)===Math.sign(fa)) {a=mid;fa=fm;} else {b=mid;fb=fm;}
    }
    const root=Math.abs(fa)<=Math.abs(fb)?a:b;
    return out(root,root===a?fa:fb,maxIterations,false,'iteration-limit');
}
/** Quintic Hermite interpolation of position, velocity and acceleration (km, km/s, km/s²).
 * n0,n1: {t seconds,r,v,a}; t must lie between distinct endpoint times (either order).
 * Returns fresh {r,v,a}; a is the polynomial acceleration, not a force-model evaluation.
 */
export function quinticHermite(n0,n1,t) {
    for (const n of [n0,n1]) {finite(n.t); for (const k of ['r','v','a']) vector3(n[k],k);}
    // @eq NUM-003 — Equation (16) (signed duration)
    finite(t);const h=n1.t-n0.t;
    if (!Number.isFinite(h)||h===0||t<Math.min(n0.t,n1.t)||t>Math.max(n0.t,n1.t)) throw new RangeError('Invalid interpolation interval');
    if (t===n0.t||t===n1.t) {const n=t===n0.t?n0:n1;return {r:n.r.slice(),v:n.v.slice(),a:n.a.slice()};}
    // @eq NUM-003 — Equation (16)
    const s=(t-n0.t)/h;
    const r=[],v=[],a=[];
    for(let i=0;i<3;i++) {
        // @eq NUM-004 — Equation (17)
        const c0=n0.r[i], c1=h*n0.v[i], c2=h*(h*n0.a[i])/2;
        const d0=n1.r[i]-c0-c1-c2, d1=h*n1.v[i]-c1-2*c2, d2=h*(h*n1.a[i])-2*c2;
        const c3=10*d0-4*d1+d2/2, c4=-15*d0+7*d1-d2, c5=6*d0-3*d1+d2/2;
        // @eq NUM-005 — Equation (18)
        r.push(finite(c0+s*(c1+s*(c2+s*(c3+s*(c4+s*c5))))));
        v.push(finite((c1+s*(2*c2+s*(3*c3+s*(4*c4+s*5*c5))))/h));
        a.push(finite(((2*c2+s*(6*c3+s*(12*c4+s*20*c5)))/h)/h));
    }
    return {r,v,a};
}
/** Small square linear system Ax=b via scaled partial pivoting.
 * pivotTol: relative pivot-to-original-row-scale rejection threshold, NOT a condition estimate.
 * Returns a new solution array; throws for zero/near-zero pivots or nonfinite arithmetic.
 * Caller must assess conditioning for scientific use. */
export function solveLinear(A,b,{pivotTol=1e-12}={}) {
    const n=Array.isArray(A)?A.length:0;
    const valid=(r)=>Array.isArray(r)&&r.length===n&&Array.from({length:n},(_,j)=>Number.isFinite(r[j])).every(Boolean);
    if (!n||!valid(b)||!Array.from({length:n},(_,i)=>valid(A[i])).every(Boolean)) throw new TypeError('Expected finite square system');
    finite(pivotTol); if (!(pivotTol>=0&&pivotTol<1)) throw new RangeError('Invalid pivot tolerance');
    // @eq NUM-006 — Equation (19) (original row scales)
    const M=A.map(r=>r.slice()), y=b.slice(), scales=M.map(r=>r.reduce((m,x)=>Math.max(m,Math.abs(x)),0));
    if(scales.some(s=>s===0)) throw new RangeError('Singular matrix: zero row');
    for(let k=0;k<n;k++) {
        // @eq NUM-006 — Equation (19)
        let p=k; for(let i=k+1;i<n;i++) if(Math.abs(M[i][k])/scales[i]>Math.abs(M[p][k])/scales[p]) p=i;
        if(Math.abs(M[p][k])/scales[p]<=pivotTol) throw new RangeError('Singular or small scaled pivot');
        [M[k],M[p]]=[M[p],M[k]]; [y[k],y[p]]=[y[p],y[k]]; [scales[k],scales[p]]=[scales[p],scales[k]];
        // @eq NUM-007 — Equation (20)
        for(let i=k+1;i<n;i++) {
            const m=finite(M[i][k]/M[k][k]);M[i][k]=0;
            for(let j=k+1;j<n;j++) M[i][j]=finite(M[i][j]-m*M[k][j]);
            y[i]=finite(y[i]-m*y[k]);
        }
    }
    const x=Array(n).fill(0);
    // @eq NUM-008 — Equation (21)
    for(let i=n-1;i>=0;i--) {let s=y[i];for(let j=i+1;j<n;j++) s=finite(s-M[i][j]*x[j]);x[i]=finite(s/M[i][i]);}
    return x;
}

/** Sufficient exterior certificate for the quintic Hermite interpolant (not the exact ODE).
 * Project its six Bezier control points onto the initial radial direction. A Bezier
 * curve is contained in their convex hull. False means uncertain, not necessarily impact.
 * Signed duration [s], position [km], velocity [km/s], acceleration [km/s²]. */
export function exteriorHermiteSegment(n0,n1,radius){
    finite(radius);if(radius<0)throw new RangeError('Negative radius');
    for(const n of [n0,n1]){finite(n.t);for(const k of ['r','v','a'])vector3(n[k]);}
    const h=n1.t-n0.t,R=Math.hypot(...n0.r);if(!Number.isFinite(h)||h===0||!(R>radius))return false;
    const qx=n0.r[0]/R,qy=n0.r[1]/R,qz=n0.r[2]/R,projection=v=>v[0]*qx+v[1]*qy+v[2]*qz;
    const p0=R,p5=projection(n1.r),v0=h*projection(n0.v),v1=h*projection(n1.v),a0=h*h*projection(n0.a),a1=h*h*projection(n1.a);
    // @eq EVT-001 — Equation (206)
    const b1=p0+v0/5,b2=p0+2*v0/5+a0/20,b3=p5-2*v1/5+a1/20,b4=p5-v1/5;
    const margin=64*Number.EPSILON*Math.max(radius,Math.abs(p0),Math.abs(b1),Math.abs(b2),Math.abs(b3),Math.abs(b4),Math.abs(p5));
    return Math.min(p0,b1,b2,b3,b4,p5)>radius+margin;
}
