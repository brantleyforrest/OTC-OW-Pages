// Relative Frame Problems, ρ̄, ρ̄̇ to RMOEs (#rmoe), RMOEs to ρ̄, ρ̄̇ (#state), and RMOE Propagation (#later).
//  - forward: given a_target and chase's RIC position and velocity at epoch, find the six RMOEs and
//    the drift rate (m/s and km/rev).
//  - reverse: given the RMOEs with chase at a corner of the NMC, find its position and velocity.
//  - later (#later): given the RMOEs at epoch, find the RMOEs, drift rate, position and velocity
//    1/4, 1/2, or 1 period later.
//  - plots (#later, From Plots): the homework form of the same problem. The target is GEO and the
//    RMOEs are not given; the view (from the left and from behind) is the given, with the plot's
//    labeled values listed beside it, and the first step reads the RMOEs off the plots.
// The answer is picked first from round values; the givens are computed from it with TestReviewMath.rpo and
// rounded to 4 decimals (km) and 6 decimals (m/s), so the given numbers give back the round answer.
// No DOM access. Load after test-2-practice-math.js, tex-render.js, and test-2-common.js.
(function (global) {
    'use strict';

    const C2 = global.Test2Common;
    const M = C2.M;
    const { prose, calc, rule, note } = global.PracticeMath;

    // TeX helpers: a number in parentheses when negative; n in scientific form.
    const p = (v, d) => { const s = C2.fixed(v, d); return s.startsWith('-') ? '(' + s + ')' : s; };
    const sci = v => { const [m, e] = v.toExponential(4).split('e'); return m + '\\times10^{' + Number(e) + '}'; };
    const deg1 = v => C2.fixed(v, 1) + '°';

    // Round RMOEs, as in the homework: whole or half km, and M_0 and ΔM_0 on a corner (0°, 90°,
    // 180° or 270°). corners: almost always an NMC (for boundary-table problems).
    function pickRmoe(a, corners) {
        const s = C2.sizesFor(a);
        const xc = C2.chance(0.25) ? 0 : C2.sign() * C2.halfKm(0.5, s.xc);
        const yc0 = C2.chance(0.15) ? 0 : C2.halfKm(-s.y, s.y);
        const C = C2.chance(corners ? 0.05 : 0.12) ? 0 : C2.halfKm(0.5, s.C);
        const zmax = C2.chance(0.2) ? 0 : C2.halfKm(0.5, s.C);
        const angle = () => 90 * C2.randInt(0, 3);
        return { xc, yc0, C, M0: C > 0 ? angle() : null, zmax, dM0: zmax > 0 ? angle() : null };
    }
    // The given state, rounded the way it is shown.
    const roundState = s => s.map((v, k) => (k < 3 ? Number(v.toFixed(4)) : Number((v * 1000).toFixed(6)) / 1000));

    function nStep(a, n) {
        return { key: 'n', title: 'Mean motion of the target', result: '$n = ' + sci(n) + '$ rad/s',
            caption: 'n sets how fast every angle advances: one turn per target orbit.',
            methods: [{ name: 'Formula', html: calc('n = \\sqrt{\\mu / a^3}', ['\\sqrt{' + M.MU + ' / ' + C2.plain(a, 2) + '^3}'], sci(n) + '\\ \\text{rad/s}') }] };
    }

    /* ---------- forward: state to RMOEs ---------- */
    function forward() {
        const a = C2.pickTargetA();
        const n = M.meanMotion(a);
        const truth = pickRmoe(a, false);
        const s = roundState(M.stateFromRmoe(truth, n, 0));
        const [x0, y0, z0, vx, vy, vz] = s;
        const vms = v => p(v * 1000, 6) + '/1000';
        const drift = M.driftRate(truth, n, a);

        const steps = [nStep(a, n)];
        steps.push({ key: 'xc', title: 'Center height, x<sub>C</sub>', result: '$x_C = ' + C2.texNum(C2.fixed(truth.xc, 3)) + '$ km',
            caption: 'x<sub>C</sub> is the height of the NMC center; above the target it drifts backward.',
            methods: [{ name: 'Formula', html: calc('x_C = 4x_0 + \\frac{2\\dot y_0}{n}', ['4(' + C2.fixed(x0, 4) + ') + \\frac{2(' + C2.fixed(vy * 1000, 6) + ')/1000}{' + sci(n) + '}'], C2.fixed(truth.xc, 3) + '\\ \\text{km}') }] });
        steps.push({ key: 'yc0', title: 'Center along the track, y<sub>C0</sub>', result: '$y_{C0} = ' + C2.texNum(C2.fixed(truth.yc0, 3)) + '$ km',
            caption: 'y<sub>C0</sub> is where the NMC center is along the track at epoch.',
            methods: [{ name: 'Formula', html: calc('y_{C0} = y_0 - \\frac{2\\dot x_0}{n}', [p(y0, 4) + ' - \\frac{2(' + C2.fixed(vx * 1000, 6) + ')/1000}{' + sci(n) + '}'], C2.fixed(truth.yc0, 3) + '\\ \\text{km}') }] });
        steps.push({ key: 'C', title: 'NMC size, C', result: '$C = ' + C2.fixed(truth.C, 3) + '$ km',
            caption: 'C is the radial half-height of the NMC; it is 2C long on each side of its center.',
            methods: [{ name: 'Formula', html: calc('C = \\sqrt{(x_C - x_0)^2 + \\left(\\frac{y_{C0} - y_0}{2}\\right)^2}',
                ['\\sqrt{' + p(truth.xc - x0, 4) + '^2 + ' + p((truth.yc0 - y0) / 2, 4) + '^2}'], C2.fixed(truth.C, 3) + '\\ \\text{km}') +
                (truth.C === 0 ? note('C is 0 (up to the rounding of the givens): there is no NMC.') : '') }] });
        steps.push({ key: 'zmax', title: 'Cross-track size, z<sub>max</sub>', result: '$z_{max} = ' + C2.fixed(truth.zmax, 3) + '$ km',
            caption: 'z<sub>max</sub> is how far chase swings to each side of the target’s plane.',
            methods: [{ name: 'Formula', html: calc('z_{max} = \\sqrt{z_0^2 + (\\dot z_0 / n)^2}',
                ['\\sqrt{' + p(z0, 4) + '^2 + \\left(\\frac{' + vms(vz) + '}{' + sci(n) + '}\\right)^2}'], C2.fixed(truth.zmax, 3) + '\\ \\text{km}') +
                (truth.zmax === 0 ? note('z_max is 0 (up to rounding): chase stays in the target’s plane.') : '') }] });
        if (truth.M0 === null) {
            steps.push({ key: 'M0', title: 'Place on the NMC, M<sub>0</sub>', result: 'undefined', caption: 'With no NMC there is no place on it.',
                methods: [{ name: 'Rule', html: rule('$C = 0$, so $M_0$ is undefined.', '$M_0 = \\text{undefined}$') }] });
        } else {
            const base = Math.acos(Math.max(-1, Math.min(1, (truth.xc - x0) / truth.C))) * M.R2D;
            const flip = vx < 0;
            steps.push({ key: 'M0', title: 'Place on the NMC, M<sub>0</sub>', result: '$M_0 = ' + deg1(truth.M0) + '$',
                caption: 'M<sub>0</sub> is where chase is on the NMC: 0° bottom, 90° front, 180° top, 270° back.',
                methods: [{ name: 'Formula', html: calc('M_0 = \\cos^{-1}\\frac{x_C - x_0}{C}', ['\\cos^{-1}\\frac{' + p(truth.xc - x0, 4) + '}{' + C2.fixed(truth.C, 3) + '}'], deg1(base)) +
                    rule(flip ? '$\\dot x_0 < 0$ (chase is moving down), so $M_0 = 360° - ' + deg1(base) + '$.' : '$\\dot x_0 \\ge 0$, so $M_0$ stays ' + deg1(base) + '.', '$M_0 = ' + deg1(truth.M0) + '$') }] });
        }
        if (truth.dM0 === null) {
            steps.push({ key: 'dM0', title: 'Place in the swing, ΔM<sub>0</sub>', result: 'undefined', caption: 'With no swing there is no place in it.',
                methods: [{ name: 'Rule', html: rule('$z_{max} = 0$, so $\\Delta M_0$ is undefined.', '$\\Delta M_0 = \\text{undefined}$') }] });
        } else {
            const base = Math.asin(Math.max(-1, Math.min(1, z0 / truth.zmax))) * M.R2D;
            const flip = vz < 0;
            const text = flip ? '$\\dot z_0 < 0$ (chase is moving right), so $\\Delta M_0 = 180° - ' + p(base, 1) + '°$.'
                : base < -1e-9 ? '$\\dot z_0 \\ge 0$; a negative angle wraps to $' + deg1(truth.dM0) + '$.' : '$\\dot z_0 \\ge 0$, so $\\Delta M_0$ stays ' + deg1(base) + '.';
            steps.push({ key: 'dM0', title: 'Place in the swing, ΔM<sub>0</sub>', result: '$\\Delta M_0 = ' + deg1(truth.dM0) + '$',
                caption: 'ΔM<sub>0</sub> is where chase is in the swing: 0° +P.C., 90° far left, 180° −P.C., 270° far right.',
                methods: [{ name: 'Formula', html: calc('\\Delta M_0 = \\sin^{-1}\\frac{z_0}{z_{max}}', ['\\sin^{-1}\\frac{' + p(z0, 4) + '}{' + C2.fixed(truth.zmax, 3) + '}'], p(base, 1) + '°') +
                    rule(text, '$\\Delta M_0 = ' + deg1(truth.dM0) + '$') }] });
        }
        steps.push({ key: 'drift', title: 'Drift rate', result: '$' + C2.texNum(C2.fixed(drift.kmPerRev, 3)) + '$ km/rev',
            caption: 'The center drifts along the track at a steady rate set by x<sub>C</sub>.',
            methods: [{ name: 'Per second', html: calc('\\dot y_C = -\\tfrac{3}{2} n x_C', ['-1.5 \\times ' + sci(n) + ' \\times ' + p(truth.xc, 3)], C2.fixed(drift.kmPerSec * 1000, 4) + '\\ \\text{m/s}') },
                { name: 'Per rev', html: calc('\\dot y_C = -3\\pi x_C', ['-3\\pi \\times ' + p(truth.xc, 3)], C2.fixed(drift.kmPerRev, 3) + '\\ \\text{km/rev}') }] });
        steps.push({ key: 'answer', title: 'What the motion looks like', result: '', caption: 'The motion these RMOEs describe, over two revs.',
            methods: [{ name: 'Reading', html: note(C2.reading(truth, n, a)) }] });

        const fields = C2.RMOE_FIELDS().concat([C2.fMs('drift', '\\dot y_C', 'Drift rate'), { key: 'driftRev', tex: '\\dot y_C', name: 'Drift per rev', unit: 'km/rev', tolerance: C2.TOL.km, unitType: 'dist' }]);
        const answers = Object.assign(C2.rmoeAnswers(truth), {
            drift: C2.ansMs(drift.kmPerSec),
            driftRev: { value: drift.kmPerRev, text: C2.fixed(drift.kmPerRev, 3) + ' km/rev' }
        });
        return {
            type: 'forward',
            model: { kind: 'rel', a, n, rmoe: truth, revs: 2, showStart: true, given: s },
            title: '$\\bar\\rho$, $\\dot{\\bar\\rho}$ to RMOEs',
            prompt: prose('The target is in a circular ' + C2.orbitName(a) + ' orbit with $a = ' + C2.plain(a, 2) + '$ km. Chase’s position and velocity in the RIC frame at epoch are given. Find the six RMOEs and the drift rate.'),
            statement: C2.givenState(s),
            overviewCaption: 'Chase (gold triangle) at its given position. The walkthrough adds the NMC it is on.',
            limitsHtml: C2.LIMITS,
            fields, answers, steps
        };
    }

    // The boundary-table steps: chase's position and velocity from RMOEs with M_0 and ΔM_0 at
    // corners (multiples of 90°). s is stateFromRmoe(truth, n, 0).
    function cornerSteps(truth, n, s) {
        const steps = [];
        const corner = C2.cornerName(truth.M0);
        const cornerTeX = {
            bottom: ['x_C - C', 'y_{C0}', '0', '\\dot y_C + 2nC'], front: ['x_C', 'y_{C0} + 2C', 'nC', '\\dot y_C'],
            top: ['x_C + C', 'y_{C0}', '0', '\\dot y_C - 2nC'], back: ['x_C', 'y_{C0} - 2C', '-nC', '\\dot y_C']
        }[corner];
        const ms = v => C2.fixed(v * 1000, 4);
        steps.push({ key: 'M0', title: 'In the plane: the ' + corner, result: 'the ' + corner,
            caption: 'M<sub>0</sub> = ' + truth.M0 + '° puts chase at the ' + corner + ' of the NMC. Read its row of the boundary table.',
            methods: [{ name: 'Boundary table', html: rule('$M_0 = ' + truth.M0 + '°$: chase is at the ' + corner + '.') +
                calc('x_0 = ' + cornerTeX[0], [], C2.fixed(s[0], 3) + '\\ \\text{km}') +
                calc('y_0 = ' + cornerTeX[1], [], C2.fixed(s[1], 3) + '\\ \\text{km}') +
                calc('\\dot x_0 = ' + cornerTeX[2], [], ms(s[3]) + '\\ \\text{m/s}') +
                calc('\\dot y_0 = ' + cornerTeX[3], [], ms(s[4]) + '\\ \\text{m/s}') }] });
        if (truth.dM0 === null) {
            steps.push({ key: 'dM0', title: 'Across the plane: no swing', result: '$z_0 = 0$', caption: 'With z<sub>max</sub> = 0 chase stays in the target’s plane.',
                methods: [{ name: 'Rule', html: rule('$z_{max} = 0$, so $z_0 = 0$ and $\\dot z_0 = 0$.') }] });
        } else {
            const sw = C2.swingName(truth.dM0);
            const k = Math.round(truth.dM0 / 90) % 4;
            const zT = ['0', 'z_{max}', '0', '-z_{max}'][k], vzT = ['n z_{max}', '0', '-n z_{max}', '0'][k];
            steps.push({ key: 'dM0', title: 'Across the plane: ' + sw, result: sw,
                caption: 'ΔM<sub>0</sub> = ' + truth.dM0 + '° puts chase at its ' + sw + '.',
                methods: [{ name: 'Boundary table', html: rule('$\\Delta M_0 = ' + truth.dM0 + '°$: chase is at its ' + sw + '.') +
                    calc('z_0 = ' + zT, [], C2.fixed(s[2], 3) + '\\ \\text{km}') + calc('\\dot z_0 = ' + vzT, [], ms(s[5]) + '\\ \\text{m/s}') }] });
        }
        return steps;
    }

    /* ---------- reverse: RMOEs to state ---------- */
    function reverse() {
        const a = C2.pickTargetA();
        const n = M.meanMotion(a);
        let truth = pickRmoe(a, true);
        if (truth.C === 0) truth = Object.assign(truth, { C: 1, M0: 90 * C2.randInt(0, 3) });
        const s = M.stateFromRmoe(truth, n, 0);
        const yd = -1.5 * n * truth.xc;
        const ms = v => C2.fixed(v * 1000, 4);
        const steps = [nStep(a, n)];
        steps.push({ key: 'drift', title: 'Drift rate', result: '$\\dot y_C = ' + C2.texNum(ms(yd)) + '$ m/s',
            caption: 'The in-track rate at every corner includes the drift.',
            methods: [{ name: 'Formula', html: calc('\\dot y_C = -\\tfrac{3}{2} n x_C', ['-1.5 \\times ' + sci(n) + ' \\times ' + p(truth.xc, 3) + '\\times 1000'], ms(yd) + '\\ \\text{m/s}') }] });
        steps.push(...cornerSteps(truth, n, s));
        steps.push({ key: 'answer', title: 'What the motion looks like', result: '', caption: 'The motion these RMOEs describe, over two revs.',
            methods: [{ name: 'Reading', html: note(C2.reading(truth, n, a)) }] });
        return {
            type: 'reverse',
            model: { kind: 'rel', a, n, rmoe: truth, revs: 2, showStart: false },
            title: 'RMOEs to $\\bar\\rho$, $\\dot{\\bar\\rho}$',
            prompt: prose('The target is in a circular ' + C2.orbitName(a) + ' orbit with $a = ' + C2.plain(a, 2) + '$ km. Chase’s RMOEs at epoch are given. Find its position and velocity in the RIC frame at epoch.'),
            statement: C2.givenRmoe(truth),
            overviewCaption: 'The view adds chase’s motion as the walkthrough goes.',
            limitsHtml: C2.LIMITS.replace(/ Tick.*$/, ''),
            // Two columns, filled row by row: rho bar (x, y, z) on the left, rho bar dot on the right.
            fields: ['x', 'vx', 'y', 'vy', 'z', 'vz'].map(key => C2.STATE_FIELDS().find(f => f.key === key)),
            gridHeads: ['\\bar\\rho', '\\dot{\\bar\\rho}'],
            answers: C2.stateAnswers(s),
            steps
        };
    }


    /* ---------- later: RMOEs and state some time later ----------
     * Given the RMOEs at epoch (chase at a corner, as in reverse) and the picture of the motion,
     * find the RMOEs, the drift rate, and chase's position and velocity 1/4, 1/2, or 1 period later.
     * Every angle moves by the same fraction of 360°, so chase is at a corner again. */
    const LATER = [[0.25, '¼ period', '90°'], [0.5, '½ period', '180°'], [1, '1 period', '360°']];

    // The values the homework labels on its plots, for RMOEs r at epoch: the NMC's top, bottom,
    // front, and back (from the left), the swing's two sides (from behind), and chase's place.
    function plotReadings(r, n) {
        const s = M.stateFromRmoe(r, n, 0);
        return {
            top: r.xc + r.C, bottom: r.xc - r.C, front: r.yc0 + 2 * r.C, back: r.yc0 - 2 * r.C,
            left: r.zmax, right: -r.zmax, x: s[0], y: s[1], z: s[2],
            // Which way chase moves across the target's plane (only matters at a plane crossing).
            zDir: Math.abs(s[5]) < 1e-12 ? 0 : Math.sign(s[5])
        };
    }
    function plotGiven(r, n) {
        const g = plotReadings(r, n);
        const k = v => C2.texNum(C2.plain(Math.abs(v) < 1e-9 ? 0 : v, 3));
        const item = html => '<div class="given-item given-wide">' + prose(html) + '</div>';
        const zText = r.zmax > 0
            ? 'chase swings between $z = ' + k(g.left) + '$ km (left) and $z = ' + k(g.right) + '$ km (right)'
            : 'chase stays in the target’s plane, $z = 0$';
        const zNow = r.zmax > 0 ? ', $z = ' + k(g.z) + '$ km' + (g.zDir > 0 ? ', moving left' : g.zDir < 0 ? ', moving right' : '') : '';
        return item('<b>From the left</b> (the NMC at epoch): top $x = ' + k(g.top) + '$ km, bottom $x = ' + k(g.bottom) + '$ km, front $y = ' + k(g.front) + '$ km, back $y = ' + k(g.back) + '$ km.') +
            item('<b>From behind:</b> ' + zText + '.') +
            item('<b>Chase at epoch:</b> $x = ' + k(g.x) + '$ km, $y = ' + k(g.y) + '$ km' + zNow + '.');
    }
    // The first step of a From Plots problem: the RMOEs at epoch, read off the plots.
    function readStep(r, n) {
        const g = plotReadings(r, n);
        const q = v => p(v, 3);
        const corner = C2.cornerName(r.M0);
        const sw = r.zmax > 0 ? C2.swingName(r.dM0) : null;
        return { key: 'read', title: 'Read the RMOEs off the plots', result: 'RMOEs at epoch',
            caption: 'The NMC’s middle is its center, its height is 2C, and chase’s place on it gives M<sub>0</sub>.',
            methods: [{ name: 'Read', html:
                calc('x_C = \frac{x_{top} + x_{bottom}}{2}', ['\frac{' + q(g.top) + ' + ' + q(g.bottom) + '}{2}'], C2.fixed(r.xc, 3) + '\ \text{km}') +
                calc('C = \frac{x_{top} - x_{bottom}}{2}', ['\frac{' + q(g.top) + ' - ' + q(g.bottom) + '}{2}'], C2.fixed(r.C, 3) + '\ \text{km}') +
                calc('y_{C0} = \frac{y_{front} + y_{back}}{2}', ['\frac{' + q(g.front) + ' + ' + q(g.back) + '}{2}'], C2.fixed(r.yc0, 3) + '\ \text{km}') +
                rule('Chase is at the ' + corner + ' of the NMC (0° bottom, 90° front, 180° top, 270° back).', '$M_0 = ' + C2.fixed(r.M0, 0) + '°$') +
                (r.zmax > 0
                    ? calc('z_{max} = z_{left}', [], C2.fixed(r.zmax, 3) + '\ \text{km}') +
                      rule('Chase is at its ' + sw + ' (0° +P.C. moving left, 90° far left, 180° −P.C. moving right, 270° far right).', '$\Delta M_0 = ' + C2.fixed(r.dM0, 0) + '°$')
                    : rule('No swing: $z_{max} = 0$ and $\Delta M_0$ is undefined.')) }] };
    }

    function later(fromPlots) {
        const a = fromPlots ? M.GEO_A : C2.pickTargetA();
        const n = M.meanMotion(a);
        let truth = pickRmoe(a, true);
        if (truth.C === 0) truth = Object.assign(truth, { C: 1, M0: 90 * C2.randInt(0, 3) });
        const [frac, fracText, turnText] = C2.pick(LATER);
        const t = frac * 2 * Math.PI / n;
        // The angles land on corners again; round off the floating-point dust.
        const r = M.rmoeAt(truth, n, t);
        ['M0', 'dM0'].forEach(k => { if (r[k] !== null) r[k] = Math.round(r[k]) % 360; });
        const s = M.stateFromRmoe(r, n, 0);
        const drift = M.driftRate(truth, n, a);
        const ms = v => C2.fixed(v * 1000, 4);
        const angleAfter = v => (v === null ? 'undefined' : C2.fixed(v, 0) + '°');

        const steps = fromPlots ? [readStep(truth, n), nStep(a, n)] : [nStep(a, n)];
        steps.push({ key: 'drift', title: 'Drift rate', result: '$' + C2.texNum(C2.fixed(drift.kmPerRev, 3)) + '$ km/rev',
            caption: 'x<sub>C</sub>, C, and z<sub>max</sub> do not change in natural motion; the center drifts at this rate.',
            methods: [{ name: 'Per second', html: calc('\\dot y_C = -\\tfrac{3}{2} n x_C', ['-1.5 \\times ' + sci(n) + ' \\times ' + p(truth.xc, 3) + '\\times 1000'], ms(drift.kmPerSec) + '\\ \\text{m/s}') },
                { name: 'Per rev', html: calc('\\dot y_C = -3\\pi x_C', ['-3\\pi \\times ' + p(truth.xc, 3)], C2.fixed(drift.kmPerRev, 3) + '\\ \\text{km/rev}') }] });
        steps.push({ key: 'advance', title: 'The RMOEs ' + fracText + ' later', result: '$y_{C0} = ' + C2.texNum(C2.fixed(r.yc0, 3)) + '$ km',
            caption: 'In ' + fracText + ' the angles turn ' + turnText + ' and the center drifts ' + C2.plain(frac, 2) + ' rev’s worth.',
            methods: [{ name: 'Advance', html:
                rule('$x_C$, $C$, and $z_{max}$ stay the same: $x_C = ' + C2.texNum(C2.fixed(r.xc, 3)) + '$ km, $C = ' + C2.fixed(r.C, 3) + '$ km, $z_{max} = ' + C2.fixed(r.zmax, 3) + '$ km.') +
                calc('y_{C0} = y_{C0} + \\dot y_C\\, t', [p(truth.yc0, 3) + ' + ' + p(drift.kmPerRev, 3) + ' \\times ' + C2.plain(frac, 2)], C2.fixed(r.yc0, 3) + '\\ \\text{km}') +
                calc('M_0 = M_0 + ' + turnText.replace('°', '°'), [C2.fixed(truth.M0, 0) + '° + ' + turnText], angleAfter(r.M0)) +
                (truth.dM0 === null ? rule('$z_{max} = 0$, so $\\Delta M_0$ stays undefined.')
                    : calc('\\Delta M_0 = \\Delta M_0 + ' + turnText, [C2.fixed(truth.dM0, 0) + '° + ' + turnText], angleAfter(r.dM0))) }] });
        steps.push(...cornerSteps(r, n, s));
        steps.push({ key: 'answer', title: 'Where chase is now', result: '', caption: 'The motion over two revs; chase moves on from epoch.',
            methods: [{ name: 'Reading', html: note(C2.reading(r, n, a)) }] });

        const fields = C2.RMOE_FIELDS().concat([
            { key: 'driftRev', tex: '\\dot y_C', name: 'Drift per rev', unit: 'km/rev', tolerance: C2.TOL.km, unitType: 'dist' },
            C2.fMs('drift', '\\dot y_C', 'Drift rate')
        ]).concat(['x', 'vx', 'y', 'vy', 'z', 'vz'].map(key => C2.STATE_FIELDS().find(f => f.key === key)));
        const answers = Object.assign(C2.rmoeAnswers(r), C2.stateAnswers(s), {
            drift: C2.ansMs(drift.kmPerSec),
            driftRev: { value: drift.kmPerRev, text: C2.fixed(drift.kmPerRev, 3) + ' km/rev' }
        });
        return {
            type: fromPlots ? 'plots' : 'later',
            model: { kind: 'rel', a, n, rmoe: truth, revs: 2, showStart: true, before: truth },
            title: 'RMOE Propagation',
            prompt: fromPlots
                ? prose('The target is geostationary ($a = ' + C2.plain(a, 2) + '$ km). The plots show chase’s natural motion from the left and from behind, with chase at epoch; their labeled values are listed below. ' +
                    'Determine the RMOEs, the drift rate, and chase’s position and velocity in the RIC frame <b>' + fracText + ' later</b>.')
                : prose('The target is in a circular ' + C2.orbitName(a) + ' orbit with $a = ' + C2.plain(a, 2) + '$ km. Chase’s RMOEs at epoch are given, and the view shows its natural motion. ' +
                    'Find the RMOEs, the drift rate, and chase’s position and velocity in the RIC frame <b>' + fracText + ' later</b>.'),
            statement: fromPlots ? plotGiven(truth, n) : C2.givenRmoe(truth),
            // From Plots: the view is part of the problem, so Test mode shows it too.
            viewIsGiven: Boolean(fromPlots),
            overviewCaption: fromPlots ? 'The given plots: chase (gold triangle) at epoch, on its natural motion (faint).' : 'Chase (gold triangle) at epoch, on its natural motion (faint).',
            limitsHtml: C2.LIMITS,
            fields, answers, steps, later: frac, epochRmoe: truth
        };
    }

    function generate(type) {
        if (type === 'later') return later(false);
        if (type === 'plots') return later(true);
        if (type === 'forward') return forward();
        if (type === 'reverse') return reverse();
        return C2.chance(0.6) ? forward() : reverse();
    }

    global.Test2RmoeProblems = { generate, grade: C2.grade, pickRmoe, roundState, plotReadings };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.Test2RmoeProblems;
