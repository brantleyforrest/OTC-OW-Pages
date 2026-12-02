// Application routing policy, not scientific mathematics. A page consumes only
// engineering options it actually implements. Education owns its own model.
const policy = (kind, propagation, relative = false, profile = true, note = '') =>
    Object.freeze({ kind, propagation, relative, profile, note });
const engineering = (propagation, relative = false, profile = true, note = '') =>
    policy('engineering', propagation, relative, profile, note);
export const TOOL_CAPABILITIES = Object.freeze({
    'frames-and-time/frame-observatory': engineering('both'),
    'frames-and-time/solar-sidereal-day': engineering('none', false, false, 'This mean-Sun geometry has no spacecraft propagator.'),
    'inertial-frame/ground-track': engineering('two-body', false, true, 'The drawn ground track, repeat nodes and moving satellite use the same fixed two-body orbit.'),
    'inertial-frame/mechanical-energy': engineering('two-body', false, true, 'The energy curves and orbit describe central two-body motion.'),
    'inertial-frame/orbit-equation': engineering('two-body', false, true, 'The conic and vis-viva equations describe two-body motion.'),
    'inertial-frame/orbital-elements': engineering('two-body', false, true, 'Classical element geometry and propagation use a fixed Keplerian two-body orbit.'),
    'inertial-frame/orbital-maneuvers': engineering('two-body', false, true, 'Ideal impulsive maneuvers use Keplerian two-body motion only; numerical perturbations do not apply.'),
    'inertial-frame/inertial-rendezvous': engineering('both', false, true, 'Analytical two-body plan; Cowell replays the impulses and reports arrival residuals.'),
    'inertial-frame/perturbations': engineering('none', false, true, 'Uses explicit averaged and approximate engineering perturbation models; the global propagator does not apply.'),
    'inertial-frame/sun-synchronous': engineering('none', false, true, 'Uses the circular, averaged J2 nodal model; the global propagator does not apply.'),
    'relative-frame/relative-motion-explorer': engineering('relative', true, true, 'CW assumes a circular, unperturbed reference orbit. Cowell is available only for exact relative motion.'),
    'relative-frame/burn-sandbox': engineering('relative', true, true, 'CW assumes a circular, unperturbed reference orbit. Cowell is available only for exact relative motion.'),
    '_template/tool-template': engineering('none', false, true, 'A new tool must explicitly declare its supported propagation models.')
});
const SITE = policy('site', 'both', true);
const EDUCATION = policy('educational', 'none', false, false, 'Practice uses its own educational model and constants, independent of engineering settings.');
const UNKNOWN = engineering('none', false, false, 'No engineering capabilities have been declared for this tool.');
export function capabilitiesForPath(pathname = '') {
    const parts = String(pathname).split('/').filter(Boolean);
    if (parts.includes('study') || parts.at(-1) === 'study-guides.html') return EDUCATION;
    const i = parts.lastIndexOf('tools');
    if (i >= 0) return TOOL_CAPABILITIES[parts.slice(i+1,i+3).join('/')] || UNKNOWN;
    return SITE;
}
export function cowellAvailable(cap, settings) {
    return cap.propagation === 'both' || (cap.propagation === 'relative' && settings.ricModel === 'exact');
}
export function effectiveSettings(cap, requested) {
    if (cap.kind === 'site') return structuredClone(requested);
    const s = structuredClone(requested);
    if (!cap.profile) s.constants = 'otc';
    if (!cap.relative) s.ricModel = 'cw';
    if (s.ricModel !== 'exact') { s.ricAxes = 'rectilinear'; s.cwOverlay = false; }
    if (!cowellAvailable(cap, s)) s.propagator = 'kepler';
    if (s.propagator !== 'cowell') for (const id of Object.keys(s.forces)) s.forces[id] = false;
    return s;
}
// Restrict changes as well as reads. Inactive preferences remain stored for other
// tools; changing a restricted page cannot overwrite an unrelated global choice.
export function permittedPatch(cap, current, patch = {}) {
    if (cap.kind === 'site') return patch || {};
    if (cap.kind === 'educational') return {};
    const p = { ...patch };
    if (!cap.profile) delete p.constants;
    if (!cap.relative) delete p.ricModel;
    const relative = (p.ricModel ?? current.ricModel) === 'exact' && cap.relative;
    if (!relative) { delete p.ricAxes; delete p.cwOverlay; }
    const mayCowell = cowellAvailable(cap, {ricModel: relative ? 'exact' : 'cw'});
    if (!mayCowell) { delete p.propagator; delete p.solver; delete p.forces; delete p.spacecraft; }
    else if ((p.propagator ?? current.propagator) !== 'cowell') {
        delete p.solver; delete p.forces; delete p.spacecraft;
    }
    return p;
}
