"""Costume layer: armour, capes, hats, cords and cloth modelled in Blender and fitted to each body of the game.
   python gear.py KIND [KIND...]   reads world/c/BODY.bin, writes world/g/KIND.bin (same layout). Coordinates are the game's: x to the wearer's left, y up, z forward."""
import os,sys,gzip,json,struct,math,numpy as np,bpy,bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,maximum_filter
W=os.environ.get('KOTOBA_WORLD',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../world')).rstrip('/')+'/'
BN='hips spine chest head armL foreL handL armR foreR handR thighL shinL footL thighR shinR footR'.split(); IX={n:i for i,n in enumerate(BN)}; PI=math.pi
HEM=dict(samurai=.14,master=.14,man=.165,manb=.18,lady=.14)
A=np.array; V=lambda *a:np.array(a,float); lerp=lambda a,b,t:a+(b-a)*t
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def smooth(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
def spline(P,n,closed=False):
    P=np.asarray(P,float); m=len(P); t=np.linspace(0,m if closed else m-1,n,endpoint=not closed); i=np.minimum(np.floor(t).astype(int),m-1 if closed else m-2); f=(t-i)[:,None]; g=(lambda k:P[k%m]) if closed else (lambda k:P[np.clip(k,0,m-1)]); a,b,c,d=g(i-1),g(i),g(i+1),g(i+2); return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3)
class Body:
    def __init__(s,b):
        raw=open(W+f'c/{b}.bin','rb').read(); n=struct.unpack('<I',raw[:4])[0]; h=json.loads(raw[4:4+n]); o0=4+n; s.B=A(h['b']); s.b=b; s.p={}
        for q,p in h['p'].items():
            o=o0+p['o']; N=p['n']; P=np.frombuffer(raw,'<i2',N*4,o).reshape(-1,4)[:,:3]/32767*p['s']+p['c']; o+=N*8; Nn=np.frombuffer(raw,'i1',N*4,o).reshape(-1,4)[:,:3]/127.; o+=N*8; si=np.frombuffer(raw,'u1',N*4,o).reshape(-1,4); o+=N*4; sw=np.frombuffer(raw,'u1',N*4,o).reshape(-1,4)/255.; o+=N*4; ix=np.frombuffer(raw,'<u2',p['i'],o).reshape(-1,3).astype(int); w=np.zeros((N,16)); np.put_along_axis(w,si,0,1); [np.add.at(w,(np.arange(N),si[:,k]),sw[:,k]) for k in range(4)]
            if q=='skirt' and b in HEM: P=P.copy(); y0=P[:,1].min(); m=P[:,1]<.8; P[m,1]=.8-(.8-P[m,1])*(.8-HEM[b])/(.8-y0)
            s.p[q]=dict(p=P,n=Nn,w=w,i=ix,m=p['m'])
        s.y=lambda k:s.B[IX[k]][1]
class Kit:
    def __init__(s,kind,body,drop=()):
        s.k=kind; s.b=Body(body); s.B=s.b.B; s.sf=s.B[4][1]/1.375; s.out={}; s.drop=set(drop)
        P=[];I=[];w=[];o=0; lg=[]
        for q,d in s.b.p.items():
            if q in s.drop or d['m'] in('eye','brow','lash') or d['m'].startswith('hair'): continue
            P.append(d['p']); I.append(d['i']+o); w.append(d['w']); lg.append(np.full(len(d['i']),q not in('skirt','surcoat','surtop','mailskirt','tunic','robe','tails','tiger','top','mail','coat','kilt'))); o+=len(d['p'])
        s.P=np.concatenate(P); s.I=np.concatenate(I); s.w=np.concatenate(w); s.tree=cKDTree(s.P); g=lambda n:s.w[:,[IX[x] for x in n]].sum(1)[s.I].mean(1)
        a=g(['armL','foreL','handL','armR','foreR','handR']); h=g(['head']); s.T={'torso':(a<.45)&(h<.5),'dome':h<.3,'all':a<9,'head':h>.5}
        for q in 'LR': s.T['arm'+q]=(g(['arm'+q,'fore'+q])>.5); s.T['leg'+q]=(g(['thigh'+q,'shin'+q,'foot'+q])>.4)&np.concatenate(lg)
        s.bv={k:BVHTree.FromPolygons([Vector(p) for p in s.P],[tuple(t) for t in s.I[m]]) for k,m in s.T.items() if m.any()}; s.ch={}; s.solid=[]
        s.cz=lambda y:np.interp(y,[s.B[0][1],s.B[1][1],s.B[2][1]],[s.B[0][2],s.B[1][2],s.B[2][2]])
        s.neck=V(0,(s.B[IX['armL']][1]*.4+s.B[3][1]*.6),s.B[3][2]-.012); s.h=s.B[3]
    # ---- charts: a point on the outside of the body for (t, a)
    def chart(s,name):
        if name in s.ch: return s.ch[name]
        na=72
        if name=='torso': T=np.arange(.12,s.B[3][1]-.02,.0125); fr=lambda t:(V(0,t,s.cz(t)),V(1,0,0),V(0,0,1)); key='torso'
        elif name=='head': T=np.arange(s.h[1]-.17,s.h[1]+.158,.008); fr=lambda t:(V(0,t,s.h[2]+.004),V(1,0,0),V(0,0,1)); key='head'
        elif name=='dome': c=V(0,s.B[IX['armL']][1]-.12,s.cz(s.B[2][1])); T=np.linspace(-.6,1.35,60); fr=None; key='dome'
        else:
            q=name[-1]; e=1 if q=='L' else -1; nm=name[:-1]; a,b=dict(arm=('arm','fore'),fore=('fore','hand'),thigh=('thigh','shin'),shin=('shin','foot'))[nm]; a=s.B[IX[a+q]]; b=s.B[IX[b+q]]; d=unit(b-a); u=V(e,0,0) if nm in('arm','fore') else V(0,0,1); u=unit(u-d*(u@d)); v=np.cross(d,u) if nm in('arm','fore') else V(1,0,0); v=unit(v-d*(v@d)); v=v if nm in('thigh','shin') else (v if v[2]>0 else -v); T=np.linspace(-.3,1.15,50); fr=lambda t:(a+(b-a)*t,v,u); key=('arm' if nm in('arm','fore') else 'leg')+q
        G=np.full((len(T),na),np.nan)
        for i,t in enumerate(T):
            for j in range(na):
                z=j/na*2*PI
                if name=='dome': o=c; d=V(math.sin(z)*math.cos(t),math.sin(t),math.cos(z)*math.cos(t))
                else: o,sx,cx=fr(t); d=sx*math.sin(z)+cx*math.cos(z)
                R=.75 if name in('torso','dome') else .3; hit=s.bv[key].ray_cast(Vector(o+d*R),Vector(-d),R)
                if hit[0] is not None: G[i,j]=R-hit[3]
        bad=np.isnan(G)
        if bad.any():
            ii=np.argwhere(~bad); tr=cKDTree(ii*[1,.5]); G[bad]=G[~bad][tr.query(np.argwhere(bad)*[1,.5])[1]]
        k=(3,5) if name in('torso','dome') else (3,3); M=maximum_filter(G,k,mode=('nearest','wrap')); S=np.maximum(gaussian_filter(M,(2,2.5),mode=('nearest','wrap')),gaussian_filter(G,(.7,.7),mode=('nearest','wrap')))
        def at(t,a,off=0):
            if name=='torso': t=np.asarray(t,float)*s.sf   # heights are written for the samurai's body
            t,a=np.broadcast_arrays(np.asarray(t,float),np.asarray(a,float)); x=np.clip((t-T[0])/(T[1]-T[0]),0,len(T)-1.001); i=x.astype(int); f=x-i; y=(a/(2*PI)%1)*na; j=y.astype(int)%na; g=y-np.floor(y); r=(S[i,j]*(1-f)+S[i+1,j]*f)*(1-g)+(S[i,(j+1)%na]*(1-f)+S[i+1,(j+1)%na]*f)*g+off; r=r[...,None]; sa,ca=np.sin(a)[...,None],np.cos(a)[...,None]
            if name=='dome': return c+r*np.concatenate([sa*np.cos(t)[...,None],np.sin(t)[...,None],ca*np.cos(t)[...,None]],-1)
            if name in('torso','head'): return np.concatenate([sa*r,t[...,None],ca*r+(s.cz(t)[...,None] if name=='torso' else s.h[2]+.004)],-1)
            o,sx,cx=fr(0); o1=fr(1)[0]; return o+(o1-o)*t[...,None]+sx*sa*r+cx*ca*r
        s.ch[name]=at; return at
    # ---- finishing
    def add(s,mat,P,F,w,uv=None,flat=False,ao=None):
        P=np.asarray(P,float); T=[]
        for f in F: T+= [(f[0],f[k],f[k+1]) for k in range(1,len(f)-1)]
        T=A(T,int).reshape(-1,3)
        if not len(T): return s
        P1=P[T]; fn=np.cross(P1[:,1]-P1[:,0],P1[:,2]-P1[:,0]); ar=np.linalg.norm(fn,axis=1); T=T[ar>1e-10]; fn=fn[ar>1e-10]; fu=unit(fn)
        if not len(T): print('empty',mat); return s
        # split hard edges by angle: corners share a normal when the faces meet at less than 40 degrees
        inc=[[] for _ in P]; [inc[v].append(k) for k,t in enumerate(T) for v in t]; idx={};NP=[];NN=[];NW=[];NU=[];NT=[]; w=s.weights(P,w); uv=P[:,[0,1]] if uv is None else np.asarray(uv,float)
        for k,t in enumerate(T):
            r=[]
            for v in t:
                n=sum((fn[j] for j in inc[v] if fu[j]@fu[k]>.72),np.zeros(3)); n=unit(n) if not flat else fu[k]; key=(v,*np.round(n,2))
                if key not in idx: idx[key]=len(NP); NP.append(P[v]);NN.append(n);NW.append(w[v]);NU.append(uv[v])
                r.append(idx[key])
            NT.append(r)
        s.out.setdefault(mat,[]).append((A(NP),A(NN),A(NW),A(NU),A(NT))); return s
    def weights(s,P,w):
        if isinstance(w,str) and w in IX: o=np.zeros((len(P),16)); o[:,IX[w]]=1; return o
        if isinstance(w,dict): o=np.zeros((len(P),16)); [o.__setitem__((slice(None),IX[k]),v) for k,v in w.items()]; return o
        if isinstance(w,np.ndarray): return w
        t=s.tree if w!='torso' else s.ttree(); d,i=t.query(P,k=8); src=s.w if w!='torso' else s.tw; k=1/(d+.004)**2; o=(src[i]*k[...,None]).sum(1); o/=o.sum(1,keepdims=True); return np.tile(o.mean(0),(len(P),1)) if w=='mean' else o
    def ttree(s):
        if not hasattr(s,'_tt'): u=np.unique(s.I[s.T['torso']]); s._tt=cKDTree(s.P[u]); s.tw=s.w[u].copy(); s.tw[:,[IX[k] for k in('armL','foreL','handL','armR','foreR','handR','head')]]*=.0; s.tw[:,2]+=1e-4; s.tw/=s.tw.sum(1,keepdims=True)
        return s._tt
    def mods(s,P,F,thick=0,bevel=0,sub=0,off=1,seg=1,ang=35,hollow=False):
        me=bpy.data.meshes.new('m'); me.from_pydata([tuple(p) for p in P],[],[tuple(int(x) for x in f) for f in F]); ob=bpy.data.objects.new('m',me); bpy.context.collection.objects.link(ob)
        if sub: m=ob.modifiers.new('s','SUBSURF'); m.levels=sub
        if thick: m=ob.modifiers.new('t','SOLIDIFY'); m.thickness=thick; m.offset=off; m.use_even_offset=True; [me.materials.append(None) for _ in range(3)]; m.material_offset=1; m.material_offset_rim=2
        if bevel: m=ob.modifiers.new('b','BEVEL'); m.width=bevel; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=math.radians(ang); m.use_clamp_overlap=True
        e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q=A([v.co[:] for v in e.vertices]); G=[tuple(p.vertices) for p in e.polygons if not(hollow and thick and p.material_index==0)]; bpy.data.objects.remove(ob); return Q,G
    def grid(s,P,closed=False):
        n,m=P.shape[:2]; F=[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(n-1) for j in range(m if closed else m-1)]; return P.reshape(-1,3),F
    def orient(s,P,F,c):  # make faces look away from c
        f=A([P[list(q)].mean(0) for q in F]); n=A([np.cross(P[q[1]]-P[q[0]],P[q[2]]-P[q[1]]) for q in F]); return F if ((f-c)*n).sum()>0 else [q[::-1] for q in F]
    # ---- things to wear
    def shell(s,ch,t0,t1,a0,a1,off=.01,mat='steel',thick=.005,bevel=.0018,nu=None,nv=4,flare=0,w='mean',shape=None,sub=0,bulge=0):
        """a curved plate that follows the body from t0 (top) to t1, a0 to a1 (radians, 0 front). flare: how much the lower edge stands off. shape(u,v)->(dt,da)"""
        full=abs(a1-a0)>2*PI-.01; nu=nu or max(6,int(abs(a1-a0)*9)); at=s.chart(ch); u=np.linspace(0,1,nu+(0 if full else 1),endpoint=not full); v=np.linspace(0,1,nv+1); U,VV=np.meshgrid(u,v); t=t0+(t1-t0)*VV; a=a0+(a1-a0)*U
        if shape: dt,da=shape(U,VV); t=t+dt; a=a+da
        P=at(t,a,off+flare*VV+bulge*np.sin(PI*VV)); c=V(0,P[...,1].mean(),s.cz(P[...,1].mean())) if ch in('torso','dome') else s.h if ch=='head' else s.mid(ch); Q,F=s.grid(P,full); F=s.orient(Q,F,c)
        if thick or sub: Q,F=s.mods(Q,F,thick,bevel,sub,hollow=True)
        s.add(mat,Q,F,w); return P
    def mid(s,ch): q=ch[-1]; a,b=dict(arm=('arm','fore'),fore=('fore','hand'),thigh=('thigh','shin'),shin=('shin','foot'))[ch[:-1]]; return (s.B[IX[a+q]]+s.B[IX[b+q]])/2
    def tube(s,P,r,mat,w='skin',seg=6,n=None,closed=False,flat=1,twist=0):
        P=spline(P,n or len(P)*4,closed); T=unit(np.roll(P,-1,0)-np.roll(P,1,0)) if closed else unit(np.gradient(P,axis=0)); up=V(0,1,0) if abs(T[:,1]).mean()<.8 else V(0,0,1); R=[];u=unit(up-T[0]*(up@T[0])); n=len(P)
        for i in range(n): u=unit(u-T[i]*(u@T[i])); v=np.cross(T[i],u); rr=(r(i/(n-1)) if callable(r) else r); an=np.arange(seg)/seg*2*PI+twist*i; R.append(P[i]+rr*(np.cos(an)[:,None]*u+np.sin(an)[:,None]*v*flat))
        Q,F=s.grid(A(R),True); 
        if closed: m=len(R); F+=[((m-1)*seg+j,(m-1)*seg+(j+1)%seg,(j+1)%seg,j) for j in range(seg)]
        else: Q=np.r_[Q,[P[0],P[-1]]]; k=len(Q); F+=[(k-2,(j+1)%seg,j) for j in range(seg)]+[(k-1,(len(R)-1)*seg+j,(len(R)-1)*seg+(j+1)%seg) for j in range(seg)]
        c=P.mean(0); f=F[0]; F=F if (Q[list(f)].mean(0)-P[0])@np.cross(Q[f[1]]-Q[f[0]],Q[f[2]]-Q[f[1]])>0 else [q[::-1] for q in F]; s.add(mat,Q,F,w); return P
    def rope(s,P,r,mat,w='skin',n=None,closed=False,strands=3,turns=14):
        n=n or 90; P=spline(P,n,closed); T=unit(np.gradient(P,axis=0)); up=V(0,1,0); u=unit(np.cross(T,up)); v=np.cross(T,u)
        for k in range(strands): a=np.linspace(0,turns*2*PI,n,endpoint=not closed)+k*2*PI/strands; s.tube(P+(np.cos(a)[:,None]*u+np.sin(a)[:,None]*v)*r*.55,r*.62,mat,w,5,n,closed)
        return P
    def ball(s,c,r,mat,w='skin',sc=(1,1,1),n=8,rot=None):
        U=np.linspace(0,2*PI,n,endpoint=False);Vv=np.linspace(0,PI,n//2+2)[1:-1]; P=[V(0,1,0)]+[V(math.sin(v)*math.sin(u),math.cos(v),math.sin(v)*math.cos(u)) for v in Vv for u in U]+[V(0,-1,0)]; m=len(Vv); F=[(0,1+j,1+(j+1)%n) for j in range(n)]+[(1+i*n+j,1+(i+1)*n+j,1+(i+1)*n+(j+1)%n,1+i*n+(j+1)%n) for i in range(m-1) for j in range(n)]+[(1+m*n,1+(m-1)*n+(j+1)%n,1+(m-1)*n+j) for j in range(n)]; P=A(P)*r*A(sc)
        if rot is not None: P=P@A(rot).T
        s.add(mat,P+c,F,w); return s
    def plate(s,pts,depth,mat,pos,right,up,w,bevel=.0015,bend=0,holes=None):
        """a flat outline (x,y) made thick, standing at pos with its own right and up directions"""
        pts=A(pts,float); r=unit(V(*right)); u=V(*up); u=unit(u-r*(u@r)); nrm=np.cross(r,u); ar=np.sum(pts[:,0]*np.roll(pts[:,1],-1)-np.roll(pts[:,0],-1)*pts[:,1]); pts=pts if ar>0 else pts[::-1]; me=bmesh.new(); vs=[me.verts.new((p[0],p[1],0)) for p in pts]; f=me.faces.new(vs)
        bmesh.ops.triangulate(me,faces=[f]) if bend else None
        if bend: bmesh.ops.subdivide_edges(me,edges=me.edges[:],cuts=2,use_grid_fill=True)
        Q=A([v.co[:] for v in me.verts]); me.verts.index_update(); F=[[v.index for v in f.verts] for f in me.faces]; me.free(); Q[:,2]-=bend*Q[:,0]**2; Q,F=s.mods(Q,F,depth,bevel,0,1); s.add(mat,V(*pos)+Q[:,:1]*r+Q[:,1:2]*u+Q[:,2:]*nrm,F,w); return s
    def lathe(s,prof,mat,c=None,w='head',seg=40,a0=0,a1=2*PI,wob=None,thick=0,bevel=.001,sub=0):
        """rings (y, half width x, half depth z, dy, dz) round the head joint; wob(a,i)->(scale, dy)"""
        c=s.h if c is None else c; full=abs(a1-a0)>2*PI-.01; an=np.linspace(a0,a1,seg+(0 if full else 1),endpoint=not full); R=[]
        for i,r in enumerate(prof): y,x,z=r[:3]; dz=r[3] if len(r)>3 else 0; k,dy=(1,0) if wob is None else wob(an,i); R.append(np.stack([np.sin(an)*x*k,np.full(len(an),y)+dy,np.cos(an)*z*k+dz],-1)+c)
        Q,F=s.grid(A(R),full); F=s.orient(Q,F,c+V(0,.05,0))
        if thick or sub: Q,F=s.mods(Q,F,thick,bevel,sub)
        s.add(mat,Q,F,w); return A(R)
    def grow(s,part,off,mat,cuts=(),w=None,trim=None,tr=.004,smooth_=3,where=None):
        """a layer grown off a piece of clothing, cut straight with planes (point, normal: the side it points to is thrown away)"""
        ps=part if isinstance(part,(list,tuple)) else [part]; bm=bmesh.new(); src=[]
        for q in ps:
            d=s.b.p[q]; vs=[bm.verts.new(p) for p in d['p']]; 
            for t in d['i']:
                try: bm.faces.new([vs[k] for k in t])
                except ValueError: pass
        bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0008)
        if where: bmesh.ops.delete(bm,geom=[f for f in bm.faces if not where(A(f.calc_center_median()[:]))],context='FACES')
        for p,n in cuts: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=Vector(p),plane_no=Vector(n),clear_outer=True)
        bm.verts.ensure_lookup_table(); bm.verts.index_update(); P=A([v.co[:] for v in bm.verts]); F=[[v.index for v in f.verts] for f in bm.faces]; E=[[v.index for v in e.verts] for e in bm.edges if len(e.link_faces)==1]; nb=[[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]; bm.free()
        bd=set(k for e in E for k in e); d=np.concatenate([s.b.p[q]['p'] for q in ps]); dn=np.concatenate([s.b.p[q]['n'] for q in ps]); dw=np.concatenate([s.b.p[q]['w'] for q in ps]); tr_=cKDTree(d); dd,ii=tr_.query(P,k=4); k=1/(dd+.001); N=unit((dn[ii]*k[...,None]).sum(1)); ww=(dw[ii]*k[...,None]).sum(1); ww/=ww.sum(1,keepdims=True); Q=P+N*off
        for _ in range(smooth_): Q=A([Q[i] if i in bd or not nb[i] else Q[i]*.5+Q[nb[i]].mean(0)*.5 for i in range(len(Q))])
        for _ in range(4):  # straighten the rim
            adj={}; [adj.setdefault(a,[]).append(b) or adj.setdefault(b,[]).append(a) for a,b in E]; Q2=Q.copy(); [Q2.__setitem__(i,Q[i]*.5+Q[adj[i]].mean(0)*.5) for i in adj if len(adj[i])==2]; Q=Q2
        gap=((Q-P)*N).sum(1); Q=Q+N*np.maximum(0,off*.6-gap)[:,None]; w_=ww if w is None else w; s.add(mat,Q,F,w_)
        if trim:
            adj={}; [adj.setdefault(a,set()).add(b) or adj.setdefault(b,set()).add(a) for a,b in E]; seen=set()
            for st in list(adj):
                if st in seen: continue
                L=[st]; seen.add(st)
                while True:
                    nx=[x for x in adj[L[-1]] if x not in seen]
                    if not nx: break
                    L.append(nx[0]); seen.add(nx[0])
                pts=Q[L]; ln=np.linalg.norm(np.diff(pts,axis=0),axis=1).sum()
                if len(L)<8 or ln<.12: continue
                m=max(8,int(ln/.02)); cl=np.linalg.norm(pts[0]-pts[-1])<.05; sel=pts[np.linspace(0,len(L)-1,m,endpoint=not cl).astype(int)]; s.tube(sel,tr,trim,'skin',5,m*2,cl)
        return Q,F
    def mantle(s,e0,e1,a0,a1,off,mat,thick=.012,rag=0,seed=3,nv=8,flare=.01,w='skin',sub=0,front=0):
        """something over the shoulders: e0 at the neck down to e1 (angles seen from the chest)"""
        r=np.random.default_rng(seed); nu=max(12,int(abs(a1-a0)*10)); full=abs(a1-a0)>2*PI-.01; jag=r.random(nu+1)*rag; jag[-1]=jag[0]
        return s.shell('dome',e0,e1,a0,a1,off,mat,thick,.003,nu,nv,flare,w,(lambda U,v:(-(jag[(U*nu).round().astype(int)%len(jag)])*v**2+front*np.cos(a0+(a1-a0)*U)*v,0*U)),sub)
    def cape(s,mat,a0=1.35,length=.95,off=.03,e=.75,width=1.25,rag=0,frames=55,trim=None,nx=30,ny=34,seed=1,lin=None,sway=True,stiff=8,a1=None,clear=.015):
        """cloth pinned over the shoulders and dropped by Blender's cloth solver on to the body"""
        at=s.chart('dome'); a1=2*PI-a0 if a1 is None else a1; an=np.linspace(a0,a1,nx+1); top=at(np.full(nx+1,e),an,off); r=np.random.default_rng(seed); jag=r.random(nx+1)*rag; mid=V(0,0,s.cz(s.B[2][1])); P=[]
        d=unit((top-mid)*[1,0,1]); r0=np.linalg.norm((top-mid)*[1,0,1],axis=1); rr=np.maximum(1/np.sqrt((d[:,0]/(.40*width/1.3))**2+(d[:,2]/.27)**2),r0+.02); 
        for j in range(ny+1):   # out over the shoulders first, then straight down
            t=j/ny*length*(1-jag*(j/ny)); q=rr-r0; out=np.minimum(t/np.hypot(1,.35),q); down=np.where(out<q,t*.35/np.hypot(1,.35),q*.35+(t-q*np.hypot(1,.35))); P.append(top+d*out[:,None]+V(0,-1,0)*down[:,None])
        P=A(P); Q,F=s.grid(P); sc=bpy.context.scene; me=bpy.data.meshes.new('cape'); me.from_pydata([tuple(p) for p in Q],[],F); ob=bpy.data.objects.new('cape',me); sc.collection.objects.link(ob); vg=ob.vertex_groups.new(name='pin'); vg.add(list(range(nx+1)),1,'REPLACE'); vg.add(list(range(nx+1,2*nx+2)),.6,'REPLACE')
        bP=[s.P];bF=[s.I];o=len(s.P)
        for m,L in s.out.items():
            for q in L: bP.append(q[0]); bF.append(q[4]+o); o+=len(q[0])
        cm=bpy.data.meshes.new('body'); cm.from_pydata([tuple(p) for p in np.concatenate(bP)],[],[tuple(map(int,t)) for t in np.concatenate(bF)]); co=bpy.data.objects.new('body',cm); sc.collection.objects.link(co); co.modifiers.new('c','COLLISION'); co.collision.thickness_outer=clear; co.collision.cloth_friction=8
        c=ob.modifiers.new('cl','CLOTH'); z=c.settings; z.quality=7; z.mass=.35; z.tension_stiffness=z.compression_stiffness=stiff*3; z.shear_stiffness=stiff; z.bending_stiffness=.6; z.air_damping=2; z.vertex_group_mass='pin'; z.effector_weights.gravity=1; c.collision_settings.collision_quality=3; c.collision_settings.distance_min=.012; c.collision_settings.use_self_collision=False; sc.gravity=(0,-9.8,0); sc.frame_start=1; sc.frame_end=frames; c.point_cache.frame_end=frames
        for f in range(1,frames+1): sc.frame_set(f)
        ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q=A([v.co[:] for v in ev.vertices]); bpy.data.objects.remove(ob); bpy.data.objects.remove(co); assert np.isfinite(Q).all() and abs(Q).max()<4,'cape blew up'
        t=np.repeat(np.linspace(0,1,ny+1),nx+1); k=smooth(0,.75,t); w=np.zeros((len(Q),16)); w[:,2]=1-k; w[:,1]=k*.35; w[:,0]=k*.65; uv=np.stack([np.tile(np.linspace(0,1,nx+1),ny+1),t],1); F=s.orient(Q,F,V(0,Q[:,1].mean(),0)); s.add(mat+('~' if sway else ''),Q,F,w,uv)
        if trim:
            G=Q.reshape(ny+1,nx+1,3); [s.ribbon(L,.022,trim+('~' if sway else ''),wt,uu) for L,wt,uu in((G[-1],w.reshape(ny+1,nx+1,16)[-1],1),(G[:,0],w.reshape(ny+1,nx+1,16)[:,0],None),(G[:,-1],w.reshape(ny+1,nx+1,16)[:,-1],None))]
        return Q.reshape(ny+1,nx+1,3)
    def ribbon(s,L,wd,mat,w,t):
        T=unit(np.gradient(L,axis=0)); c=V(0,L[:,1].mean(),0); o=unit((L-c)*[1,0,1]); sd=unit(np.cross(T,o)); R=A([L+sd*wd*k+o*z for k,z in((-.5,.001),(-.45,.005),(.45,.005),(.5,.001))]).transpose(1,0,2); Q,F=s.grid(R); F=s.orient(Q,F,c); tt=np.linspace(0,1,len(L)) if t is None else np.full(len(L),t); s.add(mat,Q,F,np.repeat(w,4,0),np.stack([Q[:,0],np.repeat(tt,4)],1))
    def fringe(s,P,n,len_,mat,w='skin',r=.004,fan=.2,seed=2):
        """threads or tassels hanging from a line"""
        rr=np.random.default_rng(seed); P=spline(P,n)
        for p in P: o=unit(p*[1,0,1]-V(0,0,s.cz(p[1])))*fan*len_; L=len_*(.8+.3*rr.random()); s.tube([p,p+o*.6+V(0,-L*.5,0),p+o+V(rr.normal()*.006,-L,0)],lambda t:r*(1-.5*t),mat,w,4,5)
    def tassel(s,p,L,mat,w,knot=None):
        p=A(p,float); s.ball(p,L*.13,knot or mat,w,n=8); s.lathe([(0,L*.05,L*.05),(-L*.12,L*.12,L*.12),(-L*.5,L*.13,L*.13),(-L,L*.17,L*.17)],mat,p,w,10)
    def save(s):
        os.makedirs(W+'g',exist_ok=True); allP=[s.P]; allF=[s.I]; o=len(s.P); H={'p':{}}; blob=b''; tot=0
        for m,L in s.out.items():
            for q in L: allP.append(q[0]); allF.append(q[4]+o); o+=len(q[0])
        bv=BVHTree.FromPolygons([Vector(p) for p in np.concatenate(allP)],[tuple(map(int,t)) for t in np.concatenate(allF)]); rg=np.random.default_rng(1); D=unit(rg.normal(size=(14,3)))
        for k,(m,L) in enumerate(s.out.items()):
            P=np.concatenate([q[0] for q in L]);N=np.concatenate([q[1] for q in L]);w=np.concatenate([q[2] for q in L]);uv=np.concatenate([q[3] for q in L]);I=[];o=0; uv=uv if m.endswith('~') else uv*0
            for q in L: I.append(q[4]+o); o+=len(q[0])
            I=np.concatenate(I); ao=np.zeros(len(P))
            for i in range(len(P)):
                n=Vector(N[i]); p=Vector(P[i])+n*.003; h=0
                for d in D:
                    d=Vector(d); d=d if d@n>0 else -d
                    if bv.ray_cast(p,d,.16)[0] is not None: h+=1
                ao[i]=1-.62*h/len(D)
            assert len(P)<65536; tot+=len(I); c=(P.max(0)+P.min(0))/2; sc=float(abs(P-c).max()); o4=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,o4,1); ww/=ww.sum(1,keepdims=True); wi=np.round(ww*255).astype(int); wi[:,0]+=255-wi.sum(1); u0=uv.min(0); us=np.maximum(uv.max(0)-u0,1e-6); nv=len(P)
            i=I.ravel().astype('<u2'); i=np.r_[i,np.zeros(len(i)%2,'<u2')]; H['p'][f'g{k}']=dict(o=len(blob),n=nv,i=int(I.size),c=[round(float(x),4) for x in c],s=round(sc,5),u=[round(float(x),4) for x in(*u0,*us)],m='g:'+m)
            blob+=np.c_[((P-c)/sc*32767).round(),np.zeros(nv)].astype('<i2').tobytes()+np.c_[(N*127).round(),(ao*127).round()].astype('i1').tobytes()+((uv-u0)/us*65535).round().astype('<u2').tobytes()+o4.astype('u1').tobytes()+wi.astype('u1').tobytes()+i.astype('<u2').tobytes()
        H['b']=[]; h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4); z=gzip.compress(struct.pack('<I',len(h))+h+blob,9,mtime=0); open(W+f'g/{s.k}.bin','wb').write(z); print(s.k,'ok',tot,'tris',len(z)//1024,'KB',list(s.out))
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); import wardrobe
    for k in sys.argv[1:] or wardrobe.ALL: getattr(wardrobe,k)()
