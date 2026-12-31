"""Convolutional neural network that reads a TDS-meter display. Trains on synthetic images, tests on a font family it never saw."""
import numpy as np, jax, jax.numpy as jnp, optax, json, base64, glob, sys, cv2
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont
import meter_synth as M
CH=[10,24,40]
def init(k):
    ks=jax.random.split(k,6); p={}; c=1
    for i,n in enumerate(CH):
        p[f'c{i}']=jax.random.normal(ks[i],(3,3,c,n))*np.sqrt(2/(9*c)); p[f'cb{i}']=jnp.zeros(n); c=n
    f=4*12*c; p['d0']=jax.random.normal(ks[4],(f,96))*np.sqrt(2/f); p['db0']=jnp.zeros(96)
    p['d1']=jax.random.normal(ks[5],(96,44))*np.sqrt(1/96); p['db1']=jnp.zeros(44); return p
def prep(x):
    x=x.astype(jnp.float32); m=x.mean((1,2),keepdims=True); s=x.std((1,2),keepdims=True)+8; return ((x-m)/s)[...,None]
def fwd(p,x,key=None):
    h=prep(x)
    for i in range(3):                                  # 3x3 convolution written as a matrix product (faster on CPU), then 2x2 max-pool
        a=jnp.pad(h,((0,0),(1,1),(1,1),(0,0))); H,W=h.shape[1:3]; k=p[f'c{i}']
        q=jnp.concatenate([a[:,y:y+H,x_:x_+W] for y in range(3) for x_ in range(3)],-1)
        h=jax.nn.relu(q@k.reshape(-1,k.shape[-1])+p[f'cb{i}']).reshape(-1,H//2,2,W//2,2,k.shape[-1]).max((2,4))
    h=h.reshape(h.shape[0],-1)
    if key is not None: h=h*jax.random.bernoulli(key,.75,h.shape)/.75
    h=jax.nn.relu(h@p['d0']+p['db0'])
    return (h@p['d1']+p['db1']).reshape(-1,4,11)
def gen(a): return M.batch(*a)
def fontset(n,seed):
    """Held-out test: DSEG seven-segment fonts, never used in training."""
    r=np.random.default_rng(seed); fs=[f for f in glob.glob('/home/claude/npm/node_modules/dseg/fonts/DSEG7*/*.ttf')]
    X=[];Y=[]
    for _ in range(n):
        v=M.number(r); bg,fg=M.palette(r); im=Image.new('F',(384,128),bg); d=ImageDraw.Draw(im)
        f=ImageFont.truetype(fs[r.integers(len(fs))],int(r.uniform(66,104))); b=d.textbbox((0,0),str(v),font=f)
        if b[2]-b[0]>374: f=ImageFont.truetype(f.path,int(f.size*374/(b[2]-b[0]))); b=d.textbbox((0,0),str(v),font=f)
        x=r.uniform(4,384-(b[2]-b[0])-2); y=r.uniform(4,max(5,124-(b[3]-b[1])))
        d.text((x-b[0],y-b[1]),str(v),font=f,fill=float(fg)); a=np.array(im); M.clutter(a,x+b[2]-b[0],r,fg,128)
        X.append(M.degrade(a,r)); Y.append(M.label(v))
    return np.array(X),np.array(Y)
if __name__=='__main__':
    N,EP=160000,int(sys.argv[1]) if len(sys.argv)>1 else 14
    with Pool(2) as pool: parts=pool.map(gen,[(4000,i) for i in range(N//4000)])
    X=np.concatenate([a for a,_ in parts]); Y=np.concatenate([b for _,b in parts]); Xv,Yv=M.batch(4000,10**6); Xf,Yf=fontset(4000,7)
    print('data ready',X.shape,flush=True)
    p=init(jax.random.PRNGKey(0)); B=128; steps=EP*N//B; opt=optax.adamw(optax.warmup_cosine_decay_schedule(0,2e-3,500,steps,1e-5),weight_decay=1e-3); st=opt.init(p)
    def loss(p,x,y,k): return optax.softmax_cross_entropy_with_integer_labels(fwd(p,x,k),y).mean()
    @jax.jit
    def step(p,st,x,y,k): l,g=jax.value_and_grad(loss)(p,x,y,k); u,st=opt.update(g,st,p); return optax.apply_updates(p,u),st,l
    pj=jax.jit(lambda p,x:jax.nn.softmax(fwd(p,x)))
    def ev(X,Y):
        q=np.concatenate([np.asarray(pj(p,X[i:i+500])) for i in range(0,len(X),500)]); ok=(q.argmax(-1)==Y).all(1); c=q.max(-1).prod(1); hi=c>=.9
        return dict(exact=round(float(ok.mean()),4),share_confident=round(float(hi.mean()),4),exact_when_confident=round(float(ok[hi].mean()),4))
    r=np.random.default_rng(0); key=jax.random.PRNGKey(1); s=0
    for e in range(EP):
        o=r.permutation(N); t=0
        for i in range(0,N-B+1,B):
            key,k=jax.random.split(key); j=o[i:i+B]; p,st,l=step(p,st,X[j],Y[j],k); t+=float(l) if s%50==0 else 0; s+=1
        print(e,round(t/(N/B/50),4),'same-style',ev(Xv,Yv),'unseen-font',ev(Xf,Yf),flush=True)
        q={}
        for k_,w in p.items():
            w=np.asarray(w); sc=float(np.abs(w).max()/127) or 1; q[k_]=dict(shape=w.shape,scale=sc,b64=base64.b64encode(np.round(w/sc).astype(np.int8).tobytes()).decode())
        json.dump(dict(kind='cnn',input=[32,96],channels=CH,weights=q,metrics=dict(same_style=ev(Xv,Yv),unseen_font=ev(Xf,Yf),test_images=4000)),open('../models/meter-cnn.json','w'))
