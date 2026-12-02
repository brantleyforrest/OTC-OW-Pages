// Reuse tool-local composition for an immutable constant profile. Unlike the old global
// section registry, each tool explicitly imports its own model and dependencies.
import {getActiveProfile} from './settings.mjs';
export function perProfile(factory){
 const cache=new WeakMap();
 return (profile=getActiveProfile())=>{
  if(!cache.has(profile)) cache.set(profile,factory(profile));
  return cache.get(profile);
 };
}
