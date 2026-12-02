// Authoritative physical constant catalog. No website settings or ambient state.
import {shared} from './shared.mjs';
import {otc} from './profiles/otc.mjs';
import {wgs84} from './profiles/wgs84.mjs';
function deepFreeze(o) { if (o && typeof o === "object") { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; }
export const constants = deepFreeze({SETS:{otc,wgs84},...shared});
/** Explicit named Earth profile, no active settings; returned object is immutable. */
export function getProfile(id) { if (!Object.hasOwn(constants.SETS,id)) throw new RangeError("Unknown constant profile"); return constants.SETS[id]; }
/** Validate explicit central-body parameter (km^3/s^2); does not inherit Earth defaults. */
export function validateMu(mu) { if (!Number.isFinite(mu) || !(mu > 0)) throw new RangeError("mu must be positive and finite"); return mu; }
