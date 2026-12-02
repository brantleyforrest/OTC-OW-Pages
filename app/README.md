# Application infrastructure


| File in `app/` | Responsibility |
|---|---|
| `settings.mjs` | Selected profile, propagator/force settings, persistence and listeners |
| `model-inputs.mjs` | Explicit imported collection of catalog and preferences for application model composition |
| `profile-cache.mjs` | Memoizes models per immutable profile |
| `load-page.mjs` | Loads existing presentation assets and native page entry points in required order |
| `orbit-units.mjs` | Canonical operations adapted to display units and typed-array conventions |
| `time-display.mjs` | Dates and angle formats needed by visualizations |
| `orbit-display.mjs` | Degree-based orbital-element inputs and output names |
| `two-body-display.mjs` | Existing display contract for canonical Kepler solutions |
| `force-inputs.mjs` | Constructs force configurations from settings and profiles |
| `cowell-service.mjs` | Prepared canonical Cowell stepper; application stop/return contracts |
| `trajectory.mjs` | Page trajectory sampling, caching, epoch and termination policy |
| `cw-display.mjs` | CW/RMOE degree conventions and display formats |
| `relative-trajectory.mjs` | Simultaneous trajectory requests and relative state composition |
| `relative-display.mjs` | Relative display conventions, editor candidates and model selection |

These are not interchangeable with the mathematical public API. Some existing service policies and course-specific approximations remain to be scientifically reconciled. Do not add competing general-purpose formulas here. Convert reusable scientific logic to a canonical function, verify independently, and trace it before replacing any remaining application-specific calculations.


See [architecture](../ARCHITECTURE.md). The scientific library must not import application modules.

`tool-capabilities.mjs` defines the engineering options for each standalone tool. `settings.mjs` distinguishes persisted requested choices from effective page-scoped choices. Unsupported edits and shared-link options cannot enable incompatible mathematical models; inactive choices are retained for compatible tools. Educational problem generation reads its own model and constants, not this settings store.
