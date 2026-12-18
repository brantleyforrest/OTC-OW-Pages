// Application preferences and persistence, not scientific equations.
import {constants} from '../math/foundations/constants/profiles.mjs';
import {capabilitiesForPath,effectiveSettings,permittedPatch} from './tool-capabilities.mjs';
import {TABLEAUS} from '../math/propagation/integrators.mjs';
const {SETS, ATMOSPHERE}=constants;
export const PAGE_CAPABILITIES = capabilitiesForPath(typeof document === 'undefined' ? '' : globalThis.location?.pathname);
const SOLVER_IDS=Object.freeze(Object.keys(TABLEAUS));
export const LOAD_TIME_MS=Date.now();
/* 10. Spacecraft and setting defaults ------------------------------------- */
const SPACECRAFT = { cd: 2.2, cr: 1.3, areaToMass: 0.01, solar: 'mean' };
const FORCE_IDS = ['j2', 'j34', 'j22', 'drag', 'sun', 'moon', 'srp'];
const DEFAULTS = {
    constants: 'otc',
    propagator: 'kepler',
    solver: 'PD78',
    forces: { j2: false, j34: false, j22: false, drag: false, sun: false, moon: false, srp: false },
    ricModel: 'cw',
    ricAxes: 'rectilinear',
    cwOverlay: false
};
// Choices the code keeps but the settings panel does not offer for now. A saved choice or a link
// naming one falls back to the default (the solver) or off (the force).
const HIDDEN_SOLVERS = ['DP45', 'RKF45'];
const HIDDEN_FORCES = ['j34'];
const STORAGE_KEY = 'otc-orbit-settings';
// The choices each setting allows; anything else read from storage or a link falls back to the default.
const CHOICES = {
    constants: Object.keys(SETS),
    propagator: ['kepler', 'cowell'],
    solver: SOLVER_IDS.filter((id) => !HIDDEN_SOLVERS.includes(id)),
    ricModel: ['cw', 'exact'],
    ricAxes: ['rectilinear', 'curvilinear']
};

/* 11. The settings store ---------------------------------------------------- */
// One copy of the reader's choices for the whole site, saved in browser storage. A page opened
// from a shared link uses the link's choices for that visit only: nothing is saved until the
// reader keeps them. The start time is never saved: each visit starts at the computer clock
// (null) unless one is typed or comes from a link.
function normalizeSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {}; // Retired profile IDs fall back to OTC; saved preferences retain other valid choices.
    const out = {};
    for (const [key, allowed] of Object.entries(CHOICES)) {
        out[key] = allowed.includes(src[key]) ? src[key] : DEFAULTS[key];
    }
    const forces = src.forces && typeof src.forces === 'object' ? src.forces : {};
    out.forces = {};
    for (const id of FORCE_IDS) out.forces[id] = forces[id] === true && !HIDDEN_FORCES.includes(id);
    out.cwOverlay = src.cwOverlay === true;
    const ms = typeof src.startMs === 'number' ? src.startMs : Date.parse(src.startMs);
    out.startMs = Number.isFinite(ms) ? ms : null;
    // Spacecraft properties for drag and solar radiation pressure, used by every satellite on the
    // page that has none of its own. Like the start time, they last for the visit (or come from a
    // link) and are not saved.
    const sc = src.spacecraft && typeof src.spacecraft === 'object' ? src.spacecraft : {};
    const within = (x, lo, hi, fallback) => (typeof x === 'number' && x >= lo && x <= hi ? x : fallback);
    out.spacecraft = {
        cd: within(sc.cd, 0.5, 5, SPACECRAFT.cd),
        cr: within(sc.cr, 1, 2, SPACECRAFT.cr),
        areaToMass: within(sc.areaToMass, 1e-4, 1, SPACECRAFT.areaToMass),
        solar: sc.solar in ATMOSPHERE.SOLAR ? sc.solar : SPACECRAFT.solar
    };
    return out;
}
const sameSettings = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const Settings = (function () {
    const listeners = [];
    let shared = false;
    function storage() {
        // Browsers only: Node has no page to remember settings for.
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
        try { return globalThis.localStorage || null; } catch (err) { return null; }
    }
    function load() {
        try {
            const s = storage();
            const text = s && s.getItem(STORAGE_KEY);
            return normalizeSettings(text ? JSON.parse(text) : null);
        } catch (err) { return normalizeSettings(null); }
    }
    function save() {
        if (shared) return;
        try {
            const s = storage();
            if (!s) return;
            const { startMs, spacecraft, ...kept } = current;   // the start time and spacecraft are never saved
            s.setItem(STORAGE_KEY, JSON.stringify(kept));
        } catch (err) { /* storage blocked: the choice lasts for this visit */ }
    }
    let current = load();

    // Calls each listener with (settings, changedKeys).
    function emit(before) {
        const copy = get();
        const previous = effectiveSettings(PAGE_CAPABILITIES,before);
        const changed = Object.keys(copy).filter((k) => JSON.stringify(copy[k]) !== JSON.stringify(previous[k]));
        if (!changed.length) return;
        for (const fn of listeners.slice()) {
            try { fn(copy, changed); } catch (err) { console.error(err); }
        }
    }
    function get() { return effectiveSettings(PAGE_CAPABILITIES,current); }
    function set(patch) {
        if (PAGE_CAPABILITIES.kind === 'educational') return;
        const before = current;
        patch = permittedPatch(PAGE_CAPABILITIES,current,patch);
        const forces = { ...current.forces, ...((patch && patch.forces) || {}) };
        current = normalizeSettings({ ...current, ...patch, forces });
        save();
        emit(before);
    }
    function reset() {
        if (PAGE_CAPABILITIES.kind === 'educational') return;
        const before = current;
        current = normalizeSettings({ ...DEFAULTS, startMs: null });
        save();
        emit(before);
    }
    function onChange(fn) {
        listeners.push(fn);
        return () => { const k = listeners.indexOf(fn); if (k >= 0) listeners.splice(k, 1); };
    }
    // A shared link's settings, for this visit only.
    function useShared(raw) {
        if (PAGE_CAPABILITIES.kind === 'educational') return;
        const before = current;
        shared = true;
        const incoming = normalizeSettings(raw);
        const patch = permittedPatch(PAGE_CAPABILITIES,current,incoming);
        current = normalizeSettings({ ...current, ...patch, forces: { ...current.forces, ...patch.forces } });
        emit(before);
    }
    function keepShared() { if (PAGE_CAPABILITIES.kind !== 'educational') { shared = false; save(); } }
    const isShared = () => shared;
    const isDefault = () => sameSettings(effectiveSettings(PAGE_CAPABILITIES,normalizeSettings({ ...DEFAULTS, startMs: current.startMs })), get());
    const active = () => SETS[PAGE_CAPABILITIES.profile ? current.constants : 'otc'];
    const startMs = () => current.startMs;
    return { get, set, reset, onChange, useShared, keepShared, isShared, isDefault, active, startMs, normalize: normalizeSettings };
})();

export {Settings, SPACECRAFT, FORCE_IDS, HIDDEN_SOLVERS, HIDDEN_FORCES, DEFAULTS, STORAGE_KEY, CHOICES, SOLVER_IDS};
export const getActiveProfile=Settings.active;
