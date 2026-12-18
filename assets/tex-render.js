// tex-render.js (window.PracticeMath): turns TeX into page markup for the practice problems and
// the tools' worked math, using KaTeX. If KaTeX could not be
// loaded, each expression is shown as its TeX source, so that the numbers can still be read.
(function (global) {
    'use strict';

    const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Numbers are formatted for reading. TeX needs braces around a thousands comma, an ordinary
    // hyphen for a minus sign, and \circ for degrees.
    const toTex = (source) => source
        .replace(/−/g, '-')
        .replace(/(\d),(?=\d{3})/g, '$1{,}')
        .replace(/°/g, '^\\circ');

    function math(source) {
        const tex = toTex(source);
        if (!global.katex) return `<code class="tex-source">${escapeHtml(tex)}</code>`;
        return global.katex.renderToString(tex, { throwOnError: false });
    }

    // Text with math between dollar signs. The text may contain markup such as <b>.
    const prose = (text) => text.split('$').map((part, index) => (index % 2 ? math(part) : part)).join('');

    const column = (parts) => `\\begin{bmatrix}${parts.join('\\\\')}\\end{bmatrix}`;

    // One worked calculation: the symbols, any lines of substituted numbers, and the result.
    function calc(symbols, lines, result) {
        const row = (className, tex) => `<div class="${className}">${math(tex)}</div>`;
        const body = lines.map((line) => row('calc-line', `= ${line}`)).join('');
        const end = result ? row('calc-line calc-result', `= ${result}`) : '';
        return `<div class="calc">${row('calc-sym', symbols)}${body}${end}</div>`;
    }

    const note = (text) => `<p class="step-note">${prose(text)}</p>`;

    // A sentence of reasoning, with an optional conclusion below it.
    function rule(text, result) {
        const end = result ? `<div class="calc-line calc-result">${prose(result)}</div>` : '';
        return `<div class="calc"><div class="calc-sym">${prose(text)}</div>${end}</div>`;
    }

    /* ---------- Equations that fit their column ----------
     * An equation cannot wrap inside a fraction, so on a narrow screen a long line would run out of
     * its box. fitLines makes such a line smaller, down to MIN_SCALE; past that the line scrolls. */
    const FIT = '.calc-sym, .calc-line, .eq-num, .match-body, .hohmann-table-wrap';
    const MIN_SCALE = 0.7;
    function fitLines() {
        const lines = [...document.querySelectorAll(FIT)].filter((el) => el.clientWidth > 0);
        // All the writes, then all the reads, then the writes again: one layout pass, not one per line.
        lines.forEach((el) => { if (el.style.fontSize) el.style.fontSize = ''; });
        const scaled = lines.map((el) => {
            if (el.scrollWidth <= el.clientWidth) return null;
            const style = getComputedStyle(el), pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
            const scale = (el.clientWidth - pad - 1) / (el.scrollWidth - pad);
            return parseFloat(style.fontSize) * Math.max(MIN_SCALE, scale) + 'px';
        });
        lines.forEach((el, k) => { if (scaled[k]) el.style.fontSize = scaled[k]; });
    }
    if (typeof document !== 'undefined' && typeof MutationObserver === 'function' && typeof requestAnimationFrame === 'function' && document.body) {
        let queued = false;
        const queue = () => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => { queued = false; fitLines(); });
        };
        // New equations, and steps or panels that open. fitLines only sets style, so it never sets this off.
        new MutationObserver((changes) => {
            if (changes.some((c) => c.target.nodeType === 1 && !c.target.closest('.tool-canvas-box'))) queue();
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
        window.addEventListener('resize', queue);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);
        queue();
    }

    global.PracticeMath = { math, prose, column, calc, note, rule, fitLines };
})(window);
