"""Fits the simulator to real published readings: how much mineral RO plants add back, and how hard the finished water is."""
import json,numpy as np
D=json.load(open('../data/real.json')); ro=[x for x in D['raipur']['tds'] if x<150]+D['indore']['tds']+[r['ro'] for r in D['srinagar']['rows']]+[r['tds'] for r in D['jar20']['rows'] if r['tds']]+[r['tds'] for r in D['litre1']['rows']]
ro=np.sort(ro); C=json.load(open('../data/cities.json')); feeds=np.array(list(C['gw'].values()),float); r=np.random.default_rng(0); n=20000; best=None; T=np.linspace(.05,.95,19)
for p in np.arange(.4,1.01,.1):
    for mu in np.arange(2.5,4.6,.15):
        for sd in (.4,.6,.8,1.):
            c=r.choice(feeds,n)*np.exp(r.normal(0,.3,n))*np.exp(r.uniform(np.log(.01),np.log(.15),n))+np.where(r.random(n)<p,np.exp(r.normal(mu,sd,n)),0)
            d=np.abs(np.log(np.quantile(c,T))-np.log(np.quantile(ro,T))).mean()
            if best is None or d<best[0]: best=(d,p,mu,sd,np.quantile(c,[.1,.5,.9]))
h=np.array([(a,b) for a,b in zip(D['raipur']['tds']+D['indore']['tds'],D['raipur']['hard']+D['indore']['hard'])]+[(x['ro'],x['roHard']) for x in D['srinagar']['rows']]); lo=h[h[:,0]<150]; hi=np.array([(a,b) for a,b in zip(D['raipur']['tds'],D['raipur']['hard']) if a>300]+[(x['tap'],x['tapHard']) for x in D['srinagar']['rows']]+[(D['nagla']['raw'],D['nagla']['rawHard'])])
print('real RO-type readings',len(ro),np.quantile(ro,[.1,.5,.9]).round(),'fit',[np.round(b,2) for b in best]); print('hardness/TDS, low-TDS water',np.quantile(lo[:,1]/(lo[:,0]+5),[.1,.5,.9]).round(2),' high-TDS water',np.quantile(hi[:,1]/hi[:,0],[.1,.5,.9]).round(2))
