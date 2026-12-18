# Relative Motion — mathematical subsystem

Use the stable public API at [`math/index.mjs`](../index.mjs). Internal dependencies use explicit module imports.

## Modules

- [cw.mjs](cw.README.md): CW state transition and targeting.
- [exact.mjs](exact.README.md): Simultaneous nonlinear relative states.
- [rmoe.mjs](rmoe.README.md): Relative motion elements and course mapping.
- [maneuvers.mjs](maneuvers.README.md): Relative maneuver design and execution.

Each module guide defines public functions, inputs and outputs, units, assumptions, dependencies, equation references and verification. See [MATHEMATICS.md](../../MATHEMATICS.md) for the governing equations.

## Verification

- `tests/nmc-targeting.test.js`
- `tests/relative-dynamics.test.js`

Classic `.js` files, where present, are existing compatibility implementations and remain active until the production migration is verified.

