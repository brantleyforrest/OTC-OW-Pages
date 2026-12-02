[Previous chapter](chapter-13.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-15.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 14. Spacecraft propulsion and maneuver feasibility

The previous sections calculate the required change in velocity. Propulsion determines whether the spacecraft can supply it. For an ideal rocket in free space, conservation of momentum gives $`m\,dv=-v_e\,dm`$, where m is the instantaneous mass (kg), and $`v_e`$ is the effective exhaust speed (m/s). For constant exhaust speed, integration from initial mass to final mass gives the rocket equation. Specific impulse $`I_{sp}`$ is measured in seconds and reference gravity $`g_0`$ in m/s²; their product is the effective exhaust speed. Divide by 1000 to express the resulting velocity increment in km/s. The equation describes ideal thrust capability, excluding gravity and steering losses during finite burns.

<!-- @eq PRP-001 -->
```math
\Delta V=\frac{I_{sp}g_0}{1000}\ln\left(\frac{m_0}{m_f}\right) \tag{157}
```

**Implementation Reference — PRP-001, Equation (157).** `math/propulsion/propulsion.mjs::rocketDeltaV` (lines 4–9). Requires positive mass, specific impulse and reference gravity, with final mass no greater than initial mass. Uses a stable logarithm near equal masses. **Status:** Confirmed Correct (stated mathematical and test scope). Related course formula: `study/test-1-practice/test-1-propulsion-problems.js::availableDv` (lines 342–358), with delta-v in m/s.

To estimate the propellant required for a commanded impulse, rearrange the rocket equation for final mass. The propellant used is the difference between initial and final mass. A spacecraft cannot consume its dry mass $`m_d`$ (kg). The available ideal delta-v is the rocket equation evaluated at dry mass.

<!-- @eq PRP-002 -->
```math
m_f=m_0e^{-1000\Delta V/(I_{sp}g_0)},\quad m_{used}=m_0-m_f,\quad \Delta V\leq\frac{I_{sp}g_0}{1000}\ln(m_0/m_d) \tag{158}
```

**Implementation Reference — PRP-002, Equation (158).** `math/propulsion/propulsion.mjs::impulsePropellant` (lines 10–17). Returns estimated final mass, propellant used and feasibility. An infeasible result is not executed by the sequence service. Evaluates small mass changes with expm1 to reduce cancellation. **Status:** Confirmed Correct (stated mathematical and test scope). Related course formula: `study/test-1-practice/test-1-propulsion-problems.js::propellantBudget` (lines 388–407), with delta-v in m/s.

If thrust F (newtons) and specific impulse are constant, the magnitude of the mass-flow rate is thrust divided by effective exhaust speed. The estimated burn time equals propellant consumed divided by this rate. Acceleration increases as the spacecraft becomes lighter. The initial and final thrust accelerations below are in km/s².

<!-- @eq PRP-003 -->
```math
\dot m_{used}=\frac{F}{I_{sp}g_0},\quad t_b=\frac{m_0-m_f}{\dot m_{used}},\quad a_0=\frac{F}{1000m_0},\quad a_f=\frac{F}{1000m_f} \tag{159}
```

**Implementation Reference — PRP-003, Equation (159).** `math/propulsion/propulsion.mjs::constantThrustEstimate` (lines 18–23). Estimates mass flow (kg/s), duration (s) and endpoint acceleration magnitudes. This is not integration of a finite thrust trajectory. **Status:** Confirmed Correct (stated mathematical and test scope).

Propellant accounting treats each impulse as instantaneous with constant specific impulse. The area-to-mass update in Equation (145) accounts for the changed mass during subsequent coasts if required by the force model. The rocket equation and estimated duration do not account for minimum impulse bit, attitude slew, engine throttling, thrust limits during a specified time window, or losses in a real trajectory.

[Previous chapter](chapter-13.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-15.md)
