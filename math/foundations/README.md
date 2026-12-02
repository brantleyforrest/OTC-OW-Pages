# Foundations — mathematical subsystem

Use the stable public API at [`math/index.mjs`](../index.mjs). Internal dependencies use explicit module imports.

## Modules

- [vectors.mjs](vectors.README.md): Vector, matrix and angle operations.
- [numerics.mjs](numerics.README.md): Root solving, interpolation and linear systems.
- [profiles.mjs](constants/profiles.README.md): Frozen constant profiles and gravitational parameter validation.

Each module guide defines public functions, inputs and outputs, units, assumptions, dependencies, equation references and verification. See [MATHEMATICS.md](../../MATHEMATICS.md) for the governing equations.

## Verification

- `tests/foundations.test.js`

Classic `.js` files, where present, are existing compatibility implementations and remain active until the production migration is verified.
