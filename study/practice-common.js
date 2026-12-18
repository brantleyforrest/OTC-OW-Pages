import {constants as educationalConstants} from '../math/foundations/constants/profiles.mjs';
import {vectors,anomalies} from '../app/orbit-units.mjs';
// practice-common.js
// The math Inertial Frame Problems and Relative Frame Problems both use, written as the course teaches it, and the plumbing
// that holds the rest. Each practice page keeps its own math in its folder
// (study/test-1-practice/test-1-practice-math.js, study/test-2-practice/test-2-practice-math.js).
// Practice retains course-specific formulas and uses canonical vector/anomaly operations, so the tests can
// check the two against each other; it ignores the site's settings (constants, propagator, RIC
// model) and always uses the OTC Constants.
//
//   vec      3-vector helpers
//   kepler   Kepler's equation
//   define(name, deps, factory): adds a section; factory(C, OC, ...the sections named in deps)
//            returns it. The sections on TestReviewMath are built from the OTC Constants.
//            build(C) and bind(C) build every section from another set, for the tests that
//            compare the two files under both sets.
//
// No DOM. Works in the browser (window.TestReviewMath) and in Node. The module imports constants
// and foundational operations explicitly.
(function (global) {
    'use strict';

    const OC = educationalConstants;
    if (!OC || !OC.SETS.otc) throw new Error('practice-common.js: load the canonical constant catalog first');

    const entries = [];
    const SECTION_NAMES = [];
    const cache = new Map();        // one built copy of every section per constant set

    const addTo = (S, e) => { S[e.name] = e.factory(S.constants, OC, ...e.deps.map((d) => S[d])); };

    function build(constants) {
        const C = Object.freeze({ ...OC.SETS.otc, ...constants });
        const S = { constants: C };
        for (const e of entries) addTo(S, e);
        return S;
    }
    function bind(constants) {
        const key = JSON.stringify({ ...OC.SETS.otc, ...constants });
        if (!cache.has(key)) cache.set(key, build(constants));
        return cache.get(key);
    }

    // Practice always uses the OTC Constants, whatever the site's settings say.
    const OTC = bind(OC.SETS.otc);
    const TestReviewMath = { OC, model: Object.freeze({id:'otc-astrodynamics',revision:1,constantProfile:'otc'}), constants: OTC.constants, SECTION_NAMES, define, build, bind };

    function define(name, deps, factory) {
        if (TestReviewMath[name] !== undefined || SECTION_NAMES.includes(name)) throw new Error(`TestReviewMath: section "${name}" is already defined`);
        for (const d of deps) {
            if (!SECTION_NAMES.includes(d)) throw new Error(`TestReviewMath: section "${name}" needs "${d}"; load the file that defines it first`);
        }
        const e = { name, deps, factory };
        entries.push(e);
        SECTION_NAMES.push(name);
        for (const S of cache.values()) addTo(S, e);
        TestReviewMath[name] = OTC[name];
    }

    /* 3-vectors ------------------------------------------------------------------------------ */
    // Exact shared vector and anomaly functions; course-only approximations live in study/.
    define('vec', [], () => vectors);
    define('kepler', [], () => anomalies);

    global.TestReviewMath = TestReviewMath;
})(typeof window !== 'undefined' ? window : globalThis);
