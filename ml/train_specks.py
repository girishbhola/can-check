"""Small network that tells floating bits from bubbles and camera noise, from tracks made by speck_synth.mjs.
node ml/speck_synth.mjs train.json 900 11; node ml/speck_synth.mjs val.json 220 77; python ml/train_specks.py train.json val.json models/specks.json"""
import json,sys,numpy as np,jax,jax.numpy as jnp
tr,va=[json.load(open(f)) for f in sys.argv[1:3]]; X,Y=np.array(tr['X'],np.float32),np.array(tr['Y']); Xv,Yv=np.array(va['X'],np.float32),np.array(va['Y'])
mu,sd=X.mean(0),X.std(0)+1e-6; f=lambda a:np.clip((a-mu)/sd,-6,6); X,Xv=f(X),f(Xv); w=len(Y)/(3*np.bincount(Y,minlength=3)); w=w**.5
S=[X.shape[1],24,16,3]; r=np.random.default_rng(0); P=[(jnp.array(r.normal(0,1/np.sqrt(a),(a,b)),jnp.float32),jnp.zeros(b)) for a,b in zip(S,S[1:])]
def net(P,x):
    for i,(W,b) in enumerate(P): x=x@W+b; x=jnp.tanh(x) if i<len(P)-1 else x
    return x
L=lambda P,x,y:-(jnp.array(w)[y]*jax.nn.log_softmax(net(P,x))[jnp.arange(len(y)),y]).mean()+1e-4*sum((W**2).sum() for W,_ in P)
z=jax.tree.map(jnp.zeros_like,P); m,v=z,z
@jax.jit
def step(P,m,v,x,y,t,lr):
    g=jax.grad(L)(P,x,y); m=jax.tree.map(lambda a,b:.9*a+.1*b,m,g); v=jax.tree.map(lambda a,b:.999*a+.001*b*b,v,g)
    return jax.tree.map(lambda p,a,b:p-lr*(a/(1-.9**t))/(jnp.sqrt(b/(1-.999**t))+1e-8),P,m,v),m,v
T=6000
for t in range(1,T+1): i=r.integers(0,len(Y),256); P,m,v=step(P,m,v,X[i],Y[i],t,3e-3*(1+np.cos(np.pi*t/T))/2)
p=np.asarray(jax.nn.softmax(net(P,Xv))); k=p.argmax(1); s=p.max(1)>.6; C=np.zeros((3,3),int); np.add.at(C,(Yv[s],k[s]),1); print(len(Y),len(Yv),'confusion bit/bubble/noise\n',C,'\nacc',(k==Yv).mean(),'confident',s.mean(),(k==Yv)[s].mean())
json.dump(dict(mu=mu.round(5).tolist(),sd=sd.round(5).tolist(),W=[np.asarray(a).round(4).tolist() for a,_ in P],b=[np.asarray(b).round(4).tolist() for _,b in P],metrics=dict(tracks=len(Yv),right_when_confident=round(float((k==Yv)[s].mean()),4),confident=round(float(s.mean()),4),bubble_called_bit=round(float(C[1,0]/C[1].sum()),4),noise_called_bit=round(float(C[2,0]/max(1,C[2].sum())),4))),open(sys.argv[3],'w'))
