"""Continues training the meter reader from the saved weights with a falling learning rate, on fresh images."""
import numpy as np, jax, jax.numpy as jnp, optax, json, base64, sys
from multiprocessing import Pool
import train_meter as T, meter_synth as M
def load():
    return {k:jnp.array(np.frombuffer(base64.b64decode(v['b64']),np.int8).reshape(v['shape'])*v['scale'],jnp.float32) for k,v in json.load(open('../models/meter-cnn.json'))['weights'].items()}
if __name__=='__main__':
    N,B,EP=160000,128,int(sys.argv[1]) if len(sys.argv)>1 else 2
    with Pool(2) as pool: parts=pool.map(T.gen,[(4000,9000+i) for i in range(N//4000)])
    X=np.concatenate([a for a,_ in parts]); Y=np.concatenate([b for _,b in parts]); Xv,Yv=M.batch(4000,10**6); Xf,Yf=T.fontset(4000,7)
    p=load(); S=EP*N//B; opt=optax.adamw(optax.warmup_cosine_decay_schedule(1e-4,1.5e-3,300,S,1e-5),weight_decay=1e-3); st=opt.init(p)
    @jax.jit
    def step(p,st,x,y,k):
        g=jax.grad(lambda p:optax.softmax_cross_entropy_with_integer_labels(T.fwd(p,x,k),y).mean())(p); u,st=opt.update(g,st,p); return optax.apply_updates(p,u),st
    pj=jax.jit(lambda p,x:jax.nn.softmax(T.fwd(p,x))); key=jax.random.PRNGKey(9); r=np.random.default_rng(9)
    def ev(X,Y):
        q=np.concatenate([np.asarray(pj(p,X[i:i+500])) for i in range(0,len(X),500)]); ok=(q.argmax(-1)==Y).all(1); hi=q.max(-1).prod(1)>=.9
        return dict(exact=round(float(ok.mean()),4),share_confident=round(float(hi.mean()),4),exact_when_confident=round(float(ok[hi].mean()),4))
    for e in range(EP):
        o=r.permutation(N)
        for i in range(0,N,B): key,k=jax.random.split(key); j=o[i:i+B]; p,st=step(p,st,X[j],Y[j],k)
        q={}
        for n,w in p.items(): w=np.asarray(w); sc=float(np.abs(w).max()/127) or 1; q[n]=dict(shape=w.shape,scale=sc,b64=base64.b64encode(np.round(w/sc).astype(np.int8).tobytes()).decode())
        m=dict(same_style=ev(Xv,Yv),unseen_font=ev(Xf,Yf),test_images=4000); print(e,m,flush=True)
        json.dump(dict(kind='cnn',input=[32,96],channels=T.CH,weights=q,metrics=m),open('/tmp/meter-new.json','w'))
