# Orbital Maneuvers

Ideal impulsive transfers and plane changes. Both the analytical plan and animation use Keplerian two-body motion only. OTC and WGS-84 constant profiles remain selectable; Cowell, integrator and perturbation controls are unavailable. This is not a perturbed transfer or targeting tool.

`index.html` defines the existing presentation and loads the native controller. 
- `orbital-maneuvers-math.js`: tool-specific scientific composition using the canonical engine.
- `orbital-maneuvers-scene.js`: scene rendering.
- `orbital-maneuvers.js`: controller, interaction and rendering.

See `math/index.mjs` and the subsystem guides for reusable equations; `app/` supplies explicit preferences and display conventions. No global mathematical interface.

Traced relationships: MAN-007 (137), MAN-008 (138), MAN-009 (139), MAN-016 (146). See the root manuscript and traceability matrix.
