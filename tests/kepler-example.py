#!/usr/bin/env python3
"""High-precision independent reconstruction for the shared report example."""
import mpmath as m
m.mp.dps=60
mu=m.mpf('398600.4418');R=m.mpf(7000);speed=m.mpf(8);dt=m.mpf(1800)
energy=speed**2/2-mu/R;a=-mu/(2*energy);e=R*speed**2/mu-1;n=m.sqrt(mu/a**3);M=n*dt
E=m.findroot(lambda E:E-e*m.sin(E)-M,M);b=a*m.sqrt(1-e**2);Edot=n/(1-e*m.cos(E))
r=[a*(m.cos(E)-e),b*m.sin(E),m.mpf(0)];v=[-a*m.sin(E)*Edot,b*m.cos(E)*Edot,m.mpf(0)]
for k,value in [('a_km',a),('eccentricity',e),('M_rad',M),('E_rad',E),('scaled_universal_anomaly',E*m.sqrt(a/R)),('radius_km',m.sqrt(sum(x*x for x in r)))]:print(k,m.nstr(value,30))
print('r_km',[m.nstr(x,30) for x in r]);print('v_km_s',[m.nstr(x,30) for x in v]);assert abs(r[0]+m.mpf('2128.8351143'))<m.mpf('1e-7') and abs(v[0]+m.mpf('6.8695984586'))<m.mpf('1e-9')
