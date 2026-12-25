"""Sculpts the horse and the dog: distance fields -> one skin, with bones, colour and soft shade. usage: python sculpt.py horse|dog out.bin"""
import sys,json,struct,numpy as np
from skimage.measure import marching_cubes
V=lambda *a:np.array(a,float)
class Shape:
    def __init__(s): s.p=[]
    def cone(s,a,b,ra,rb,bone,k=.05,sx=1.,mir=False,tag=''):
        for m in ((1,-1) if mir else (1,)):
            f=V(m,1,1); s.p.append(('c',V(*a)*f,V(*b)*f,ra,rb,bone if not mir else bone+('L' if m>0 else 'R') if bone[-1]=='_' else bone,k,sx,tag))
        return s
    def ell(s,c,r,bone,k=.05,mir=False,tag=''):
        for m in ((1,-1) if mir else (1,)): s.p.append(('e',V(*c)*V(m,1,1),V(*r),0,0,bone+('L' if m>0 else 'R') if bone[-1]=='_' else bone,k,1,tag))
        return s
    def cut(s,a,b,ra,rb,k=.01,mir=False):
        for m in ((1,-1) if mir else (1,)): f=V(m,1,1); s.p.append(('x',V(*a)*f,V(*b)*f,ra,rb,None,k,1,''))
        return s
def dcone(P,a,b,ra,rb,sx):
    c=(a[0]+b[0])/2
    if sx!=1: P=P.copy(); P[...,0]=(P[...,0]-c)/sx+c; a=a.copy(); b=b.copy(); a[0]=(a[0]-c)/sx+c; b[0]=(b[0]-c)/sx+c
    ba=b-a; l2=ba@ba; rr=ra-rb; a2=l2-rr*rr; il=1/l2; pa=P-a; y=pa@ba; z=y-l2; q=pa*l2-y[...,None]*ba; x2=(q*q).sum(-1); y2=y*y*l2; z2=z*z*l2; k=np.sign(rr)*rr*rr*x2
    d=(np.sqrt(x2*a2*il)+y*rr)*il-ra; m1=np.sign(z)*a2*z2>k; m2=np.sign(y)*a2*y2<k; d=np.where(m2,np.sqrt(x2+y2)*il-ra,d); d=np.where(m1,np.sqrt(x2+z2)*il-rb,d); return d*min(1,sx)**.5
def dell(P,c,r): q=(P-c)/r; k0=np.sqrt((q*q).sum(-1)); q=q/r; k1=np.sqrt((q*q).sum(-1))+1e-9; return k0*(k0-1)/k1
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def one(P,p): return dell(P,p[1],p[2]) if p[0]=='e' else dcone(P,p[1],p[2],p[3],p[4],p[7])
def field(S,P,bones=None):
    d=np.full(P.shape[:-1],.4); W=None if bones is None else np.full((len(P),len(bones)),9.)
    for p in S.p:
        e=one(P,p)
        if p[0]=='x': d=-smin(-d,e,p[6]); continue
        d=smin(d,e,p[6])
        if W is not None: j=bones.index(p[5]); W[:,j]=np.minimum(W[:,j],e)
    return (d,W) if W is not None else d
def grid(S,lo,hi,h):
    n=[int((b-a)/h)+1 for a,b in zip(lo,hi)]; ax=[lo[i]+np.arange(n[i])*h for i in range(3)]; D=np.full(n,.2,np.float32)
    for p in S.p:
        if p[0]=='e': l,u=p[1]-p[2],p[1]+p[2]
        else: r=max(p[3],p[4]); l,u=np.minimum(p[1],p[2])-r,np.maximum(p[1],p[2])+r
        m=.1; s=tuple(slice(max(0,int((l[i]-m-lo[i])/h)),max(1,int((u[i]+m-lo[i])/h)+2)) for i in range(3)); G=np.stack(np.meshgrid(*[ax[i][s[i]] for i in range(3)],indexing='ij'),-1); e=one(G,p); D[s]=-smin(-D[s],e,p[6]) if p[0]=='x' else smin(D[s],e,p[6])
    return D,ax
def mc(D,lo,h): v,f,_,_=marching_cubes(D,0.,spacing=(h,)*3); return v+np.array(lo),f[:,::-1]
def reduce(v,f,n):
    import bpy
    m=bpy.data.meshes.new('m'); m.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new('m',m); bpy.context.scene.collection.objects.link(o); d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,n/len(f)); d.use_collapse_triangulate=True
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v2=np.array([x.co[:] for x in e.vertices]); f2=np.array([p.vertices[:] for p in e.polygons]); bpy.data.objects.remove(o); return v2,f2
def grad(fn,P,e=.004):
    g=np.stack([fn(P+V(*(e*(i==j) for j in range(3))))-fn(P-V(*(e*(i==j) for j in range(3)))) for i in range(3)],-1); return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
def orient(v,f,n): t=v[f]; c=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); m=(c*n[f].mean(1)).sum(1)<0; f=f.copy(); f[m]=f[m][:,::-1]; return f
def ao(fn,P,N,s=(.02,.05,.1,.18)):
    o=np.zeros(len(P))
    for i,t in enumerate(s): o+=np.clip((t-fn(P+N*t))/t,0,1)*(.6**i)
    return np.clip(1-o*.62,.12,1)
def weights(W,tau): w=np.exp(-(W-W.min(1,keepdims=True))/tau); o=np.argsort(-w,1)[:,:4]; w=np.take_along_axis(w,o,1); w[w<.03]=0; return o,w/w.sum(1,keepdims=True)
def noise(P,f,seed=0):
    r=np.random.default_rng(seed); o=np.zeros(len(P))
    for i in range(9): d=r.normal(size=3); o+=np.sin(P@d*f+r.uniform(0,7))
    return o/9**.5
mix=lambda a,b,t:a+(b-a)*np.clip(t,0,1)[:,None]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
class Out:
    def __init__(s,bones,rest,par): s.H=dict(names=bones,b=[[round(float(x),4) for x in rest[b]] for b in bones],par=[bones.index(par[b]) if par[b] else -1 for b in bones],p={}); s.B=b''
    def add(s,name,v,n,f,col,a,o,w,uv=None):
        c=(v.max(0)+v.min(0))/2; sc=float(np.abs(v-c).max()); N=len(v); wi=np.round(w*255).astype(int); wi[np.arange(N),wi.argmax(1)]+=255-wi.sum(1); uv=np.zeros((N,2)) if uv is None else uv; f=np.asarray(f).ravel().astype('<u2'); assert N<65536; L=len(f); f=np.r_[f,np.zeros(L%2,'<u2')]
        s.H['p'][name]=dict(o=len(s.B),n=N,i=L,c=[round(float(x),4) for x in c],s=round(sc,5)); s.B+=np.c_[((v-c)/sc*32767).round(),np.zeros(N)].astype('<i2').tobytes()+np.c_[(n*127).round(),np.zeros(N)].astype('i1').tobytes()+(np.clip(uv,0,1)*65535).round().astype('<u2').tobytes()+np.c_[np.clip(col,0,255),a*255].round().astype('u1').tobytes()+o.astype('u1').tobytes()+wi.astype('u1').tobytes()+f.tobytes(); print(name,N,'verts',L//3,'tris')
    def save(s,fn): h=json.dumps(s.H,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4); open(fn,'wb').write(struct.pack('<I',len(h))+h+s.B); print(fn,len(s.B)//1024,'KB')
def skin(S,bones,lo,hi,h,n,tau,shell=None,fn2=None):
    """shell(P,d)->d2 makes cloth and straps that follow the body"""
    D,ax=grid(S,lo,hi,h)
    if shell: G=np.stack(np.meshgrid(*ax,indexing='ij'),-1); D=shell(G,D)
    v,f=mc(D,lo,h); v,f=reduce(v,f,n); fn=(lambda P:shell(P,field(S,P))) if shell else (lambda P:field(S,P))
    for _ in range(3): N=grad(fn,v); v=v-N*np.clip(fn(v),-.004,.004)[:,None]
    N=grad(fn,v,.003 if shell else .004); f=orient(v,f,N); _,W=field(S,v,bones); o,w=weights(W,tau); return v,N,f,ao(fn2 or fn,v,N),o,w
def cards(S,bones,roots,tau,push=.006,fixed=None):
    """hair strips: roots=(start,first direction,length,width,side vector,gravity)"""
    P=[];N=[];U=[];F=[];K=[]
    for q,(a,d,L,wd,side,gr) in enumerate(roots):
        a=V(*a);d=V(*d)/np.linalg.norm(d);n=6;p=a.copy();b=len(P);sd=V(*side)/np.linalg.norm(side)
        for i in range(n+1):
            t=i/n; ww=wd*(1-.45*t*t)
            for j,e in ((0,-.5),(1,.5)): P.append(p+sd*ww*e);U.append((j,1-t));K.append((q,t))
            if i<n: F+=[[b+2*i,b+2*i+1,b+2*i+3],[b+2*i,b+2*i+3,b+2*i+2]]
            d=d+V(0,-gr/n,0); d/=np.linalg.norm(d); p=p+d*L/n
    P=np.array(P);F=np.array(F)
    if push is not None:
        lay=push+np.array([k[0]%5 for k in K])*.0022
        for _ in range(6): e=field(S,P); g=grad(lambda x:field(S,x),P); P=P+g*np.clip(lay-e,0,.05)[:,None]
    g=grad(lambda x:field(S,x),P,.012); return P,g,np.array(U),F,np.array(K)
