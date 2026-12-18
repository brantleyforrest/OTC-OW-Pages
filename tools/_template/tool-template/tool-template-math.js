// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';

export function createToolTemplateModel(C, OC){
    const MU = C.mu;
    // Period of a circular orbit of radius r km, s.
    const circularPeriod = (r) => API.ellipsePeriod(r,MU);
    return { circularPeriod };
}
export const getToolTemplateModel=perProfile(C=>createToolTemplateModel(C,modelInputs));

