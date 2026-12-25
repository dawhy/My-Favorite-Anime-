"""NeDO (Zhou et al., Apache-2.0) on an ordinary processor: triton replaced by the plain torch network, warp streams switched off."""
import sys,types,time,numpy as np,torch
torch.set_num_threads(1)
class _M(types.ModuleType):
    def __getattr__(s,k):
        if k.startswith('__'): raise AttributeError(k)
        return _F()
class _F:
    def __call__(s,*a,**k): return a[0] if len(a)==1 and callable(a[0]) and not k else s
    def __getattr__(s,k):
        if k.startswith('__'): raise AttributeError(k)
        return s
for m in('triton','triton.language','triton.language.extra','triton.language.extra.cuda','triton.language.extra.cuda.libdevice'): sys.modules[m]=_M(m)
for a,b in(('triton','triton.language'),('triton.language','triton.language.extra'),('triton.language.extra','triton.language.extra.cuda'),('triton.language.extra.cuda','triton.language.extra.cuda.libdevice')): setattr(sys.modules[a],b.split('.')[-1],sys.modules[b])
sys.path.insert(0,'/tmp/claude-0/s/520716041841/scratchpad/dl_nedo/r')
import warp as wp; wp.config.quiet=True
_gs=wp.get_stream
wp.get_stream=lambda d=None: _gs(d) if wp.get_device(d).is_cuda else None
from nedo.nn.fused import FusedOptimizer; FusedOptimizer.supports=staticmethod(lambda *a,**k:False)
from nedo.config import load_config,load_checkpoint,inference_weights; from dataclasses import replace
from nedo.model import ModelBuilder; from nedo.nn.network import LearnedOptimizer; from nedo.solver.solver import Solver; from nedo.state import Control,State
from nedo.state import ContactPairs
from scipy.spatial import cKDTree
class CpuDetector:
    # vertex/triangle and edge/edge neighbours found with a tree; pairs that share a corner's ring are left out
    def __init__(s,model,rest,F):
        s.model=model; s.config=None; F=np.asarray(F); s.F=F; e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); s.E=np.unique(e,axis=0); nv=len(rest)
        import scipy.sparse as sp
        A=sp.csr_matrix((np.ones(len(s.E)*2),(np.r_[s.E[:,0],s.E[:,1]],np.r_[s.E[:,1],s.E[:,0]])),shape=(nv,nv))+sp.eye(nv); s.ring=((A@A)>0).tocsr()
    def near(s,a,b): return np.asarray(s.ring[a,b]).ravel()>0
    def detect(s,ref,radius,capture=False):
        X=ref.numpy().astype(float); T_=X[s.F]; c=T_.mean(1); R_=np.linalg.norm(T_-c[:,None],axis=2).max(1); L=R_.max()+radius
        p=cKDTree(X).query_ball_point(c,R_+radius,return_sorted=False); f=np.repeat(np.arange(len(s.F)),[len(q) for q in p]); v=np.concatenate([np.asarray(q,int) for q in p]) if len(f) else np.empty(0,int)
        n=np.cross(T_[:,1]-T_[:,0],T_[:,2]-T_[:,0]); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12); ok=np.abs(((X[v]-T_[f,0])*n[f]).sum(1))<radius; v,f=v[ok],f[ok]
        for k in range(3):
            if len(v): ok=~s.near(v,s.F[f,k]); v,f=v[ok],f[ok]
        m=X[s.E].mean(1); h=np.linalg.norm(X[s.E[:,1]]-X[s.E[:,0]],axis=1)/2; q=cKDTree(m).query_pairs(h.max()*2+radius,output_type='ndarray'); a,b=q[:,0],q[:,1]; ok=np.linalg.norm(m[a]-m[b],axis=1)<h[a]+h[b]+radius; a,b=a[ok],b[ok]
        for i in range(2):
            for j in range(2):
                if len(a): ok=~s.near(s.E[a,i],s.E[b,j]); a,b=a[ok],b[ok]
        if len(a):   # closest distance of the two edges
            p1,d1=X[s.E[a,0]],X[s.E[a,1]]-X[s.E[a,0]]; p2,d2=X[s.E[b,0]],X[s.E[b,1]]-X[s.E[b,0]]; r=p1-p2; A_=(d1*d1).sum(1); e=(d2*d2).sum(1); f_=(d2*r).sum(1); c_=(d1*r).sum(1); b_=(d1*d2).sum(1); dn=A_*e-b_*b_
            S=np.clip(np.where(dn>1e-14,(b_*f_-c_*e)/np.maximum(dn,1e-14),0),0,1); t_=np.clip((b_*S+f_)/e,0,1); S=np.clip((b_*t_-c_)/A_,0,1); ok=np.linalg.norm(p1+d1*S[:,None]-p2-d2*t_[:,None],axis=1)<radius; a,b=a[ok],b[ok]
        i=lambda x:torch.as_tensor(np.ascontiguousarray(x),dtype=torch.int32); me=s.model.edges.numpy()
        return ContactPairs(i(v),i(f),i(s.map(me)[a]),i(s.map(me)[b]))
    def map(s,me):
        if not hasattr(s,'_m'):
            k=lambda e:np.sort(e,1)@np.array([1<<32,1]); o=np.argsort(k(me)); s._m=o[np.searchsorted(k(me)[o],k(s.E))]
        return s._m
R='/tmp/claude-0/s/520716041841/scratchpad/dl_nedo/r/'
def sim(rest,F,pin,body_at,BF,pins_at,secs,stride,iters=8,mat={},on=None):
    dv=torch.device('cpu'); c=load_config(R+'config.yaml'); c=replace(c,solver=replace(c.solver,iterations=iters,cuda_graph=False,collision_backend='grid',query_radius=.007),physics=replace(c.physics,body_contact_radius=.004),material=replace(c.material,**{**dict(density=.25,tri_ke=12.,tri_ka=22.,edge_ke=.0015),**mat}))
    w=inference_weights(load_checkpoint(R+'checkpoints/2026-12-05.pt')); net=LearnedOptimizer(**w['config']['network']).eval(); net.load_state_dict(w['network'])
    t=lambda a,d=torch.float32:torch.as_tensor(np.ascontiguousarray(a),dtype=d); model=ModelBuilder(t(rest),t(F,torch.long),pinned=t(pin,torch.bool)).build(c.material,c.physics,filter_rings=2)
    s=Solver(model,net,t(BF,torch.long),config=c.solver,prescribe_pins=True,detector=CpuDetector(model,rest,F)); st=State(t(rest).clone(),torch.zeros(len(rest),3)); dt=c.physics.dt; prev=t(body_at(0)); out=[]; t0=time.time()
    with torch.no_grad():
        for k in range(1,int(round(secs/dt))+1):
            b=t(body_at(k*dt)); s.step_many(st,[Control(prev,b,t(pins_at(k*dt)),None)],compute_last_energy=False); prev=b
            if k%stride==0: out.append(st.positions.numpy().copy())
            if k in(3,30): print('step',k,round((time.time()-t0)/k,3),'s each, spread',float(st.positions.abs().max()),flush=True)
    return np.array(out)
if __name__=='__main__':
    d=np.load(sys.argv[1]); up=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1); V=up(d['V']); B=up(d['BV']); pin=d['pin']>=.99; o=sim(V,d['F'],pin,lambda t:B,d['BF'],lambda t:V[pin],float(sys.argv[3]),10); print(o.shape,np.isfinite(o).all(),np.abs(o[-1]-V).max()); np.save(sys.argv[2],o)
