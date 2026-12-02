# Inertial Rendezvous

Analytical impulsive rendezvous planning and trajectory display.

`index.html` defines the existing presentation and loads the native controller. 
- `inertial-rendezvous-math.js`: tool-specific scientific composition using the canonical engine.
- `inertial-rendezvous-scene.js`: scene rendering.
- `inertial-rendezvous.js`: controller, interaction and rendering.

See `math/index.mjs` and the subsystem guides for reusable equations; `app/` supplies explicit preferences and display conventions. No global mathematical interface.

Traced relationships: MAN-008 (138), MAN-009 (139), MAN-010 (140), MAN-011 (141), MAN-012 (142). See the root manuscript and traceability matrix.
