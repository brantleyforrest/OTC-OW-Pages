// Website degrees / typed buffers to canonical radians / ordinary arrays.
import * as math from '../math/index.mjs';
export const angles=Object.freeze({D2R:math.D2R,R2D:math.R2D,TWO_PI:math.TWO_PI,wrap360:math.wrap360,wrap180:math.wrap180,wrapPi:math.wrapPi});
const arr=v=>Array.isArray(v)?v:Array.from(v);
export const vectors=Object.freeze({dot:(a,b)=>math.dot(arr(a),arr(b)),cross:(a,b)=>math.cross(arr(a),arr(b)),norm:a=>math.norm(arr(a)),unit:a=>math.unit(arr(a)),add:(a,b)=>math.add(arr(a),arr(b)),sub:(a,b)=>math.subtract(arr(a),arr(b)),scale:(a,k)=>math.scale(arr(a),k)});
export const anomalies=Object.freeze({solve:math.solveEllipticAnomaly,trueFromEccentric:math.ellipticTrueFromEccentric,wrapPi:math.wrapPi});
