// Shared inputs for existing application calculations. Scientific data comes from the catalog;
// preferences and defaults come from settings. No registration or ambient mathematical state.
import {constants} from '../math/foundations/constants/profiles.mjs';
import {TABLEAUS,validateTableau} from '../math/propagation/integrators.mjs';
import * as preferences from './settings.mjs';
export const modelInputs=Object.freeze({...constants,...preferences,SOLVERS:TABLEAUS,validateTableau,active:preferences.getActiveProfile});
