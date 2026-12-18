// WGS-84 defining values; the J2,2 size and longitude come from the shared EGM96 C22/S22 (see README).
// mu [km^3/s^2], re [km], omegaE [rad/s], g0 [m/s^2], LON22 [deg east].
import {shared} from '../shared.mjs';
export const wgs84 = {
  "id": "wgs84",
  "name": "WGS-84",
  "mu": 398600.4418,
  "re": 6378.137,
  "J2": 0.00108262668,
  "omegaE": 7.292115e-05,
  "g0": 9.80665,
  "J22": Math.hypot(shared.GRAVITY_FIELD.C22, shared.GRAVITY_FIELD.S22),
  "LON22": 0.5 * Math.atan2(shared.GRAVITY_FIELD.S22, shared.GRAVITY_FIELD.C22) * 180 / Math.PI
};
