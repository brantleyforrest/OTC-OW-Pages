# Celestial — mathematical subsystem

Use the stable public API at [`math/index.mjs`](../index.mjs). Internal dependencies use explicit module imports.

## Modules

- [celestial.mjs](celestial.README.md): Solar/lunar geometry, mean periods and position-provider interface.

Each module guide defines public functions, inputs and outputs, units, assumptions, dependencies, equation references and verification. See [MATHEMATICS.md](../../MATHEMATICS.md) for the governing equations.

## Verification

- `tests/supplementary.test.js`

Classic `.js` files, where present, are existing compatibility implementations and remain active until the production migration is verified.

