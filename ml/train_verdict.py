"""Verdict model: six neural networks that vote, trained on simulated cans with several kinds of evidence, any of which may be missing.
Evidence: can TDS, tap TDS (measured or a range), chlorine strips, hardness strips, dried-drop residue, soap foam.
Then conformal calibration picks cut-offs so that the true answer is ruled out at most ALPHA of the time, for each kind of water.
Fitted to real published readings (ground.py): minerals added back to RO water, and hardness of low- and high-TDS water.
Still assumed, for lack of data: RO rejects 85-99% of salts; a plant's source is not the shopper's tap;
half of plants use borewells, which carry no chlorine; half of 'filtered tap' plants strip chlorine with carbon; 6% of RO plants chlorinate afterwards."""
import numpy as np, json
from sklearn.neural_network import MLPClassifier
from sklearn.ensemble import HistGradientBoostingClassifier
STRIP=np.array([0,25,50,120,250,425]); ALPHA=.05
def bucket(r,h):
    i=np.abs(np.log1p(h)[:,None]-np.log1p(STRIP)[None]).argmin(1); return np.clip(i+r.choice([-1,0,1],len(h),p=[.07,.86,.07]),0,5)
def sim(n,seed,mid=None,width=None):
    r=np.random.default_rng(seed); u=r.uniform
    m=np.exp(r.normal(np.log(330),.8,n)).clip(20,2500) if mid is None else np.full(n,float(mid))
    meas=r.random(n)<.45; w=np.where(meas,0,u(.3,2.4,n)) if width is None else np.full(n,float(width))
    tap=m*np.exp(np.where(w==0,r.normal(0,.05,n),r.normal(0,1,n)*w/2.56))
    bore=r.random(n)<.5; feed=tap*np.exp(r.normal(0,.3,n))*np.where(bore&(r.random(n)<.3),u(1.5,3,n),1)
    rej=1-np.exp(u(np.log(.01),np.log(.15),n)); y=r.choice(3,n,p=[.45,.4,.15]); b=u(.2,.7,n)
    mins=np.where(r.random(n)<.9,np.exp(r.normal(3.4,.6,n)),0); keep=np.select([y==0,y==1],[1-rej,u(.9,1.03,n)],b+(1-b)*(1-rej))
    can=feed*keep+np.where(y==0,mins,0); can=(can*(1+r.normal(0,.03,n))+r.normal(0,2,n)).clip(0,5000).round()
    hf=np.clip(np.exp(r.normal(np.log(.42),.4,n)),.1,.95); th=tap*hf; soft=np.exp(r.normal(np.log(.6),.75,n)).clip(.1,3); ch=np.where(y==0,(can+5)*soft,feed*keep*np.clip(hf*np.exp(r.normal(0,.2,n)),.1,.95))
    tc=np.where(r.random(n)<.65,r.choice([1,2],n,p=[.4,.6]),0)
    src=(~bore)&(r.random(n)<.75); cc=np.where(((y==1)&src&(r.random(n)<.5))|((y==2)&src&(r.random(n)<.35))|((y==0)&(r.random(n)<.06)),r.choice([1,2],n,p=[.6,.4]),0)
    drop=np.clip((can+2)/(tap+2),.005,5)**.8*np.exp(r.normal(0,.35,n)); q=np.log1p(th)-np.log1p(ch)+r.normal(0,.5,n); foam=np.where(q>.8,1,np.where(q<-.5,-1,0))
    return y,dict(can=can,tap=m,width=w,cc=cc,tc=tc,ch=bucket(r,ch),th=bucket(r,th),drop=drop,foam=foam)
KEYS=['can','cl','hd','drop','foam']
def feats(e,on):
    """on: which evidence is present, one 0/1 column per KEYS. Missing evidence is zeroed and flagged."""
    lc,lt=np.log1p(e['can']),np.log1p(e['tap']); a,c,h,d,f=[on[:,i].astype(float) for i in range(5)]
    return np.stack([a*(lc-4),(lt-5.5),e['width'],a*(lc-lt),a,c*e['cc'],c*e['tc'],c,h*(e['ch']-2),h*(e['th']-2),h*(e['ch']-e['th']),h,d*np.log(np.clip(e['drop'],.005,5)),d,f*e['foam'],f],1)
def mask(r,n):
    m=(r.random((n,5))<np.array([.85,.35,.35,.3,.3])).astype(int); m[m.sum(1)==0,0]=1; m[r.random(n)<.25]=[1,0,0,0,0]; return m
def full(n,cols): m=np.zeros((n,5),int); m[:,cols]=1; return m
def P(nets,X): return np.mean([m.predict_proba(X) for m in nets],0)
def answer(p,q): s=p>=1-q; return np.where(s.sum(1)==1,s.argmax(1),-1)
def score(a,y): d=a>=0; return dict(answers=round(float(d.mean()),3),right=round(float((a[d]==y[d]).mean()),3),tap_called_RO=round(float((a[y==1]==0).mean()),4),mixed_called_RO=round(float((a[y==2]==0).mean()),4))
if __name__=='__main__':
    N=280000; y,e=sim(N,0); r=np.random.default_rng(5); X=feats(e,mask(r,N))
    nets=[]
    for k in range(6):
        i=np.random.default_rng(k).integers(0,N,N); nets.append(MLPClassifier((40,24),batch_size=1024,learning_rate_init=2e-3,early_stopping=True,n_iter_no_change=3,max_iter=16,random_state=k).fit(X[i],y[i])); print('net',k,round(nets[-1].best_validation_score_,4),flush=True)
    yc,ec=sim(80000,1); pc=P(nets,feats(ec,mask(np.random.default_rng(6),80000)))
    q=np.array([np.quantile(1-pc[yc==c,c],1-ALPHA) for c in range(3)]); print('conformal cut-offs',q.round(3))
    yt,et=sim(60000,2); n=len(yt); T={}
    for name,cols in dict(tds=[0],tds_hardness=[0,2],tds_chlorine=[0,1],all=[0,1,2,3,4],no_meter=[1,2,3,4]).items():
        p=P(nets,feats(et,full(n,cols))); a=answer(p,q); T[name]=dict(score(a,yt),forced=round(float((p.argmax(1)==yt).mean()),3),covered=[round(float((p[yt==c,c]>=1-q[c]).mean()),3) for c in range(3)])
        lo=(et['tap']<150); T[name]['low_tap']=score(a[lo],yt[lo])
    old=json.load(open('../models/verdict.json'))
    prev=old['metrics'].get('previous_version')
    x0=np.zeros(0)
    if 'cut' in old:                                # the model being replaced, scored on the same new test cans
        o=0; X1=feats(et,full(n,[0]))
        for m in old['nets']:
            x=X1
            for l,(W,b) in enumerate(zip(m['W'],m['b'])): x=x@np.array(W)+np.array(b); x=np.maximum(x,0) if l<2 else x
            q1=np.exp(x-x.max(1,keepdims=True)); o=o+q1/q1.sum(1,keepdims=True)
        T['previous_version']=score(answer(o/len(old['nets']),np.array(old['cut']['likely'])),yt)
    g=HistGradientBoostingClassifier(max_iter=120,learning_rate=.12).fit(X[:120000],y[:120000]); T['boosted_trees_check']=round(float((g.predict(feats(et,full(n,[0,1,2,3,4])))==yt).mean()),3)
    print(json.dumps(T,indent=1))
    ref=[P(nets,feats({k:np.array([v]) for k,v in c.items()},np.array([o])))[0].round(5).tolist() for c,o in [(dict(can=38,tap=410,width=0,cc=0,tc=0,ch=0,th=0,drop=1,foam=0),[1,0,0,0,0]),(dict(can=75,tap=90,width=0,cc=2,tc=2,ch=2,th=2,drop=.9,foam=0),[1,1,1,1,1])]]
    json.dump(dict(kind='ensemble',classes=['ro','tap','mix'],q=q.round(5).tolist(),alpha=ALPHA,nets=[dict(W=[np.round(w,4).tolist() for w in m.coefs_],b=[np.round(w,4).tolist() for w in m.intercepts_]) for m in nets],metrics=T,test_cases=n,check=ref),open('../models/verdict.json','w'))
