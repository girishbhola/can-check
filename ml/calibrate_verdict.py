"""Second step after train_verdict.py: conformal cut-offs for two confidence levels, and the scores shown in the app."""
import json,numpy as np,sys; sys.path.insert(0,'.'); import train_verdict as T
M=json.load(open('../models/verdict.json'))
def PP(X):
    o=0
    for n in M['nets']:
        x=X
        for l,(W,b) in enumerate(zip(n['W'],n['b'])): x=x@np.array(W)+np.array(b); x=np.maximum(x,0) if l<2 else x
        p=np.exp(x-x.max(1,keepdims=True)); o=o+p/p.sum(1,keepdims=True)
    return o/len(M['nets'])
yc,ec=T.sim(80000,1); pc=PP(T.feats(ec,T.mask(np.random.default_rng(6),80000))); yt,et=T.sim(60000,2); n=len(yt); ms=et['width']==0
sets=dict(tds=[0],tds_hardness=[0,2],tds_chlorine=[0,1],all=[0,1,2,3,4],no_meter=[1,2,3,4]); pr={k:PP(T.feats(et,T.full(n,c))) for k,c in sets.items()}

Q={}
for name,al in dict(strong=(.05,.05,.05),likely=(.05,.05,.15)).items(): Q[name]=np.array([np.quantile(1-pc[yc==c,c],1-al[c]) for c in range(3)])
R={}
for k,p in pr.items():
    R[k]=dict(forced=round(float((p.argmax(1)==yt).mean()),3))
    for t,q in Q.items(): a=T.answer(p,q); R[k][t]=T.score(a,yt); R[k][t]['tap_measured']=T.score(a[ms],yt[ms])
R['previous_version']=M['metrics']['previous_version']
M.pop('q',None); M.pop('alpha',None); M.update(cut={k:v.round(5).tolist() for k,v in Q.items()},metrics=R); json.dump(M,open('../models/verdict.json','w')); print(json.dumps({k:{t:(v[t]['answers'],v[t]['right'],v[t]['tap_called_RO'],v[t]['mixed_called_RO']) for t in Q} for k,v in R.items() if k!='previous_version'},indent=0))
