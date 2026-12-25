"""Game bodies for everyone who doesn't wear a kimono: clothes are grown off the real body, skirts are dropped as cloth."""
import kimono as K
from kimono import *
from scipy.spatial import cKDTree
import scipy.sparse as sp
from faces import FACE
AS=('asian','male','young');CM=('caucasian','male','young');AF=('african','male','young')
WAR={
 'ninja':dict(b=(*AS,'average','average'),skin='young_asian_male'),
 'viking':dict(b=('caucasian','male','young','max','average'),skin='middleage_caucasian_male',hair='short02'),
 'musket':dict(b=(*CM,'average','average'),skin='young_caucasian_male',hair='short02'),
 'spain':dict(b=(*CM,'average','average'),skin='young_caucasian_male2',hair='short02'),
 'knight':dict(b=('caucasian','male','young','max','average'),skin='young_caucasian_male'),
 'zulu':dict(b=('african','male','young','max','average'),skin='young_african_male',hair='short01'),
 'oni':dict(b=('caucasian','male','young','max','max'),skin='middleage_caucasian_male'),
 'pink':dict(b=('asian','female','young','average','average'),skin='young_asian_female',face='neon_pink'),
 'wine':dict(b=('asian','female','young','average','average'),skin='young_caucasian_female',face='neon_wine',hair='ponytail01')}
NV='-nv' in sys.argv
def lap(Q,faces,it,lam=.5,hold=None):
    e=np.array([(f[q],f[(q+1)%len(f)]) for f in faces for q in range(len(f))]); A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(Q),)*2).tocsr(); A.data[:]=1; d=np.asarray(A.sum(1)).ravel(); lone=(d>0)[:,None]; d=np.maximum(d,1)
    for _ in range(it):
        D=(A@Q/d[:,None]-Q)*lam*lone; Q=Q+(D if hold is None else D*hold[:,None])
    return Q
def edgehold(fs,n):
    cnt={}
    for f in fs:
        for q in range(len(f)): e=tuple(sorted((f[q],f[(q+1)%len(f)]))); cnt[e]=cnt.get(e,0)+1
    h=np.ones(n)
    for e,k in cnt.items():
        if k==1: h[list(e)]=0
    return h
def norms(Q,fs):
    N_=np.zeros_like(Q)
    for f in fs:
        a=np.cross(Q[f[1]]-Q[f[0]],Q[f[2]]-Q[f[0]])
        if len(f)>3: a=a+np.cross(Q[f[2]]-Q[f[0]],Q[f[3]]-Q[f[0]])
        N_[f]+=a
    return N_/np.maximum(np.linalg.norm(N_,axis=1,keepdims=True),1e-9)
def shoefront(Q,fs,za):
    """one closed toe instead of five: hull the front of each foot and weld it to the boot"""
    import bmesh
    from scipy.spatial import ConvexHull
    VV=[tuple(x) for x in Q]; FF=[list(f) for f in fs]; me=bpy.data.meshes.new('b'); me.from_pydata(VV,[],FF); bm=bmesh.new(); bm.from_mesh(me); r=bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=0); bmesh.ops.triangulate(bm,faces=r['faces']); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.verts.ensure_lookup_table(); bm.verts.index_update()
    n0=len(fs); cap=[[v.index for v in f.verts] for f in bm.faces if all(v.is_valid for v in f.verts)]; have={frozenset(f) for f in FF}; cap=[f for f in cap if frozenset(f) not in have]; VV=[tuple(v.co) for v in bm.verts]
    for x_ in(1,-1):
        s=Q[(Q[:,0]*x_>0)&(Q[:,2]<za)]; tip=s[:,1].min()
        for y0,y1,zt in((-1,.075,.2),(.045,.12,.2),(.09,.165,.07)):
            q=s[(s[:,1]>tip+y0)&(s[:,1]<tip+y1)&(s[:,2]<zt)]; h=ConvexHull(q); c=q.mean(0); vs=[bm.verts.new(q[i]) for i in h.vertices]; m={int(i):k for k,i in enumerate(h.vertices)}
            for t in h.simplices:
                A,B_,C_=q[t]; t=t if np.cross(B_-A,C_-A)@(A-c)>0 else t[::-1]; bm.faces.new([vs[m[int(i)]] for i in t])
    bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('b',me); bpy.context.scene.collection.objects.link(o); r_=o.modifiers.new('r','REMESH'); r_.mode='VOXEL'; r_.voxel_size=.0055; m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); R=np.array([x.co[:] for x in m.vertices]); rf=[list(p.vertices) for p in m.polygons]
    ct=BVHTree.FromPolygons(VV,cap); bt=BVHTree.FromPolygons(VV,FF); dc=np.array([ct.find_nearest(Vector(x))[3] for x in R]); db=np.array([bt.find_nearest(Vector(x))[3] for x in R]); cut=(dc<.0055)&(dc<db-.0005)&(R[:,2]>za*.6); keep=[f for f in rf if not cut[f].all()]; u=np.unique(np.concatenate(keep)); mp=np.full(len(R),-1); mp[u]=np.arange(len(u)); keep=[[int(mp[i]) for i in f] for f in keep]; R=lap(R[u],keep,9,hold=edgehold(keep,len(u))); return R,keep
def go(name):
    c=WAR[name]; t0=time.time(); parts={}; bpy.ops.wm.read_factory_settings(use_empty=True); fem=c['b'][1]=='female'
    b=c['b']; ex=FACE.get(c.get('face',name),()); v=base(*b,ex); P=bl(v); jn=lambda n:bl(joint(v,n)); j=dict(neck=jn('neck'),sh=jn('l-shoulder'),el=jn('l-elbow'),ha=jn('l-hand'),pel=jn('pelvis'),kn=jn('l-knee'),an=jn('l-ankle'),head=jn('head')); we=j['pel'][2]+.10
    bodyF=[[i for i,_ in f] for g,f in F if g=='body']; bodyT=[f for g,f in F if g=='body']; nb=13380; W=W16[:nb]; kd=cKDTree(P[:nb]); C=np.array([P[f].mean(0) for f in bodyF]); FW=np.array([W[f].mean(0) for f in bodyF]); side=np.sign(C[:,0])
    m=mesh('bd',P[:nb],bodyF); NN=np.array([tuple(x.vector) for x in m.data.vertex_normals])
    def wts(Q,k=6,nr=None):
        if nr is not None:   # a sleeve listens to the arm and a coat side to the body, even where the two hang close together
            d,i=kd.query(Q,k=48); w=1/(d+.004)**2*np.clip((NN[i]*nr[:,None]).sum(2)+.25,.0005,1); w/=w.sum(1,keepdims=True); return (W[i]*w[...,None]).sum(1)
        d,i=kd.query(Q,k=k); w=1/(d+.004); w/=w.sum(1,keepdims=True); return (W[i]*w[...,None]).sum(1)
    def add(n,Q,faces,uv,Wf,mat,tris=None,corner=False):
        me=bpy.data.meshes.new(n); me.from_pydata([tuple(map(float,x)) for x in Q],[],[list(map(int,(a if not corner else [t[0] for t in a]))) for a in faces]); l=me.uv_layers.new(name='uv'); q=0
        for a in faces:
            for t in a: l.data[q].uv=uv[t[1]] if corner else uv[t]; q+=1
        o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o); me.shade_smooth(); o.modifiers.new('t','TRIANGULATE'); nt=sum(len(a)-2 for a in faces)
        if tris and nt>tris: dm=o.modifiers.new('d','DECIMATE'); dm.ratio=tris/nt; o.modifiers.new('t2','TRIANGULATE')
        m2=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m2.calc_loop_triangles(); ul=m2.uv_layers.active.data; key={};p=[];u=[];I=[]
        for t in m2.loop_triangles:
            for li,vi in zip(t.loops,t.vertices):
                a=tuple(np.round(ul[li].uv,4)); k=(vi,a)
                if k not in key: key[k]=len(p); p.append(tuple(m2.vertices[vi].co)); u.append(a)
                I.append(key[k])
        p=np.array(p); hi=np.array([tuple(x.vector) for x in me.vertex_normals]); nq=hi[cKDTree(Q).query(p)[1]]; parts[n]=dict(p=p,n=nq,uv=np.array(u),i=np.array(I),w=wts(p,nr=nq) if Wf is wts and mat!='skin' else Wf(p),mat=mat)
    solid=[]; order=[]; skinT=BVHTree.FromPolygons([tuple(x) for x in P[:nb]],bodyF)
    def shell(n,keep,off,mat,smooth=4,tris=1500,rough=0,W_=None,edge=.85):
        """a piece of clothing grown off the body: chosen faces, pushed out, relaxed until it hangs like cloth, edges turned in"""
        # soften the outline first: how much each point of the body belongs to the garment
        kf=np.asarray(keep,float); num=np.zeros(nb); den=np.zeros(nb)
        for f,k_ in zip(bodyF,kf): num[f]+=k_; den[f]+=1
        fld=num/np.maximum(den,1); thin=n in('mask','hood','gorget','wrist','glove','hands','cuff'); fld=lap(np.repeat(fld[:,None],3,1),bodyF,3 if thin else 9)[:,0]; keep=np.array([fld[f].max()>.5 for f in bodyF])
        fi=np.where(keep)[0]; us=np.unique(np.concatenate([bodyF[i] for i in fi])); mp=np.full(nb,-1); mp[us]=np.arange(len(us)); fs=[[int(mp[i]) for i in bodyF[k]] for k in fi]; sb=16 if name=='wine' and n=='top' else 45 if n in('boots','shoes','feet','greave') else 70 if n in('top','tabtop','surtop','mail','plate','fur','mask','und','mailtop','gorget') else 2 if n in('glove','hands','hood','coif') else 14; Q0=lap(P[us],fs,sb,hold=np.where(np.isin(np.arange(len(us)),[i for i in range(len(us))]),1.,1.)*edgehold(fs,len(us))); gn=norms(Q0,fs)
        if sb==70:   # keep the smoothed cloth outside the body everywhere, without following every bump
            m_=np.maximum(0,((P[us]-Q0)*gn).sum(1)); E_=np.array(sorted({tuple(sorted((f[q],f[(q+1)%len(f)]))) for f in fs for q in range(len(f))}))
            for _ in range(6): k_=m_.copy(); np.maximum.at(k_,E_[:,0],m_[E_[:,1]]*.93); np.maximum.at(k_,E_[:,1],m_[E_[:,0]]*.93); m_=k_
            Q0=Q0+gn*lap(np.repeat(m_[:,None],3,1),fs,12)[:,:1]
        if n=='top' and fem: Q0=lap(Q0,fs,120,hold=edgehold(fs,len(us))*np.clip((j['sh'][2]-.02-Q0[:,2])/.05,0,1)*np.clip(1-3*W[us][:,[4,5,7,8]].sum(1),0,1)); gn=norms(Q0,fs); Q0=Q0+gn*(.012 if name=='pink' else .006)
        if n in('boots','shoes','feet'):   # a last: one smooth shape round all the toes
            for x_ in(1,-1):
                sd=np.where((Q0[:,0]*x_>0)&(Q0[:,2]<j['an'][2]+.01))[0]; R_=Q0[sd].copy(); zc=.035; dr=np.linspace(0,2*np.pi,28,endpoint=False); D_=np.stack([np.cos(dr),np.sin(dr)],1); y1,y0=R_[:,1].max(),R_[:,1].min()
                for i_,v_ in zip(sd,R_):
                    w_=R_[abs(R_[:,1]-v_[1])<.017]; c_=np.array([(w_[:,0].max()+w_[:,0].min())/2,(w_[:,2].max()+w_[:,2].min())/2]); h_=((w_[:,[0,2]]-c_)@D_.T).max(0); a_=np.array([v_[0],v_[2]])-c_; l_=np.linalg.norm(a_)
                    if l_<1e-5: continue
                    c2=(a_/l_)@D_.T; r_=(h_/np.maximum(c2,.08)).min(); t_=np.clip((j['an'][2]+.01-v_[2])/.03,0,1); Q0[i_,[0,2]]=v_[[0,2]]*(1-t_)+(c_+a_/l_*max(r_,l_))*t_
            Q0=lap(Q0,fs,6,hold=edgehold(fs,len(us))); gn=norms(Q0,fs)
        if n=='trunkhose': off=off*np.clip(abs(Q0[:,0])/.08,.12,1)   # not so full between the legs, or the two sides cross
        Q=Q0+gn*(off[:,None] if n=='trunkhose' else off)
        cnt={}
        for f in fs:
            for q in range(len(f)): e=tuple(sorted((f[q],f[(q+1)%len(f)]))); cnt[e]=cnt.get(e,0)+1
        bd=np.zeros(len(us),bool); 
        for e,k in cnt.items():
            if k==1: bd[list(e)]=True
        Q=lap(Q,fs,smooth,hold=np.where(bd,.6,1.)); d=((Q-Q0)*gn).sum(1); Q+=gn*np.maximum(0,off*.55-d)[:,None]
        if n in('top','tabtop','surtop','mail','plate','und','mailtop'):   # no chest points through cloth or steel
            for x_ in(1,-1):
                ch=np.where((P[:nb][:,0]*x_>.05)&(P[:nb][:,0]*x_<.16)&(P[:nb][:,2]<j['sh'][2]-.04)&(P[:nb][:,2]>j['sh'][2]-.26))[0]; c_=P[ch[P[ch][:,1].argmin()]]; di=np.linalg.norm(Q-c_,axis=1); ids=np.where(di<.12)[0]; w_=np.clip((.12-di[ids])/.06,0,1)
                a_=np.zeros(len(Q)); [a_.__setitem__(f_,a_[f_]+np.linalg.norm(np.cross(Q[f_[1]]-Q[f_[0]],Q[f_[2]]-Q[f_[0]]))) for f_ in fs]; m_=Q.copy()
                for i_ in ids: d_=np.linalg.norm(Q-Q[i_],axis=1); k_=np.exp(-(d_/.05)**2)*a_; m_[i_]=(Q*k_[:,None]).sum(0)/max(k_.sum(),1e-12)
                g_=gn[ids].mean(0); g_/=np.linalg.norm(g_); Q[ids]+=(m_[ids]-Q[ids])*w_[:,None]+g_*(.004*w_)[:,None]
        # every layer lies on the one below it
        under=BVHTree.FromPolygons([tuple(x) for q in solid for x in q[0]],[[i+o for i in a] for q,o in zip(solid,np.cumsum([0]+[len(q[0]) for q in solid])) for a in q[1]]) if solid else None
        def lift(p_,g_,far=.06):
            best=0.
            if under is None or n=='mask': return best
            v_=Vector(g_); o_=Vector(p_)-v_*.004; s_=0.
            for _ in range(5):
                h=under.ray_cast(o_+v_*s_,v_,far-s_)
                if h[0] is None: break
                s_+=h[3]+.0004
                if h[1]@v_<-.2 and s_>.012: break   # that is the other arm or leg, not a layer under this one
                if h[1]@v_>.35: best=s_-.004
            return best
        nd=np.array([lift(a,b) for a,b in zip(Q0,gn)]); nd=np.where(nd>0,np.minimum(nd+.005,.05),0); d=((Q-Q0)*gn).sum(1); ls=np.where(nd>0,np.maximum(0,nd-d),0); up_=lap(np.repeat(ls[:,None],3,1),fs,5)[:,0]; Q+=gn*np.maximum(ls*.85,up_)[:,None]
        if rough: h=np.sin(Q[:,0]*61+Q[:,2]*37)*np.sin(Q[:,1]*53-Q[:,2]*29); Q+=gn*(h*rough)[:,None]
        # cut along the smooth outline
        fv=fld[us]; Q=list(Q); Q0=list(Q0); gn=list(gn); new={}; out_=[]
        def cutp(a,b):
            k_=(min(a,b),max(a,b))
            if k_ not in new:
                t=np.clip((.5-fv[k_[0]])/(fv[k_[1]]-fv[k_[0]]),.04,.96); new[k_]=len(Q)
                for L_ in(Q,Q0,gn): L_.append(L_[k_[0]]*(1-t)+L_[k_[1]]*t)
            return new[k_]
        for f in fs:
            for t_ in([f[0],f[1],f[2]],)+(([f[0],f[2],f[3]],) if len(f)>3 else ()):
                pg=[]
                for q in range(3):
                    a,b=t_[q],t_[(q+1)%3]
                    if fv[a]>.5: pg.append(a)
                    if (fv[a]>.5)!=(fv[b]>.5): pg.append(cutp(a,b))
                if len(pg)>2: out_.append(pg)
        Q,Q0,gn=map(np.array,(Q,Q0,gn)); u_=np.unique(np.concatenate([np.array(f) for f in out_])); m_=np.full(len(Q),-1); m_[u_]=np.arange(len(u_)); fs=[[int(m_[i]) for i in f] for f in out_]; Q,Q0,gn=Q[u_],Q0[u_],gn[u_]; bd=edgehold(fs,len(Q))==0
        
        for i in np.where(bd)[0]:   # the hem is turned in until it touches what is under it, so nobody can look inside
            v_=Vector(gn[i]); hs=[h for h in(T_.ray_cast(Vector(Q[i])+v_*.002,-v_,.08) for T_ in(under,skinT) if T_) if h[0] is not None and h[1]@v_>.1]; b_=np.array(min(hs,key=lambda h:h[3])[0]) if hs else Q0[i]; Q[i]=Q[i]*(1-edge)+(b_+gn[i]*.005)*edge
        be=[f[q:q+2] if q<len(f)-1 else [f[-1],f[0]] for f in fs for q in range(len(f))]; ce_={}
        for a,b in be: ce_[(min(a,b),max(a,b))]=ce_.get((min(a,b),max(a,b)),0)+1
        be=[list(e) for e,c_ in ce_.items() if c_==1]; Q=lap(Q,be,24 if n in('tabtop','surtop','plate','pauld','fur','gorget') else 10) if be else Q   # an even hem
        if n in('tabtop','surtop','plate','pauld','fur','top','mail'):   # no sharp corners sticking out beside it
            eg=np.array([(f[q],f[(q+1)%len(f)]) for f in fs for q in range(len(f))]); nr=bd.copy()
            for _ in range(4): k_=nr.copy(); np.logical_or.at(k_,eg[:,0],nr[eg[:,1]]); np.logical_or.at(k_,eg[:,1],nr[eg[:,0]]); nr=k_
            Q=lap(Q,fs,8,hold=(nr&~bd)*1.); Q=lap(Q,be,12); Q=lap(Q,fs,3,hold=(nr&~bd)*1.)
            for r_ in range(3):   # and still on top of the layer below
                pu=np.zeros(len(Q))
                for i in np.where(nr)[0]:
                    v_=Vector(gn[i]); hs=[(h,g2) for h,g2 in((T_.ray_cast(Vector(Q[i])+v_*.03,-v_,.045),.004 if bd[i] else .008) for T_ in(under,skinT) if T_) if h[0] is not None and h[1]@v_>.3]
                    if hs: pu[i]=max(0,max((np.array(h[0])-Q[i])@gn[i]+g2 for h,g2 in hs))
                Q=Q+gn*np.maximum(pu,lap(np.repeat(pu[:,None],3,1),fs,2)[:,0]*~bd)[:,None]
                if r_<2: Q=lap(Q,fs,2,hold=(nr&~bd)*1.)
        if n in('boots','shoes','feet'): Q,fs=shoefront(Q,fs,j['an'][2])
        order.append((n,Q,fs)); solid.append((Q,fs)); add(n,Q,fs,np.stack([Q[:,0]*2,Q[:,2]*2],1),W_ or wts,mat,tris); return Q,fs
    def surf(): 
        vs=[tuple(x) for x in P[:nb]];fs=[f for f in bodyF]
        for Q,f in solid: o=len(vs); vs+=[tuple(x) for x in Q]; fs=fs+[[i+o for i in a] for a in f]
        return BVHTree.FromPolygons(vs,fs)
    ax=j['pel'][1]
    def ringr(t_,z,sg,r0=.12,hands=False):
        rr=[]
        for i in range(sg): t=i/sg*2*np.pi; d=Vector((np.sin(t),-np.cos(t),0)); h=t_.ray_cast(Vector((0,ax+.005,z))+d*.42,-d,.42); rr.append(.42-h[3] if h[0] else r0)
        rr=np.array(rr)
        for _ in range(4): rr=np.maximum(rr,(np.roll(rr,1)+np.roll(rr,-1))/2)
        ff=np.fft.rfft(rr); ff[7:]=0; return np.fft.irfft(ff,sg)
    trunk=[f for f,w in zip(bodyF,FW) if w[[0,1,2,10,13,11,14]].sum()>.6]
    def tsurf(): 
        vs=[tuple(x) for x in P[:nb]];fs=list(trunk)
        for Q,f in solid:
            o=len(vs); w=wts(Q); ok=w[:,[4,5,6,7,8,9]].sum(1)<.3; vs+=[tuple(x) for x in Q]; fs=fs+[[i+o for i in a] for a in f if all(ok[i] for i in a)]
        return BVHTree.FromPolygons(vs,fs)
    def lw(p):
        z=p[:,2]; W_=np.zeros((len(p),16)); hz,kz=j['pel'][2],j['kn'][2]; a=np.clip((hz+.02-z)/.16,0,1); k=np.clip((kz+.1-z)/.22,0,1); sd=1/(1+np.exp(-p[:,0]/.05)); W_[:,0]=1-a; W_[:,10]=a*sd*(1-k*.75); W_[:,11]=a*sd*k*.75; W_[:,13]=a*(1-sd)*(1-k*.75); W_[:,14]=a*(1-sd)*k*.75; return W_
    hipw=lambda p:np.tile(np.eye(16)[0]*.6+np.eye(16)[1]*.4,(len(p),1)); only=lambda b:(lambda p:np.tile(np.eye(16)[b],(len(p),1)))
    def skirt(n,z0,z1,mat,flare=.3,pleat=.05,np_=12,tris=1800,sg=120,off=.012,frames=26):
        """cloth that hangs from the waist and falls under its own weight"""
        t_=tsurf(); r0=ringr(t_,z0,sg)+off; hz=min(z0,j['pel'][2]-.06); r1=np.maximum(ringr(t_,hz,sg)+off,r0); nn=max(12,int((z0-z1)/.022)); t=np.arange(sg)/sg*2*np.pi; rows=[]
        for k in range(nn):
            q=k/(nn-1); z=z0+(z1-z0)*q; rr=r0+(r1-r0)*min(1,(z0-z)/max(z0-hz,.01) if z0>hz else 1); rr=rr*(1+flare*q)*(1+pleat*min(1,q*3)*np.cos(t*np_)); rows+=list(np.stack([np.sin(t)*rr,ax+.005-np.cos(t)*rr,np.full(sg,z)],1))
        pin=np.zeros(len(rows)); pin[:sg*2]=1; uv=np.array([[i/sg*2,k/nn] for k in range(nn) for i in range(sg)]); o=mesh(n,np.array(rows),tube(range(nn),sg),uv)
        if 'bdc' not in bpy.data.objects: bc=mesh('bdc',P[:nb],bodyF); bc.name='bdc'; bc.modifiers.new('col','COLLISION'); bc.collision.thickness_outer=.012; bc.collision.cloth_friction=12
        fs=tube(range(nn),sg); on=o.name
        if NV and frames>5:
            import subprocess; tri=lambda G:np.array([(f[0],f[i],f[i+1]) for f in G for i in range(1,len(f)-1)]); tmp=f'nvt/{name}_{n}'; os.makedirs('nvt',exist_ok=True); np.savez(tmp+'.npz',V=np.array(rows),F=tri(fs),pin=pin,BV=P[:nb],BF=tri(bodyF),bend=.004); r=subprocess.run(['../nv/v/bin/python','../nv/drape.py',tmp+'.npz',tmp+'.npy',str(frames/26)],capture_output=True,text=True,timeout=170); print(n,r.stdout[-200:],r.stderr[-300:]); Q=np.load(tmp+'.npy').astype(float)
        else: sim(o,pin,bend=.8,stiff=12,mass=.3,selfc=False); run(frames); Q=result(o) 
        for x in list(bpy.data.objects):
            if x.name==on: bpy.data.objects.remove(x)
        if skq and n!='tasset':   # a second skirt hangs outside the first
            uT=BVHTree.FromPolygons([tuple(x) for x in skq[-1][0]],skq[-1][1])
            for i,x in enumerate(Q):
                r_=np.array([x[0],x[1]-ax-.005,0]); l_=np.linalg.norm(r_); r_/=max(l_,1e-6); h=uT.ray_cast(Vector((r_[0]*.6,ax+.005+r_[1]*.6,x[2])),Vector(-r_),.6)
                if h[0] is not None and l_<.6-h[3]+.010: Q[i]=np.array([0,ax+.005,x[2]])+r_*(.6-h[3]+.010)
            Q=lap(Q,fs,2,hold=edgehold(fs,len(Q)))
        order.append((n,Q,fs)); add(n,Q,fs,uv,lw,mat,tris); return Q,fs
    def cross(zc,w,wide,up_,down,mat):
        t_=tsurf(); r_=[]
        for n,(x0,x1,z0,z1) in dict(crossV=(-w/2,w/2,zc-down,zc+up_),crossH=(-wide/2,wide/2,zc-w/2,zc+w/2)).items():
            nx,nz=(4,24) if n=='crossV' else (20,4); Q=[]
            for k in range(nz+1):
                for i in range(nx+1):
                    x=x0+(x1-x0)*i/nx; q=z0+(z1-z0)*k/nz; h=t_.ray_cast(Vector((x,-1,q)),Vector((0,1,0)),1.5); Q.append((x,(h[0].y if h[0] else ax-.1)-.005,q))
            fa=[(k*(nx+1)+i,k*(nx+1)+i+1,(k+1)*(nx+1)+i+1,(k+1)*(nx+1)+i) for k in range(nz) for i in range(nx)]; Q=lap(np.array(Q),fa,3); add(n,Q,fa,Q[:,[0,2]],wts,mat)
    def belt(n,z,h,mat,off=.006,th=.008,sg=48):
        t_=tsurf() if not skq else BVHTree.FromPolygons([tuple(x) for q in skq for x in q[0]]+[tuple(x) for x in P[:nb]],[[i+o for i in f] for q,o in zip(skq,np.cumsum([0]+[len(q[0]) for q in skq])) for f in q[1]]+[[i+sum(len(q[0]) for q in skq) for i in f] for f in trunk]); r=np.maximum.reduce([ringr(t_,z+h/2,sg),ringr(tsurf(),z+h/2,sg)]+([ringr(t_,z,sg)] if skq else []))+off; t=np.arange(sg)/sg*2*np.pi; Q=[]
        for dz,o in((.004,-.03),(0,0),(.003,th),(h/2,th*1.2),(h-.003,th),(h,0),(h-.004,-.03)): Q+=list(np.stack([np.sin(t)*(r+o),ax+.005-np.cos(t)*(r+o),np.full(sg,z+dz)],1))
        add(n,np.array(Q),tube(range(7),sg),np.array([[i/sg*2,k/7*.2] for k in range(7) for i in range(sg)]),hipw,mat); return r
    skq=[]
    torso=FW[:,[0,1,2]].sum(1); up=FW[:,[4,7]].sum(1); fo=FW[:,[5,8]].sum(1); hd=FW[:,3]; hn=FW[:,[6,9]].sum(1); th=FW[:,[10,13]].sum(1); shn=FW[:,[11,14]].sum(1); ft=FW[:,[12,15]].sum(1); z=C[:,2]; fr=C[:,1]; X=abs(C[:,0]); nz=j['neck'][2]; helper=lambda *a:None
    trunkm=(torso+hd>.5)&(z<nz+.005); body_=(torso>.35)&(z<nz+.01)&(hn+fo<.1); armU=(up>.3)&(fo<.65); armF=(fo>.35)&(hn<.55); leg=(th+shn>.4)&(ft<.5)|(FW[:,0]>.4)&(z<we); bare=np.zeros(len(C),bool)
    hide=np.zeros(len(C),bool); eye=j['head'][2]+.0
    ez=np.mean([P[list(GV['helper-%s-eye'%s])][:,2].mean() for s in 'lr']); ey=min(P[list(GV['helper-l-eye'])][:,1])
    trous=lambda n,off,mat,sm=8,tris=1500,zlo=None: shell(n,leg&((z>zlo) if zlo else True),off,mat,sm,tris)
    if name=='ninja':
        trous('legs',.020,'lower',10); shell('top',body_|armU|armF,.013,'main',7,2400); shell('feet',(ft+shn>.5)&(z<j['an'][2]+.17),.007,'wrap',2,900); shell('gaunt',armF&(up<.2),.017,'leather',4,500); skq.append(skirt('tails',we+.02,j['pel'][2]-.15,'main',.10,.0,8,700)); belt('belt',we-.02,.075,'belt',.004)
        hk=(hd>.3)&(z>nz-.03)&~((abs(z-ez)<.0215)&(fr<ey+.055)); shell('hood',hk,.0085,'hood',5,1700,edge=.8); shell('mask',(hd>.3)&(z<ez-.012)&(z>nz-.02)&(fr<ey+.09),.0125,'hood',8,500); hide|=~((hd>.3)&(abs(z-ez)<.05)|(hn>.3))
    if name=='viking':
        trous('legs',.017,'lower',6); shell('boots',(ft+shn>.5)&(z<j['kn'][2]-.09),.016,'leather',4,1300); shell('und',body_,.009,'main',6,900); shell('slv',(armU|armF)&(hn<.35),.012,'main',5,1000); shell('mail',body_|(up>.45)&(fo<.25),.019,'mail',9,2200); skq.append(skirt('tunic',we+.01,j['kn'][2]+.07,'main',.32,.05,13,1700)); skq.append(skirt('mailskirt',we+.015,j['pel'][2]-.16,'mail',.30,.03,11,1000,off=.018)); belt('belt',we-.015,.05,'leather',.004,.007); shell('brac',armF&(z<j['el'][2]-.03)&(hn<.25),.017,'leather',3,500); shell('fur',(torso+up>.5)&(z>j['sh'][2]-.015)&(z<nz+.02)&(X<j['sh'][0]+.055),.044,'fur',4,1000,.009); hide|=~((hd>.25)|(hn>.2)|(z>nz-.075)&(X<.10)&(up<.1))
    if name=='musket':
        trous('legs',.030,'lower',10,zlo=j['kn'][2]-.06); shell('boots',(ft+shn+th>.5)&(z<j['kn'][2]+.05),.019,'leather',6,1500); shell('cuff',(shn+th>.5)&(abs(z-j['kn'][2]-.04)<.06),.034,'leather',5,500); shell('top',body_&(up<.2),.012,'under',8,900); shell('slv',(armU|armF|(up>.12))&(hn<.3),.026,'shirt',7,1500); shell('wrist',armF&(z<j['ha'][2]+.11)&(hn<.5),.02,'shirt',2,400,.004)
        Q=skirt('tabard',we+.06,j['kn'][2]+.05,'main',.24,.035,9,1700,off=.016); skq.append(Q); shell('tabtop',body_&(z>we-.03)&(up<.55),.027,'main',9,1500); cross(j['sh'][2]-.10,.034,.15,.05,.23,'trim'); belt('belt',we-.01,.05,'leather',.003); hide|=~((hd>.25)|(hn>.2)|(z>nz-.075)&(X<.10)&(up<.1))
    if name=='spain':
        shell('hose',(th+shn>.4)&(ft<.5)|(FW[:,0]>.3)&(z<we-.03),.006,'under',2,1300); shell('shoes',(ft>.4)&(z<j['an'][2]+.03),.009,'leather',2,700); shell('trunkhose',leg&(z>j['kn'][2]+.17),.055,'main',12,1300,.006); shell('und',body_,.010,'main',6,1000); shell('slvF',armF&(hn<.35),.012,'main',3,700); shell('slvU',armU,.034,'main',9,1100,.004); shell('plate',body_&(z>we-.055)&(up<.42),.024,'steel',16,1700); skq.append(skirt('tasset',we+.0,j['pel'][2]-.09,'steel',.16,.0,8,500,off=.030,frames=4)); belt('belt',we-.015,.04,'leather',.012); hide|=~((hd>.25)|(hn>.2)|(z>nz-.075)&(X<.10)&(up<.1))
    if name=='knight':
        shell('legs',leg,.013,'mail',4,1400); shell('greave',(shn>.5)&(z<j['kn'][2]-.0),.02,'steel',6,900); shell('knee',(abs(z-j['kn'][2])<.055)&(th+shn>.6)&(fr<j['kn'][1]+.02),.036,'steel',4,300); shell('shoes',(ft>.4)&(z<j['an'][2]+.05),.012,'steel',3,800); shell('slv',(armU|armF)&(hn<.35),.015,'mail',5,1500); shell('hands',hn>.3,.006,'steel',1,1400); shell('vamb',armF&(z<j['el'][2]-.02),.022,'steel',4,600)
        shell('mailtop',body_|(up>.4)&(fo<.2),.013,'mail',6,1300); shell('surtop',body_&(z>we-.03)&(up<.5),.024,'shirt',10,1500); shell('pauld',(up>.55)&(z>j['sh'][2]-.10)&(np.array([NN[f][:,0].mean() for f in bodyF])*side>-.15),.03,'steel',6,700); skq.append(skirt('surcoat',we+.03,j['kn'][2]-.16,'shirt',.22,.06,11,2000,off=.012)); cross(j['sh'][2]-.11,.05,.24,.09,.30,'main'); belt('belt',we-.02,.045,'leather',.004); shell('coif',(hd>.3)&(z>nz-.03)|(z>nz-.06)&(torso>.4)&(X<.14),.02,'mail',5,1300); hide[:]=True
    if name=='zulu':
        skq.append(skirt('hide',we-.012,j['pel'][2]-.20,'hide',.28,.05,10,900)); belt('belt',we-.045,.045,'leather',.004); hide|=(th>.8)&(z>j['pel'][2]-.06)&False
    if name=='oni':
        skq.append(skirt('tiger',we+.0,j['kn'][2]+.05,'tiger',.30,.07,9,1200)); belt('belt',we-.02,.07,'rope',.006,.02); 
    if name=='pink':
        leg|=(torso>.5)&(z<we-.02); trous('legs',.012,'lower',6); shell('boots',(ft+shn>.5)&(z<j['kn'][2]-.1),.015,'leather',3,1300); shell('top',(torso>.4)&(z<j['sh'][2]+.012)&(up<.42)&(z>we-.06),.019,'main',5,1900); belt('belt',we-.05,.05,'leather',.004); shell('glove',(armF|(hn>.3))&(z<j['el'][2]-.12)&(side>0),.007,'leather',1,1200)
        hide|=(torso>.4)&(z<j['sh'][2]-.07)&(up<.15)|leg|(ft>.4)
    if name=='wine':
        leg|=(torso>.5)&(z<we-.02); trous('legs',.009,'lower',4,1700); shell('boots',(ft+shn>.5)&(z<j['kn'][2]-.04),.013,'leather',3,1400); shell('glove',hn>.3,.004,'leather',0,1300); shell('top',(body_|armU|armF)&(hn<.4)&((z>we-.035)|(up+fo>.4)),.0085,'rib',4,3200); belt('belt',we-.05,.045,'leather',.004); hide|=~((hd>.25))
    collarw=lambda p:np.tile(np.eye(16)[2]*.75+np.eye(16)[3]*.25,(len(p),1))
    if name in('pink','wine','spain'):   # tall stand collar
        sg=44; n_=j['neck']; Q=[]; zz=[-.026,-.01,.012,.034,.054,.062,.052] if name=='wine' else [-.066,-.05,-.03,-.012,.006,.02,.026,.018] if name=='spain' else [-.03,-.012,.01,.034,.052,.058,.048]; 
        cT=BVHTree.FromPolygons([tuple(x) for q in solid for x in q[0]]+[tuple(x) for x in P[:nb]],[[i+o for i in a] for q,o in zip(solid,np.cumsum([0]+[len(q[0]) for q in solid])) for a in q[1]]+[[i+sum(len(q[0]) for q in solid) for i in a] for a in bodyF])
        def rest_(t,z_): d=Vector((np.sin(t),-np.cos(t),0)); h=cT.ray_cast(Vector((0,n_[1]-.004,z_))+d*.2,-d,.2); return min(.2-h[3],.115) if h[0] else .07
        foot=[[rest_(i/sg*2*np.pi,n_[2]+.012+dz) for i in range(sg)] for dz in zz]; foot=[np.fft.irfft(np.r_[np.fft.rfft(np.array(a))[:11],np.zeros(sg//2-10)],sg) for a in foot]
        for k,dz in enumerate(zz):
            for i in range(sg):
                t=i/sg*2*np.pi; r=.064+(.026 if k==0 else .010 if k==1 else .003+.004*np.sin(k*2.6)*(name=='pink')); r+=.004*(k>=4)-.006*(k==6)
                if name=='spain': r=foot[k][i]*(1 if k<4 else 1.02)+[.000,.024,.024,.017,.012,.018,.021,.012][k]; Q.append((np.sin(t)*r,n_[1]-.004-np.cos(t)*r,n_[2]+.012+dz)); continue
                if k<2: r=foot[k][i]+(.002 if k==0 else .007); Q.append((np.sin(t)*r,n_[1]-.004-np.cos(t)*r,n_[2]+.012+dz)); continue
                Q.append((np.sin(t)*r*1.02,n_[1]-.004+.10*dz-np.cos(t)*r*(1.12+.07*max(0,np.cos(t))),n_[2]+.012+dz-(.026*max(0,np.cos(t))**2*(k>2))))
        add('collar',np.array(Q),tube(range(len(zz)),sg),np.array([[i/sg*2,k/7*.3] for k in range(len(zz)) for i in range(sg)]),collarw,dict(pink='leather',wine='rib',spain='steel')[name])
    show=[bodyT[i] for i in np.where(~hide)[0]]; low=nz-.055; hf=[f for f,i in zip(show,np.where(~hide)[0]) if C[i][2]>low]; rf=[f for f,i in zip(show,np.where(~hide)[0]) if C[i][2]<=low]
    if hf: add('head',P,hf,VT,wts,'skin',7000 if name!='ninja' else 3500,True)
    if rf: add('limbs',P,rf,VT,wts,'skin',1500 if name not in('zulu','oni','pink') else 5200,True)
    if name!='knight':
        for s in 'lr':
            hv=P[list(GV['helper-%s-eye'%s])]; ce=(hv.max(0)+hv.min(0))/2; r=(hv.max(0)-hv.min(0))[2]/2; bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=12,radius=1); so=bpy.context.object; Q=np.array([x.co[:] for x in so.data.vertices]); fa=[list(p.vertices) for p in so.data.polygons]; Q=np.stack([Q[:,0],-Q[:,2],Q[:,1]],1); uv=np.stack([.5+Q[:,0]*.5,.5+Q[:,2]*.5],1); uv[Q[:,1]>0]=[.02,.02]; add('eye'+s,Q*r+ce,fa,uv,only(3),'eye')
        q,u,quad=fit('eyebrows/'+('eyebrow006' if fem else 'eyebrow001'),v); add('brow',bl(q),quad.tolist(),u,only(3),'brow',200)
    if c.get('hair'): q,u,quad=fit('hair/'+c['hair'],v); add('hair',bl(q),quad.tolist(),u,only(3),'hair:'+c['hair'],2600)
    if name=='wine': h=parts['hair']; hc=j['head']; t=h['i'].reshape(-1,3); m_=h['p'][t].mean(1); k_=~((m_[:,1]>hc[1]+.095)|((m_[:,2]<hc[2]-.035)&(m_[:,1]>hc[1]+.0))); h['i']=t[k_].ravel()
    # whatever lies wholly under another layer is taken away, so it can never come through when they move
    nm=[o[0] for o in order]; tg=[(n,k) for k,n in enumerate(nm)]+([('limbs',-1)] if name in('oni','zulu') else [])
    for n,k in tg:
        if n in('boots','shoes','feet','hands','glove') : continue
        d=parts[n]; p=d['p']; t=d['i'].reshape(-1,3); gone=np.zeros(len(t),bool)
        for n2,Q2,f2 in order[k+1:]:
            sk=n2 in('tails','tunic','mailskirt','tabard','surcoat','hide','tiger','tasset'); T2=BVHTree.FromPolygons([tuple(x) for x in Q2],f2); ed=Q2[edgehold(f2,len(Q2))==0]; kt=cKDTree(ed); hem=Q2[:,2].min()+(.17 if n2=='tails' else .10 if n!='limbs' else .07)
            if n=='limbs' and not sk or n2 in('pauld','tasset') or n in('surtop','tabtop','plate') and not sk: continue
            cv=np.zeros(len(p),bool)
            for i in np.unique(t[~gone]) if not gone.all() else []:
                x=p[i]
                if sk:
                    if x[2]<hem or x[2]>Q2[:,2].max()-.03 or (n in('slv','slvU','slvF','gaunt','wrist')): continue
                    r_=np.array([x[0],x[1]-ax-.005,0]); r_/=max(np.linalg.norm(r_),1e-6); h=T2.ray_cast(Vector(x-r_*.03),Vector(r_),.3); cv[i]=h[0] is not None and (n!='limbs' or d['w'][i][[4,5,6,7,8,9]].sum()<.1)
                else:
                    g_=d['n'][i]; h=T2.ray_cast(Vector(x-g_*.010),Vector(g_),.055); cv[i]=h[0] is not None and h[1].dot(Vector(g_))>.2 and kt.query(np.array(h[0]))[0]>.034
            gone|=cv[t].all(1)
        if gone.any(): print('under',n,int(gone.sum()),'of',len(t)); d['i']=t[~gone].ravel()
        if gone.all(): del parts[n]
    # how much sky each point sees
    vs=[];fs=[];o_=0
    for n,p in parts.items():
        if n in('brow','eyel','eyer'): continue
        vs+=[tuple(x) for x in p['p']]; fs+=[tuple(int(a)+o_ for a in t) for t in p['i'].reshape(-1,3)]; o_+=len(p['p'])
    bv=BVHTree.FromPolygons(vs,fs); rg=np.random.default_rng(3); D=rg.normal(size=(24,3)); D/=np.linalg.norm(D,axis=1,keepdims=True)
    def see(p,step=1,sg=1):
        ao=[]
        for x,nn in zip(p['p'][::step],p['n'][::step]*sg):
            s_=t_=0
            for d in D:
                k=d@nn
                if k<0: d=-d;k=-k
                t_+=k; h=bv.ray_cast(Vector(x+nn*.006),Vector(d),.5); s_+=k*(1 if h[0] is None else min(1,h[3]/.5)*.8)
            ao.append(s_/t_)
        return np.array(ao)
    for n,p in parts.items():
        if n in('tails','tunic','mailskirt','tabard','tasset','surcoat','hide','tiger','belt','collar') and see(p,9,-1).mean()>see(p,9).mean()+.02: p['n']=-p['n']; p['i']=p['i'].reshape(-1,3)[:,::-1].ravel().copy()
        p['ao']=see(p) if n!='brow' else np.ones(len(p['p']))
        if 'hair' in n: p['ao']=p['ao']**.6
    bn=dict(hips='pelvis',spine='spine-3',chest='spine-2',head='head',armL='l-shoulder',foreL='l-elbow',handL='l-hand',armR='r-shoulder',foreR='r-elbow',handR='r-hand',thighL='l-upper-leg',shinL='l-knee',footL='l-ankle',thighR='r-upper-leg',shinR='r-knee',footR='r-ankle')
    pickle.dump((parts,{k:v[list(GV['joint-'+q])].mean(0).tolist() for k,q in bn.items()},{'yb':0}),open(f'cast/{name}'+('_nv' if NV else '')+'.pkl','wb')); print(name,sum(len(p['i'])//3 for p in parts.values()),'tris',round(time.time()-t0,1))
if __name__=='__main__': go(sys.argv[1])
