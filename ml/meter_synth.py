"""Draws synthetic TDS-meter displays (seven-segment digits) for training the meter reader."""
import numpy as np, cv2
SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'}
ALT={7:'abcf',6:'fgedc',9:'abcfg'}   # some displays draw these digits differently
H,W=32,96
def seg_polys(x,y,w,h,t,gap):
    m=y+h/2; g=gap; c=t/2
    def hz(cy): return [(x+c+g,cy),(x+t+g,cy-c),(x+w-t-g,cy-c),(x+w-c-g,cy),(x+w-t-g,cy+c),(x+t+g,cy+c)]
    def vt(cx,y0,y1): return [(cx,y0+g),(cx+c,y0+c+g),(cx+c,y1-c-g),(cx,y1-g),(cx-c,y1-c-g),(cx-c,y0+c+g)]
    return dict(a=hz(y+c),g=hz(m),d=hz(y+h-c),f=vt(x+c,y+c,m),e=vt(x+c,m,y+h-c),b=vt(x+w-c,y+c,m),c=vt(x+w-c,m,y+h-c))
def degrade(img,r):
    """Photo-like damage shared by every digit style: tilt, crop error, light, blur, noise, JPEG."""
    h,w=img.shape
    j=lambda s:r.uniform(-s,s)
    mx,my=w*.07,h*.13
    src=np.float32([[j(mx),j(my)],[w+j(mx),j(my)],[w+j(mx),h+j(my)],[j(mx),h+j(my)]])
    ang=np.deg2rad(r.uniform(-6,6)); c=np.array([w/2,h/2]); R=np.array([[np.cos(ang),-np.sin(ang)],[np.sin(ang),np.cos(ang)]])
    src=((src-c)@R.T+c).astype(np.float32)
    img=cv2.warpPerspective(img,cv2.getPerspectiveTransform(src,np.float32([[0,0],[w,0],[w,h],[0,h]])),(w,h),borderMode=cv2.BORDER_REPLICATE)
    gx=np.linspace(-1,1,w)[None]*r.uniform(-30,30)+np.linspace(-1,1,h)[:,None]*r.uniform(-25,25)
    img=img+gx
    if r.random()<.3:                                   # glare band
        p=r.uniform(0,w); img=img+r.uniform(20,70)*np.exp(-((np.arange(w)[None]-p+np.arange(h)[:,None]*r.uniform(-1,1))/r.uniform(6,25))**2)
    k=r.choice([0,0,3,5,7]); 
    if k: img=cv2.GaussianBlur(img.astype(np.float32),(int(k),int(k)),0)
    if r.random()<.2:
        n=int(r.integers(3,8)); ker=np.zeros((n,n),np.float32)
        if r.random()<.5: ker[n//2]=1/n
        else: ker[:,n//2]=1/n
        img=cv2.filter2D(img.astype(np.float32),-1,ker)
    img=cv2.resize(np.clip(img,0,255).astype(np.float32),(W,H),interpolation=cv2.INTER_AREA)
    img=np.clip(img+r.normal(0,r.uniform(0,9),img.shape),0,255).astype(np.uint8)
    if r.random()<.4: img=cv2.imdecode(cv2.imencode('.jpg',img,[1,int(r.integers(35,90))])[1],0)
    return img
def palette(r):
    if r.random()<.75: bg=r.uniform(110,235); fg=bg-r.uniform(45,bg-5 if bg>60 else 50)
    else: bg=r.uniform(5,80); fg=bg+r.uniform(60,170)
    return bg,min(max(fg,0),255)
def number(r):
    n=r.choice([1,2,3,4],p=[.07,.33,.48,.12]); return int(r.integers(0 if n==1 else 10**(n-1),10**n))
def text(img,*a):
    m=np.zeros(img.shape,np.uint8); s,o,f,sc,col,th=a; cv2.putText(m,s,o,f,sc,255,th,cv2.LINE_AA); k=m/255.; img[:]=img*(1-k)+col*k
def clutter(img,x1,r,fg,h):
    if r.random()<.55: text(img,str(r.choice(['ppm','PPM','mg/L','uS','TDS','C'])),(int(min(x1+4,350)),int(h*r.uniform(.25,.9))),0,r.uniform(.3,.6),float(fg),int(r.integers(1,3)))
    if r.random()<.25: cv2.rectangle(img,(0,0),(383,127),float(fg),int(r.integers(1,5)))
def sample(r):
    v=number(r); s=str(v); h,w=128,384; bg,fg=palette(r); img=np.full((h,w),bg,np.float32)
    dh=r.uniform(66,112); dw=dh*r.uniform(.42,.66); t=dh*(r.uniform(.045,.1) if r.random()<.4 else r.uniform(.08,.2)); gap=r.uniform(0,.03)*dh; sp=dw*r.uniform(1.12,1.45)
    tot=sp*(len(s)-1)+dw
    if tot>w-12: k=(w-12)/tot; dw*=k; sp*=k; t=min(t,dw*.3); tot=w-12
    x0=r.uniform(4,w-tot-2); y0=r.uniform(4,max(5,h-dh-4)); sl=r.uniform(-.02,.2) if r.random()<.6 else 0
    ghost=r.uniform(.03,.16) if r.random()<.35 else 0
    seg=dict(SEG); [seg.update({d:a}) for d,a in ALT.items() if r.random()<.35]
    slots=[(x0+sp*i,c) for i,c in enumerate(s)]
    if ghost:
        i=1
        while x0-sp*i>2 and i<4-len(s)+1: slots.append((x0-sp*i,None)); i+=1
    for x,c in slots:
        on=seg[int(c)] if c is not None else ''
        for k,p in seg_polys(x,y0,dw,dh,t,gap).items():
            if k not in on and not ghost: continue
            col=fg if k in on else bg+(fg-bg)*ghost
            p=np.array([(px+(y0+dh-py)*sl,py) for px,py in p]); cv2.fillPoly(img,[np.int32(p*8)],float(col),cv2.LINE_AA,3)
    clutter(img,x0+tot,r,fg,h)
    return degrade(img,r),v
def nothing(r):
    h,w=128,384; bg,fg=palette(r); img=np.full((h,w),bg,np.float32)
    for _ in range(int(r.integers(0,6))):
        a,b,c,d=[int(q) for q in r.integers(0,[w,h,w,h])]
        q=r.random()
        if q<.4: cv2.line(img,(a,b),(c,d),float(r.uniform(0,255)),int(r.integers(1,14)))
        elif q<.7: cv2.circle(img,(a,b),int(r.integers(4,50)),float(r.uniform(0,255)),int(r.integers(-1,8)))
        else: text(img,''.join(r.choice(list('abcdefghkmnprstwxyz'),5)),(a//2,b),0,r.uniform(.5,2),float(fg),int(r.integers(1,5)))
    return degrade(img,r)
def label(v):
    s=str(v).rjust(4); return [10 if c==' ' else int(c) for c in s]
def batch(n,seed):
    r=np.random.default_rng(seed); X=np.zeros((n,H,W),np.uint8); Y=np.full((n,4),10,np.int32)
    for i in range(n):
        if r.random()<.06: X[i]=nothing(r)
        else: X[i],v=sample(r); Y[i]=label(v)
    return X,Y
