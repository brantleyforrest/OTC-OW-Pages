# Settings and scientific assumptions

Application preferences live in `app/settings.mjs`; `app/tool-capabilities.mjs` defines the effective model and permitted edits for each route. The canonical engine receives explicit parameters and has no active global profile. OTC and WGS-84 are physical-constant profiles, not educational-model selectors. Kepler-only tools cannot activate Cowell, and CW relative motion excludes numerical perturbations. The standalone engineering tools and educational model contexts remain independent. See the supported-model table in [Architecture](../ARCHITECTURE.md).
