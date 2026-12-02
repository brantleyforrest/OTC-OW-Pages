// Relative Frame Problems, Burn Effects on RMOEs (#burn-signs). A one-sentence scenario at GEO: chase is
// somewhere and makes one burn for a stated purpose. The student fills the homework's grid with
// the sign of the change (+ up, − down, 0 unchanged) in x_C, C, z_max, y_C0, and the drift rate ẏ_C
// from just before to just after the burn. Each problem is built from a starting state and the burn
// the purpose calls for, then TestReviewMath.rpo.rmoeFromState on both sides; nothing is looked up
// from a table. y_C0 is taken at the burn (epoch = the moment of the burn) on both sides.
// Topic types: 'random', 'in-plane' (radial and in-track burns), 'cross' (burns that change z_max).
// No DOM access. Load after test-2-practice-math.js, tex-render.js, and test-2-common.js.
(function (global) {
    'use strict';

    const C2 = global.Test2Common;
    const M = C2.M;
    const { prose, calc, rule, note } = global.PracticeMath;

    const A = M.GEO_A;
    const N = M.meanMotion(A);
    const ZERO_KM = 1e-6, ZERO_RATE = 1e-12;
    // The homework's grid order: x_C, C, z_max, y_C0, ẏ_C.
    const FIELDS = [['xc', 'x_C', 'NMC center, radial'], ['C', 'C', 'NMC size'], ['zmax', 'z_{max}', 'Cross-track size'],
        ['yc0', 'y_{C0}', 'NMC center, in-track'], ['drift', '\\dot y_C', 'Drift rate']];
    const SYMBOL = { '+': '+', '-': '−', '0': '0' };

    const centered = (C, M0, zmax = 0, dM0 = null) => M.stateFromRmoe({ xc: 0, yc0: 0, C, M0, zmax, dM0 }, N, 0);
    const perched = y => [0, y, 0, 0, 0, 0];
    // z_max from an inclination change of di degrees at a plane crossing: z_max = a θ (θ in radians).
    const zFromInc = di => A * di * M.D2R;

    // Each template: the scenario, a starting state, and the burn (km/s). d, C, delta, z, h in km.
    // kind: 'in-plane' or 'cross', for the topic buttons.
    const TEMPLATES = [
        { key: 'nmc-ahead', kind: 'in-plane', make: v => ({ text: `Chase is perched ${v.d} km ahead of the target and executes a ΔV to enter a target-centered NMC.`, s: perched(v.d), dv: [N * v.d / 2, 0, 0], axis: 'radial' }) },
        { key: 'nmc-behind', kind: 'in-plane', make: v => ({ text: `Chase is perched ${v.d} km behind the target and executes a ΔV to enter a target-centered NMC.`, s: perched(-v.d), dv: [-N * v.d / 2, 0, 0], axis: 'radial' }) },
        { key: 'lower', kind: 'in-plane', make: v => { const y = C2.sign() * v.d; return { text: `Chase is perched ${v.d} km ${y > 0 ? 'ahead of' : 'behind'} the target and executes a ΔV to decrease its semi-major axis by ${v.delta} km.`, s: perched(y), dv: [0, -N / 2 * v.delta, 0], axis: 'in-track' }; } },
        { key: 'raise', kind: 'in-plane', make: v => { const y = C2.sign() * v.d; return { text: `Chase is perched ${v.d} km ${y > 0 ? 'ahead of' : 'behind'} the target and executes a ΔV to increase its semi-major axis by ${v.delta} km.`, s: perched(y), dv: [0, N / 2 * v.delta, 0], axis: 'in-track' }; } },
        { key: 'east-perigee', kind: 'in-plane', make: v => { const s = centered(v.C, 0); return { text: `Chase is at perigee (the bottom) of a target-centered NMC with C = ${v.C} km and executes a ΔV to enter an eastward linear drift.`, s, dv: [-s[3], -1.5 * N * s[0] - s[4], 0], axis: 'in-track' }; } },
        { key: 'west-apogee', kind: 'in-plane', make: v => { const s = centered(v.C, 180); return { text: `Chase is at apogee (the top) of a target-centered NMC with C = ${v.C} km and executes a ΔV to enter a westward linear drift.`, s, dv: [-s[3], -1.5 * N * s[0] - s[4], 0], axis: 'in-track' }; } },
        { key: 'stop-drift', kind: 'in-plane', make: v => { const up = C2.sign(); const s = [up * v.h, -up * v.d, 0, 0, -1.5 * N * up * v.h, 0]; return { text: `Chase is in a ${up > 0 ? 'westward' : 'eastward'} linear drift ${v.h} km ${up > 0 ? 'above' : 'below'} the target, now ${v.d} km ${up > 0 ? 'behind' : 'ahead of'} it, and executes a ΔV to stop the drift.`, s, dv: [0, -N / 2 * up * v.h, 0], axis: 'in-track' }; } },
        { key: 'halve', kind: 'in-plane', make: v => { const front = C2.chance(0.5); return { text: `Chase is at the ${front ? 'front' : 'back'} of a target-centered NMC with C = ${v.C} km. A radial ΔV halves the size of the NMC.`, s: centered(v.C, front ? 90 : 270), dv: [(front ? -1 : 1) * N * v.C / 2, 0, 0], axis: 'radial' }; } },
        { key: 'inc', kind: 'cross', make: v => { const M0 = 90 * C2.randInt(0, 3); return { text: `Chase is at ${['perigee (the bottom)', 'the front', 'apogee (the top)', 'the back'][M0 / 90]} of a target-centered NMC with C = ${v.C} km and executes a ΔV to change its inclination by ${v.di}°.`, s: centered(v.C, M0), dv: [0, 0, C2.sign() * N * zFromInc(v.di)], axis: 'cross-track' }; } },
        { key: 'cross-perch', kind: 'cross', make: v => { const y = C2.sign() * v.d; return { text: `Chase is perched ${v.d} km ${y > 0 ? 'ahead of' : 'behind'} the target and executes a ΔV to change its inclination by ${v.di}°.`, s: perched(y), dv: [0, 0, C2.sign() * N * zFromInc(v.di)], axis: 'cross-track' }; } },
        { key: 'plane-stop', kind: 'cross', make: v => { const pos = C2.chance(0.5); const s = centered(v.C, 90 * C2.randInt(0, 3), v.z, pos ? 0 : 180); return { text: `Chase is at the ${pos ? 'positive' : 'negative'} plane crossing of a target-centered NMC with C = ${v.C} km and z<sub>max</sub> = ${v.z} km, and executes a ΔV to stay in the target’s orbit plane.`, s, dv: [0, 0, -s[5]], axis: 'cross-track' }; } },
        { key: 'perch-stop', kind: 'cross', make: v => { const front = C2.chance(0.5); const pos = C2.chance(0.5); const s = centered(v.C, front ? 90 : 270, v.z, pos ? 0 : 180); return { text: `Chase is at the ${pos ? 'positive' : 'negative'} plane crossing of a target-centered NMC with C = ${v.C} km and z<sub>max</sub> = ${v.z} km, at the ${front ? 'front' : 'back'} of the NMC. It executes a ΔV to perch where it is.`, s, dv: s.slice(3).map(x => -x), axis: 'all' }; } }
    ];
    const AXIS_RULE = {
        radial: 'A radial burn moves the NMC center forward or backward and changes C; it leaves x<sub>C</sub> and the drift alone.',
        'in-track': 'An in-track burn moves the NMC center up or down, so it starts, stops, or changes the drift; it also changes C. Just after the burn chase is where it was, so y<sub>C0</sub> moves only if the radial rate changes (it does not here).',
        'cross-track': 'A cross-track burn changes only the side-to-side swing (z<sub>max</sub> and ΔM); every in-plane RMOE stays.',
        all: 'Stopping all relative motion leaves chase perched where it is: x<sub>C</sub> = C = z<sub>max</sub> = 0 and y<sub>C0</sub> = y.'
    };

    const signOf = (v, zero) => (Math.abs(v) <= zero ? '0' : v > 0 ? '+' : '-');
    const driftOf = r => -1.5 * N * r.xc;
    // The sign of each change from r0 (before) to r (after).
    function changeSigns(r0, r) {
        return {
            xc: signOf(r.xc - r0.xc, ZERO_KM), C: signOf(r.C - r0.C, ZERO_KM), zmax: signOf(r.zmax - r0.zmax, ZERO_KM),
            yc0: signOf(r.yc0 - r0.yc0, ZERO_KM), drift: signOf(driftOf(r) - driftOf(r0), ZERO_RATE)
        };
    }

    function generate(type) {
        const pool = type === 'in-plane' || type === 'cross' ? TEMPLATES.filter(t => t.kind === type) : TEMPLATES;
        const tpl = TEMPLATES.find(t => t.key === type) || C2.pick(pool);
        const v = { d: C2.stepIn(10, 50, 5), C: C2.randInt(2, 10), delta: C2.stepIn(5, 20, 5), z: C2.randInt(2, 10), h: C2.randInt(1, 5), di: C2.pick([0.005, 0.01, 0.02]) };
        const sc = tpl.make(v);
        const after = M.applyBurn(sc.s, sc.dv);
        const r0 = M.rmoeFromState(sc.s, N);
        const r = M.rmoeFromState(after, N);
        const signs = changeSigns(r0, r);
        const ms = x => C2.fixed(x * 1000, 4);
        const clean = (x, zero) => (Math.abs(x) <= zero ? 0 : x);
        const kmT = x => C2.texNum(C2.fixed(clean(x, ZERO_KM), 3));
        const val = (rr, k) => (k === 'drift' ? C2.texNum(ms(clean(driftOf(rr), ZERO_RATE))) + '\\ \\text{m/s}' : kmT(rr[k]) + '\\ \\text{km}');
        const WORD = { '+': 'goes up', '-': 'goes down', '0': 'does not change' };
        const stateHtml = calc('\\bar\\rho_0', [], '[' + sc.s.slice(0, 3).map(x => C2.texNum(C2.fixed(x, 3))).join(',\\ ') + ']\\ \\text{km}') +
            calc('\\dot{\\bar\\rho}_0', [], '[' + sc.s.slice(3).map(x => C2.texNum(ms(x))).join(',\\ ') + ']\\ \\text{m/s}');
        const steps = [
            { key: 'given', title: 'Before the burn', result: '',
              caption: 'Where chase is, and how it moves, just before the burn.',
              methods: [{ name: 'State', html: rule(C2.reading(r0, N, A)) + stateHtml +
                  FIELDS.map(([k, tex]) => calc(tex, [], val(r0, k))).join('') }] },
            { key: 'burn', title: 'What the burn changes', result: sc.axis === 'all' ? 'every direction' : sc.axis,
              caption: 'Which RMOEs a burn along this axis can change.',
              methods: [{ name: 'Rule', html: rule(AXIS_RULE[sc.axis]) + calc('\\Delta V', [], '[' + sc.dv.map(x => C2.texNum(ms(x))).join(',\\ ') + ']\\ \\text{m/s}') }] },
            { key: 'answer', title: 'Each change', result: FIELDS.map(([k]) => SYMBOL[signs[k]]).join(' '),
              caption: 'The motion just after the burn.',
              methods: [{ name: 'Signs', html: FIELDS.map(([k, tex]) => rule('$' + tex + '$: $' + val(r0, k) + ' \\to ' + val(r, k) + '$, so it ' + WORD[signs[k]] + '.', SYMBOL[signs[k]])).join('') +
                  note(C2.reading(r, N, A)) }] }
        ];
        return {
            type: tpl.key,
            model: { kind: 'rel', a: A, n: N, rmoe: r, revs: 2, showStart: true, start: sc.s, before: r0, dv: sc.dv },
            title: 'Burn Effects on RMOEs',
            prompt: prose('The target is in a geostationary orbit. ' + sc.text + ' How does each RMOE change from just before to just after the burn: up (+), down (−), or not at all (0)?'),
            statement: '',
            overviewCaption: 'Chase (gold triangle) just before the burn, on its old path.',
            limitsHtml: 'Pick +, −, or 0 for each: the sign of the change, not of the new value.',
            fields: FIELDS.map(([key, tex, name]) => ({ key, tex, name, unitType: 'sign' })),
            answers: Object.fromEntries(FIELDS.map(([k]) => [k, { value: signs[k], text: SYMBOL[signs[k]] }])),
            steps
        };
    }

    global.Test2BurnSignsProblems = { generate, grade: C2.grade, templates: TEMPLATES.map(t => t.key), changeSigns };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.Test2BurnSignsProblems;
