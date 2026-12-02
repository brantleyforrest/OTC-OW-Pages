// Portable mathematical foundations. No global state or browser dependencies.
// All vector and matrix entries are finite binary64 numbers. Vectors have three components.
/** Validate a three-vector (ordinary array); return it without mutation. */
export function vector3(a, name = 'vector') {
    if (!Array.isArray(a) || a.length !== 3 || !Number.isFinite(a[0]) || !Number.isFinite(a[1]) || !Number.isFinite(a[2]))
        throw new TypeError(`${name} must be a finite three-vector`);
    return a;
}
/** Validate a finite scalar; units are supplied by the caller. */
export function finite(x, name = 'scalar') {
    if (!Number.isFinite(x)) throw new TypeError(`${name} must be finite`);
    return x;
}
/** Reject nonrepresentable arithmetic results. */
function result(x) {
    if (!Number.isFinite(x)) throw new RangeError('Nonfinite arithmetic result');
    return x;
}
function checked(a) { result(a[0]);result(a[1]);result(a[2]);return a; }
/** Dot product, units of a times units of b. */
export function dot(a, b) {
    vector3(a); vector3(b);
    // @eq VEC-001 — Equation (1)
    return result(a[0]*b[0] + a[1]*b[1] + a[2]*b[2]);
}
/** Right-handed cross product, units of a times units of b. */
export function cross(a, b) {
    vector3(a); vector3(b);
    // @eq VEC-002 — Equation (2)
    return checked([a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]);
}
/** Euclidean norm, same units as a; zero is permitted. */
export function norm(a) {
    vector3(a);
    // @eq VEC-003 — Equation (3)
    return result(Math.hypot(a[0],a[1],a[2]));
}
/** Unit direction; zero has no direction. Scaling avoids norm overflow/underflow. */
export function unit(a) {
    vector3(a);
    // @eq VEC-004 — Equation (4)
    const m = Math.max(Math.abs(a[0]),Math.abs(a[1]),Math.abs(a[2]));
    if (m === 0) throw new RangeError('Zero vector has no unit direction');
    const b = [a[0]/m,a[1]/m,a[2]/m], n = Math.hypot(b[0],b[1],b[2]);
    return [b[0]/n,b[1]/n,b[2]/n];
}
/** Componentwise addition/subtraction (same units). */
export function add(a, b) {
    vector3(a); vector3(b);
    // @eq VEC-005 — Equation (5)
    return checked([a[0]+b[0],a[1]+b[1],a[2]+b[2]]);
}
export function subtract(a, b) {
    vector3(a); vector3(b);
    // @eq VEC-005 — Equation (5)
    return checked([a[0]-b[0],a[1]-b[1],a[2]-b[2]]);
}
/** Multiply vector by scalar. */
export function scale(a, s) {
    vector3(a); finite(s);
    // @eq VEC-006 — Equation (6)
    return checked([a[0]*s,a[1]*s,a[2]*s]);
}
function matrix3(A) {
    if (!Array.isArray(A) || A.length !== 3) throw new TypeError('Expected 3 by 3 matrix');
    for (let i=0;i<3;i++) vector3(A[i], `row ${i}`);
    return A;
}
/** Matrix times column vector; row-major storage. */
export function matVec(A, x) {
    matrix3(A); vector3(x);
    // @eq MAT-001 — Equation (7)
    return A.map(row => dot(row,x));
}
/** Matrix transpose (3 by 3). */
export function transpose(A) {
    matrix3(A);
    // @eq MAT-002 — Equation (8)
    return [0,1,2].map(i => A.map(row => row[i]));
}
/** Matrix product (3 by 3). */
export function matMul(A, B) {
    matrix3(A); const BT = transpose(B);
    // @eq MAT-003 — Equation (9)
    return A.map(row => BT.map(col => dot(row,col)));
}
/** Determinant of a 3 by 3 matrix. */
export function determinant(A) {
    matrix3(A);
    // @eq MAT-004 — Equation (10)
    return dot(A[0],cross(A[1],A[2]));
}
// @eq ANG-001 — Equation (11)
export const D2R = Math.PI/180, R2D = 180/Math.PI, TWO_PI = 2*Math.PI;
/** Angle in radians/degrees respectively; no wrapping. */
// @eq ANG-001 — Equation (11)
export function radians(deg) { return result(finite(deg)*D2R); }
// @eq ANG-001 — Equation (11)
export function degrees(rad) { return result(finite(rad)*R2D); }
/** Positive wrap in [0, period); canonical positive zero. */
export function wrapPositive(x, period) {
    finite(x); finite(period);
    if (!(period > 0)) throw new RangeError('Period must be positive');
    // @eq ANG-002 — Equation (12)
    const r = x % period, w = r < 0 ? r + period : r;
    return w === 0 || w === period ? 0 : w;
}
/** Signed wrap in (-period/2, period/2]; canonical positive zero. */
export function wrapSigned(x, period) {
    finite(x); finite(period);
    if (!(period > 0) || period/2 === 0) throw new RangeError('Period must have a representable positive half');
    // @eq ANG-003 — Equation (13)
    let r = x % period;
    if (r > period/2) r -= period;
    if (r <= -period/2) r += period;
    return r === 0 ? 0 : r;
}
export function wrap360(deg) { return wrapPositive(deg,360); }
export function wrap180(deg) { return wrapSigned(deg,360); }
export function wrapPi(rad) { return wrapSigned(rad,TWO_PI); }
