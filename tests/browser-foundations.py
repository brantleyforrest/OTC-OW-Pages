#!/usr/bin/env python3
"""Real-browser isolated native-module smoke test (not website/loader acceptance).
Loads source via in-memory Blob URLs on an empty document; no local HTTP required.
"""
import argparse, json, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--chromium',default=shutil.which('chromium'));args=ap.parse_args()
    registry=json.loads((ROOT/'docs/module-registry.json').read_text(encoding='utf-8'))
    source={k:(ROOT/k).read_text(encoding='utf-8') for k in [*(m['path'] for m in registry['modules']),registry['entryPoint'],*(p.relative_to(ROOT).as_posix() for p in (ROOT/'app').glob('*.mjs')),*(p.relative_to(ROOT).as_posix() for p in (ROOT/'tools').rglob('*-math.js'))]}
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox']);page=browser.new_page()
        try:
            result=page.evaluate(r'''async source=>{
                const urls=[]; const blob=s=>{const u=URL.createObjectURL(new Blob([s],{type:'text/javascript'}));urls.push(u);return u;};
                try{
                    const paths={},active=new Set();
                    function resolve(base,relative){const parts=base.split('/').slice(0,-1);for(const p of relative.split('/')){if(p==='..')parts.pop();else if(p!=='.')parts.push(p);}return parts.join('/');}
                    function moduleUrl(key){if(paths[key])return paths[key];if(active.has(key))throw Error('Dependency cycle: '+key);if(!Object.hasOwn(source,key))throw Error('Unknown module: '+key);active.add(key);const src=source[key].replace(/\bfrom\s*(['"])([^'"]+)\1/g,(_,quote,relative)=>'from '+JSON.stringify(moduleUrl(resolve(key,relative))));const url=blob(src);paths[key]=url;active.delete(key);return url;}
                    const index=moduleUrl('math/index.mjs');
                    const m=await import(index);const settings=await import(moduleUrl('app/settings.mjs'));const toolFiles=Object.keys(source).filter(x=>x.endsWith('-math.js'));for(const f of toolFiles)await import(moduleUrl(f));const solar=await import(moduleUrl('tools/frames-and-time/solar-sidereal-day/solar-sidereal-day-math.js'));settings.Settings.set({constants:'wgs84'});if(settings.getActiveProfile().id!=='wgs84')throw Error('profile selection');if(Math.abs(solar.getEarthRotationModel().SIDEREAL_DAY-86400*365.2422/366.2422)>1e-8)throw Error('solar period');const service=m.createPropagationService({r:[7000,0,0],v:[0,8,0],t:10},{mu:398600.4418,epoch:0,method:"cowell"});const sampled=service.stateAt(1810);const backward=service.stateAt(-100);const cn=m.circularMeanMotion(7000,398600.4418),cws=m.createCwMotionService({r:[7000,0,0],v:[0,7000*cn,0]},[1,2,3,.001,.002,.003],{mu:398600.4418,epoch:0}).stateAt(300);const rel=m.createRelativeMotionService({r:[7000,0,0],v:[0,7000*cn,0]},{r:[7001,2,3],v:[-.001,7000*cn+.002,.003]},{mu:398600.4418,epoch:0}).stateAt(0,{axes:"curvilinear"});const burn=m.applyImpulse({r:[7000,0,0],v:[0,8,0]},[0,4,0],398600.4418);const plan=m.forcedCwCircle(5,8,4000,cn);const nmc=m.planNmcChangeAtPhase([-5,0,0,0,10*cn,0],cn,Math.PI/2,{C:7},{count:3});const hop=m.planVBarHop([0,-5,0,0,0,0],5,cn,Math.PI/cn);const celestial=m.sunEarthMoonGeometry('2000-01-01T12:00:00Z',{muEarth:398600.4418});const sso=m.sunSynchronousInclination(7000,0,m.getProfile('wgs84'));const track=m.sampleGroundTrack({r:[7000,0,0],v:[0,8,0]},[0,100],{mu:398600.4418,epoch:0});return {toolModules:toolFiles.length,celestial,sso,track,nmc,hop,burnKind:burn.after.kind,periodicPlanStatus:plan.status,cycleError:plan.closureError,cws,rel,sampled,backward,cache:service.cacheInfo(),dot:m.dot([1,2,3],[4,5,6]),cross:m.cross([1,0,0],[0,1,0]),root:m.solveBracketed(x=>x*x-2,0,2),otc:m.getProfile('otc').mu,wgs84:m.getProfile('wgs84').mu,hyperbolic:m.elementsFromState([7000,0,0],[0,12,0],398600.4418).kind,gmst:m.earthRotation('2000-01-01T12:00:00Z').theta,ric:m.ricFrame([7000,0,0],[0,7,0],[-.008,0,.00001]).omega,kepler:m.propagateElliptical([7000,0,0],[0,8,0],1800,398600.4418).r,universal:m.propagateUniversal([7000,0,0],[0,8,0],1800,398600.4418).r,rk4:m.propagateCowell([7000,0,0],[0,8,0],1800,{mu:398600.4418,epoch:0,solver:'RK4'}),pd78:m.propagateCowell([7000,0,0],[0,8,0],1800,{mu:398600.4418,epoch:0,solver:'PD78'}),globalsAbsent:!globalThis.OrbitMath&&!globalThis.OrbitConstants};
                }finally{urls.forEach(u=>URL.revokeObjectURL(u));}
            }''',source)
            assert result['toolModules']==12
            assert result['celestial']['phase']['illuminatedFraction']>=0 and result['celestial']['phase']['illuminatedFraction']<=1
            assert result['sso']['status']=='ok' and result['track']['status']=='ok' and len(result['track']['samples'])==2
            assert result['nmc']['status']=='planned' and abs(result['nmc']['afterRmoe']['C']-7)<1e-10
            assert result['hop']['status']=='planned' and result['hop']['constrained'] and result['hop']['error']<1e-8
            assert result['burnKind']=='hyperbolic' and result['periodicPlanStatus']=='planned' and result['cycleError']<1e-10
            assert result['dot']==32 and result['cross']==[0,0,1]
            assert result['root']['converged'] and abs(result['root']['root']-2**.5)<1e-12
            assert result['otc']==398600.44 and result['wgs84']==398600.4418 and result['globalsAbsent']
            assert result['hyperbolic']=='hyperbolic' and abs(result['gmst']-4.894961212735793)<1e-12 and abs(result['ric'][0]-.00001/7)<1e-15
            assert abs(result['kepler'][0]+2128.835114312539)<1e-6 and abs(result['universal'][0]-result['kepler'][0])<1e-6
            assert abs(result['rk4']['r'][0]-result['kepler'][0])<1e-6 and abs(result['pd78']['r'][0]-result['kepler'][0])<1e-6
            assert result['sampled']['status']=='ok' and result['sampled']['t']==1810 and abs(result['sampled']['r'][0]-result['kepler'][0])<1e-6
            assert result['backward']['status']=='ok' and result['backward']['t']==-100 and result['cache']['forwardNodes']>1 and result['cache']['backwardNodes']>1
            assert result['cws']['status']=='ok' and result['cws']['model']=='cw' and result['rel']['status']=='ok' and abs(result['rel']['rect'][0]-1)<1e-12
            print(json.dumps({'chromium':browser.version,'isolatedNativeModule':'PASS','result':result},indent=2))
        finally: browser.close()
if __name__=='__main__':main()
