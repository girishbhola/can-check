"""Scores the two meter networks together, the way the app uses them, on digit styles neither was trained on."""
import json,base64,numpy as np,jax,train_meter as T
def load(p): return {k:np.frombuffer(base64.b64decode(v['b64']),np.int8).reshape(v['shape']).astype(np.float32)*v['scale'] for k,v in json.load(open(p))['weights'].items()}
X,Y=T.fontset(4000,7); f=jax.jit(lambda p,x:jax.nn.softmax(T.fwd(p,x))); N=[load(f'../models/meter-cnn{s}.json') for s in ('','-2')]
q=sum(np.concatenate([np.asarray(f(p,X[i:i+500])) for i in range(0,4000,500)]) for p in N)/2; ok=(q.argmax(-1)==Y).all(1); hi=q.max(-1).prod(1)>=.9
m=dict(exact=round(float(ok.mean()),4),share_confident=round(float(hi.mean()),4),exact_when_confident=round(float(ok[hi].mean()),4)); print(m)
d=json.load(open('../models/meter-cnn-2.json')); d['together']=m; json.dump(d,open('../models/meter-cnn-2.json','w'))
