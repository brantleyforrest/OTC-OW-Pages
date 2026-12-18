// Regression harness only. Never loaded by the website. Explicitly exercises the native
// modules used by each controller. Test grouping is not an application API.
const canonical=require('../math/index.mjs');
const {modelInputs:OC}=require('../app/model-inputs.mjs');
const {getActiveProfile,LOAD_TIME_MS}=require('../app/settings.mjs');
const {vectors}=require('../app/orbit-units.mjs');
const {angles}=require('../app/orbit-units.mjs');
const {anomalies}=require('../app/orbit-units.mjs');
const {getTimeDisplay}=require('../app/time-display.mjs');
const {getOrbitDisplay}=require('../app/orbit-display.mjs');
const {getTwoBodyDisplay}=require('../app/two-body-display.mjs');
const {getForceInputs}=require('../app/force-inputs.mjs');
const {getCowellService}=require('../app/cowell-service.mjs');
const {getTrajectory}=require('../app/trajectory.mjs');
const {getCwDisplay}=require('../app/cw-display.mjs');
const {getRelativeTrajectory}=require('../app/relative-trajectory.mjs');
const {getRelativeDisplay}=require('../app/relative-display.mjs');
const {getGroundTrackModel}=require('../tools/inertial-frame/ground-track/ground-track-math.js');
const {getEnergyModel}=require('../tools/inertial-frame/mechanical-energy/mechanical-energy-math.js');
const {getManeuverModel}=require('../tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js');
const {getManeuverGeometryModel}=require('../tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js');
const {getCoeModel}=require('../tools/inertial-frame/orbital-elements/orbital-elements-math.js');
const {getPerturbationModel}=require('../tools/inertial-frame/perturbations/perturbations-math.js');
const {getSunSyncModel}=require('../tools/inertial-frame/sun-synchronous/sun-synchronous-math.js');
const {getOrbitModel}=require('../tools/inertial-frame/orbit-equation/orbit-equation-math.js');
const {getRendezvousModel}=require('../tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js');
const {getRendezvousPlanModel}=require('../tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js');
const {getRendezvousGeometryModel}=require('../tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js');
const {getBurnsModel}=require('../tools/relative-frame/burn-sandbox/burn-sandbox-math.js');
const {getToolTemplateModel}=require('../tools/_template/tool-template/tool-template-math.js');
const {getFramesModel}=require('../tools/frames-and-time/frame-observatory/frame-observatory-math.js');
const {getEarthRotationModel}=require('../tools/frames-and-time/solar-sidereal-day/solar-sidereal-day-math.js');
require('../study/practice-common.js');
require('../study/test-1-practice/test-1-practice-math.js');
require('../study/test-2-practice/test-2-practice-math.js');
function bind(C=getActiveProfile()){return {constants:C,
 vec:vectors,
 angles:angles,
 kepler:anomalies,
 time:getTimeDisplay(C),
 elements:getOrbitDisplay(C),
 keplerPropagator:getTwoBodyDisplay(C),
 forces:getForceInputs(C),
 cowell:getCowellService(C),
 propagate:getTrajectory(C),
 cw:getCwDisplay(C),
 exact:getRelativeTrajectory(C),
 rpo:getRelativeDisplay(C),
 groundTrack:getGroundTrackModel(C),
 energy:getEnergyModel(C),
 maneuver:getManeuverModel(C),
 maneuverGeometry:getManeuverGeometryModel(C),
 coe:getCoeModel(C),
 perturbation:getPerturbationModel(C),
 sunSync:getSunSyncModel(C),
 orbit:getOrbitModel(C),
 rendezvous:getRendezvousModel(C),
 rendezvousPlan:getRendezvousPlanModel(C),
 rendezvousGeometry:getRendezvousGeometryModel(C),
 burns:getBurnsModel(C),
 toolTemplate:getToolTemplateModel(C),
 frames:getFramesModel(C),
 earthRotation:getEarthRotationModel(C)
};}
const fixture={canonical,OC,LOAD_TIME_MS,bind,build:C=>bind(Object.freeze({...C}))};
for(const key of Object.keys(bind())) Object.defineProperty(fixture,key,{get:()=>bind()[key]});
module.exports=fixture;
