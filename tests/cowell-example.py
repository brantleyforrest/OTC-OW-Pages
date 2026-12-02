#!/usr/bin/env python3
"""Verify the common report example's stage arithmetic with 60-digit numbers.
Input tableau fractions come from the original solvers.js (not production arithmetic).
The JS accepted/rejected step schedule is measured, then replayed independently.
The physical final state is compared with an independently solved ellipse.
"""
import json, re, subprocess, ast
from pathlib import Path
import mpmath as mp
mp.mp.dps=60
root=Path(__file__).resolve().parents[1]
source=(root/'math/propagation/solvers.js').read_text()
def table(name):
    text=source.split('        '+name+': {',1)[1].split('\n        }',1)[0]
    def get(key):
        start=text.index(key+': [')+len(key)+2; depth=0
        for i in range(start,len(text)):
            if text[i]=='[':depth+=1
            elif text[i]==']':
                depth-=1
                if not depth:break
        body=text[start:i+1]
        tree=ast.parse(body.strip(),mode='eval').body
        def read(node):
            if isinstance(node,ast.List):return [read(n) for n in node.elts]
            if isinstance(node,ast.Constant) and isinstance(node.value,int):return mp.mpf(node.value)
            if isinstance(node,ast.UnaryOp) and isinstance(node.op,ast.USub):return -read(node.operand)
            if isinstance(node,ast.BinOp) and isinstance(node.op,ast.Div):return read(node.left)/read(node.right)
            raise ValueError('Unexpected coefficient syntax')
        return read(tree)
    return get('a'),get('b'),get('bHat') if name=='PD78' else None
mu=mp.mpf('398600.4418');r0=[mp.mpf(7000),0,0];v0=[0,mp.mpf(8),0]
a=-mu/(2*(mp.mpf(32)-mu/7000));e=7000*64/mu-1;n=mp.sqrt(mu/a**3);E=mp.findroot(lambda E:E-e*mp.sin(E)-1800*n,1.6);b=a*mp.sqrt(1-e*e);rate=n/(1-e*mp.cos(E));truth=[a*(mp.cos(E)-e),b*mp.sin(E),0,-a*mp.sin(E)*rate,b*mp.cos(E)*rate,0]
def rhs(y):
    R=mp.sqrt(sum(x*x for x in y[:3]));return y[3:]+[-mu*x/R**3 for x in y[:3]]
def step(y,h,A,B,Bhat):
    k=[]
    for row in A:k.append(rhs([x+h*sum(w*k[j][i] for j,w in enumerate(row)) for i,x in enumerate(y)]))
    out=[x+h*sum(w*k[j][i] for j,w in enumerate(B)) for i,x in enumerate(y)]
    error=None if Bhat is None else [h*sum((w-Bhat[j])*k[j][i] for j,w in enumerate(B)) for i in range(6)]
    return out,error,k
js="""import {propagateCowell} from './math/index.mjs';for(const solver of ['RK4','PD78']){const trace=[];const result=propagateCowell([7000,0,0],[0,8,0],1800,{solver,mu:398600.4418,epoch:'2026-01-01T00:00:00Z',onStep:o=>trace.push(o)});console.log(JSON.stringify({solver,trace,result}));}"""
rows=[json.loads(line) for line in subprocess.check_output(['node','--input-type=module','-e',js],cwd=root,text=True).splitlines()]
for row in rows:
    A,B,Bhat=table(row['solver']);y=r0+v0
    first=None;worst=0
    for trial in row['trace']:
        h=mp.mpf(trial['step']);out,error,k=step(y,h,A,B,Bhat)
        for z,zjs in zip(out,trial['trial']):assert abs(z-zjs)<mp.mpf('1e-8')
        for ks,kjs in zip(k,trial['stages']):
            for x,z in zip(ks,kjs):worst=max(worst,float(abs(x-z)));assert abs(x-z)<mp.mpf('1e-10')
        if first is None:
            first=dict(step=trial['step'],stages=trial['stages'],trial=trial['trial'],errorRatio=trial['errorRatio'],highPrecisionError=None if error is None else [float(x) for x in error]);
        if trial['accepted']:y=out
    exact_error=[float(mp.sqrt(sum((mp.mpf(x)-z)**2 for x,z in zip(row['result'][key],truth[i:i+3])))) for key,i in [('r',0),('v',3)]]
    print(json.dumps(dict(solver=row['solver'],first=first,result=row['result'],acceptedSteps=[x['step'] for x in row['trace'] if x['accepted']],rejectedTrials=[{k:x[k] for k in ['t','step','errorRatio']} for x in row['trace'] if not x['accepted']],maxStageReplayDifference=worst,exactError=exact_error)))
