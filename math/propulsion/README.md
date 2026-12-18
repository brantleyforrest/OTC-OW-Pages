# Propulsion — mathematical subsystem

Use the stable public API at [`math/index.mjs`](../index.mjs). Internal dependencies use explicit module imports.

## Modules

- [propulsion.mjs](propulsion.README.md): Ideal rocket equation and thrust estimates.

Each module guide defines public functions, inputs and outputs, units, assumptions, dependencies, equation references and verification. See [MATHEMATICS.md](../../MATHEMATICS.md) for the governing equations.

## Verification

- `tests/maneuvers.test.js`
- `tests/consolidation.test.js`

The native API is authoritative. The fixed-ignition-mass course approximation is explicitly distinct from the changing-mass constant-thrust estimate.
