/* Loads third-party libraries from vendor/. Release acceptance requires pinned Three.js
 * and its MIT license alongside KaTeX and fonts. The CDN is a missing-file recovery
 * fallback only; offline acceptance rejects any external request. See vendor/three-pin.json.
 *
 *   const THREE = await Vendor.three();   // ES module, local first
 *   Vendor.script('katex').then(...);     // classic script, local first
 */
(function (global) {
    'use strict';

    // vendor/ sits next to assets/, so resolve it from this file's own URL.
    const self = document.currentScript && document.currentScript.src;
    const VENDOR = new URL('../vendor/', self || global.location.href).href;

    const LIBS = {
        three: {
            local: VENDOR + 'three/three.module.min.js',
            cdn: 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'
        },
        katex: {
            local: VENDOR + 'katex/katex.min.js'
        }
    };

    const modules = {};
    function importModule(name) {
        const lib = LIBS[name];
        if (!modules[name]) {
            modules[name] = import(lib.local).catch(function () { return import(lib.cdn); });
        }
        return modules[name];
    }

    function addScript(src, integrity) {
        return new Promise(function (resolve, reject) {
            const s = document.createElement('script');
            if (integrity) { s.integrity = integrity; s.crossOrigin = 'anonymous'; }
            s.src = src;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    // Always resolves, so pages carry on (with their plain-text fallbacks) if a file is missing.
    const scripts = {};
    function script(name) {
        const lib = LIBS[name];
        if (!scripts[name]) {
            let loading = addScript(lib.local);
            if (lib.cdn) loading = loading.catch(function () { return addScript(lib.cdn, lib.integrity); });
            scripts[name] = loading.catch(function () { console.warn('Could not load ' + name + '.'); });
        }
        return scripts[name];
    }

    global.Vendor = {
        three: function () { return importModule('three'); },
        importModule: importModule,
        script: script
    };
})(window);
