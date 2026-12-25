import kimono as K
from kimono import *
from scipy.spatial import cKDTree
import scipy.sparse as sp
from war import lap as wlap,edgehold
from PIL import Image
CAST={'manb':dict(b=('african','male','young','average','average'),skin='middleage_african_male',hair='short01',g='robe'),'mali':dict(b=('african','male','young','average','average'),skin='young_african_male',g='robe'),'samurai':dict(b=('asian','male','young','average','average'),skin='young_asian_male',hair='ponytail01',g='hak'),
 'master':dict(b=('asian','male','old','average','average'),skin='old_asian_male',hair='ponytail01',g='hak'),
 'man':dict(b=('asian','male','young','average','average'),skin='middleage_asian_male',hair='short02',g='robe'),
 'lady':dict(b=('asian','female','young','average','average'),skin='young_asian_female',hair='ponytail01',g='robe'),
 'neon':dict(b=('asian','female','young','average','average'),skin='young_asian_female',hair='long01',c=['male_casualsuit05','shoes02'],hood=1),
 'citym':dict(b=('asian','male','young','average','average'),skin='young_asian_male',hair='short04',c=['male_elegantsuit01','shoes03']),
 'cityj':dict(b=('caucasian','male','young','average','average'),skin='young_caucasian_male',hair='short02',c=['male_casualsuit05','shoes01']),
 'cityf':dict(b=('asian','female','young','average','average'),skin='young_asian_female',hair='bob01',c=['female_elegantsuit01','shoes03'])}
from faces import FACE
def go(name):
    c=dict(CAST[name.split('_')[0]]); HQ='-hq' in sys.argv; c['b']=c['b']+((FACE.get({'lady':'lady_1','neon':'neon'}.get(name,name) if not HQ else name,()),) if 1 else ()); full=name; name=name.split('_')[0]; t0=time.time(); parts={}; g=c.get('g')
    if g=='hak': K.SLV=1.75 if name=='samurai' else 1.15
    if g=='robe': K.FLARE=.10 if 'lady'!=name else .02; K.PLEAT=.006; K.SLV=.8 if name in('man','manb') else 1.25; K.LEN=.1
    if name=='mali': K.FLARE=.42; K.PLEAT=.03; K.SLV=1.9; K.WS=1.35
    if g:
        ck=f'cast/sim_{name}.pkl'
        if os.path.exists(ck) and '-fresh' not in sys.argv: bpy.ops.wm.read_factory_settings(use_empty=True); _,_,out,j=pickle.load(open(ck,'rb')); ob={}; v=base(*c['b']); P=bl(v)
        else: v,P,body,ob,out,j=build(c['b']); pickle.dump((v,P,out,j),open(ck,'wb'))
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True); v=base(*c['b']); P=bl(v); ob={}; jn=lambda n:bl(joint(v,n)); j=dict(neck=jn('neck'),sh=jn('l-shoulder'),el=jn('l-elbow'),ha=jn('l-hand'),pel=jn('pelvis'),kn=jn('l-knee'),an=jn('l-ankle'))
    bodyF=[f for g_,f in F if g_=='body']; nb=13380; kd=cKDTree(P[:nb])
    NN=np.array([tuple(x.vector) for x in mesh('bdn',P[:nb],[[i for i,_ in f] for f in bodyF]).data.vertex_normals])
    def wts(Q,k=6,nr=None):
        if nr is not None:   # a sleeve listens to the arm and a coat side to the body, even where the two hang close together
            d,i=kd.query(Q,k=48); w=1/(d+.004)**2*np.clip((NN[i]*nr[:,None]).sum(2)+.25,.0005,1); w/=w.sum(1,keepdims=True); return (W16[i]*w[...,None]).sum(1)
        d,i=kd.query(Q,k=k); w=1/(d+.004); w/=w.sum(1,keepdims=True); return (W16[i]*w[...,None]).sum(1)
    def lap(Q,faces,it,lam=.5):
        import scipy.sparse as sp
        e=np.array([(f[q],f[(q+1)%len(f)]) for f in faces for q in range(len(f))]); A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(Q),)*2).tocsr(); A.data[:]=1; d=np.asarray(A.sum(1)).ravel()
        for _ in range(it): Q=Q+(A@Q/d[:,None]-Q)*lam
        return Q
    def add(n,Q,faces,uv,W,mat,tris=None,corner=False,smooth=0):
        if smooth: Q=lap(Q,faces,smooth)
        if HQ: parts[n]=dict(Q=np.array(Q,float),F=[[int(t[0]) for t in a] if corner else [int(t) for t in a] for a in faces],uv=np.array([uv[t[1]] if corner else uv[t] for a in faces for t in a]),mat=mat); return
        bpy.ops.object.select_all(action='DESELECT')
        m=bpy.data.meshes.new(n); m.from_pydata([tuple(map(float,x)) for x in Q],[],[list(map(int,(a if not corner else [t[0] for t in a]))) for a in faces]); l=m.uv_layers.new(name='uv'); q=0
        for a in faces:
            for t in a: l.data[q].uv=uv[t[1]] if corner else uv[t]; q+=1
        o=bpy.data.objects.new(n,m); bpy.context.scene.collection.objects.link(o); m.shade_smooth()
        o.modifiers.new('t','TRIANGULATE'); nt=sum(len(a)-2 for a in faces)
        if tris and nt>tris: dm=o.modifiers.new('d','DECIMATE'); dm.ratio=tris/nt; o.modifiers.new('t2','TRIANGULATE')
        dg=bpy.context.evaluated_depsgraph_get(); m2=o.evaluated_get(dg).to_mesh(); m2.calc_loop_triangles(); ul=m2.uv_layers.active.data; key={};p=[];u=[];I=[];src=[]
        for t in m2.loop_triangles:
            for li,vi in zip(t.loops,t.vertices):
                a=tuple(np.round(ul[li].uv,4)); k=(vi,a)
                if k not in key: key[k]=len(p); p.append(tuple(m2.vertices[vi].co)); u.append(a); src.append(tuple(m2.vertex_normals[vi].vector))
                I.append(key[k])
        p=np.array(p); hi=np.array([tuple(x.vector) for x in m.vertex_normals]); i0=cKDTree(Q).query(p)[1]; N=hi[i0]; W_=wts(p,nr=N) if mat.startswith('cl:') else W(p); parts[n]=dict(p=p,n=N,uv=np.array(u),i=np.array(I),w=W_,mat=mat)
    # body skin that shows
    zc=lambda f:np.mean([P[i][2] for i,_ in f]); hw=W16[:,[6,9]].sum(1); fw=W16[:,[12,15]].sum(1); hd=W16[:,3]; low=j['neck'][2]-.055
    fore=W16[:,[5,8]].sum(1); show=[f for f in bodyF if zc(f)>low and np.mean([hd[i] for i,_ in f])>.02 and (not g or np.mean([hd[i] for i,_ in f])>.3 or abs(np.mean([P[i][0] for i,_ in f]))<.078) or (g and zc(f)>j['neck'][2]-.17 and abs(np.mean([P[i][0] for i,_ in f]))<.078 and (zc(f)>j['neck'][2]-.04 or np.mean([P[i][1] for i,_ in f])<j['neck'][1])) or np.mean([hw[i] for i,_ in f])>.3 or (g or name=='cityf') and (np.mean([fore[i] for i,_ in f])>.5) or (g and np.mean([fw[i] for i,_ in f])>.3) or (name=='cityf' and zc(f)<.55)]
    cut_=j['neck'][2]-.18 if g else low; headF=[f for f in show if zc(f)>cut_ and np.mean([hw[i]+fore[i] for i,_ in f])<.3]; hs_=set(map(id,headF)); rest_=[f for f in show if id(f) not in hs_]; add('head',P,headF,VT,lambda p:wts(p),'skin',7000,True); add('limbs',P,rest_,VT,lambda p:wts(p),'skin',1500,True)
    eye=np.zeros(16); eye[3]=1; only=lambda b:(lambda p:np.tile(np.eye(16)[GB.index(b)],(len(p),1)))
    for s in 'lr':
        hv=P[list(GV['helper-%s-eye'%s])]; ce=(hv.max(0)+hv.min(0))/2; r=(hv.max(0)-hv.min(0))[2]/2; bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=12,radius=1); so=bpy.context.object; Q=np.array([x.co[:] for x in so.data.vertices]); fa=[list(p.vertices) for p in so.data.polygons]; Q=np.stack([Q[:,0],-Q[:,2],Q[:,1]],1); uv=np.stack([.5+Q[:,0]*.5,.5+Q[:,2]*.5],1); uv[Q[:,1]>0]=[.02,.02]; add('eye'+s,Q*r*1.0+ce,fa,uv,only('head'),'eye')
    def prox(kind,n,mat,tris,W,pn):
        q,u,quad=fit(kind+'/'+n,v); q=bl(q); add(pn,q,quad.tolist(),u,W,mat,tris)
    prox('eyebrows','eyebrow001' if c['b'][1]=='male' else 'eyebrow006','brow',200,only('head'),'brow'); prox('eyelashes',sorted(os.listdir('x_HumanGenWeb/data/proxies/eyelashes'))[0].split('.')[0],'lash',200,only('head'),'lash')
    if not HQ and c.get('hair'): prox('hair',c['hair'],'hair:'+c['hair'],3200,lambda p:np.where((p[:,2]<j['neck'][2]-.02)[:,None],wts(p)*.6+eye*.4,eye),'hair')
    if name=='lady' and not HQ:   # the tail is wound into a bun in the game
        h=parts['hair']; hc=bl(joint(v,'head')); t=h['i'].reshape(-1,3); m_=h['p'][t].mean(1); k_=~((m_[:,1]>hc[1]+.095)|((m_[:,2]<hc[2]-.035)&(m_[:,1]>hc[1]+.0))); h['i']=t[k_].ravel()
    if c.get('hood') and not HQ:   # tuck the hair that would come through the hood
        h=parts['hair']; cy=bl(joint(v,'head'))[1]; t=h['i'].reshape(-1,3); m_=h['p'][t].mean(1); k_=(m_[:,1]<cy-.035)|((m_[:,2]>j['neck'][2]+.05)&(m_[:,1]<cy+.03)); k_&=~((m_[:,1]>cy+.0)&(m_[:,2]<j['neck'][2]+.05)); h['i']=t[k_].ravel()
    for q_ in c.get('c',[]): prox('clothes',q_,'cl:'+q_,4200 if 'shoe' not in q_ else 900,wts,q_)
    allm=[(P[:nb],[[i for i,_ in f] for f in bodyF])]
    if g:
        def lw(p):
            z=p[:,2]; W_=np.zeros((len(p),16)); hz,kz=j['pel'][2],j['kn'][2]; a=np.clip((hz+.02-z)/.16,0,1); k=np.clip((kz+.1-z)/.22,0,1); sd=1/(1+np.exp(-p[:,0]/.045)); W_[:,0]=1-a; W_[:,10]=a*sd*(1-k*.75); W_[:,11]=a*sd*k*.75; W_[:,13]=a*(1-sd)*(1-k*.75); W_[:,14]=a*(1-sd)*k*.75; return W_
        def tw(p): w=wts(p,12); return w
        def sw(s):
            a,b=(4,5) if s>0 else (7,8)
            def f(p):
                w=wts(p,8); W_=np.zeros_like(w); t=np.clip((j['el'][2]+.04-p[:,2])/.08,0,1); W_[:,a]=1-t; W_[:,b]=t; W_[:,2]=np.clip(w[:,2],0,.5); W_[:,a]*=1-W_[:,2]; W_[:,b]*=1-W_[:,2]; return W_
            return f
        topQ=np.array(out['top'][0]); sgT,sgS=96,44; lim=j['sh'][0]+.004; ex_=np.abs(topQ[:,0])-lim; topQ[:,0]=np.where(ex_>0,np.sign(topQ[:,0])*(lim+ex_*.18),topQ[:,0]); topQ=wlap(topQ,out['top'][1],14,hold=np.clip((topQ[:,2]-(j['sh'][2]-.24))/.08,0,1)*edgehold(out['top'][1],len(topQ))); out['top']=(topQ,)+tuple(out['top'][1:])
        def frame(Q,sg,mu,mv):   # where on the flat cloth a point of the joined robe came from
            Q=np.asarray(Q); n_=len(Q)//sg; fq=tube(range(n_),sg); tr=BVHTree.FromPolygons([tuple(x) for x in Q],fq)
            def f(x):
                h=tr.find_nearest(Vector(x)); k,i=h[2]//sg,h[2]%sg; q=fq[h[2]]; A=Q[q[0]]; e=Q[q[1]]-A; g_=Q[q[3]]-A; d=np.array(h[0])-A; return h[3],i+np.clip(d@e/max(e@e,1e-9),0,1),(k+np.clip(d@g_/max(g_@g_,1e-9),0,1))*mv
            return f,fq,n_
        src=[]; obs=[]; caps=[]
        ttop=BVHTree.FromPolygons([tuple(x) for x in topQ],out['top'][1])
        for key in('top','slv1','slv-1'):
            Q=np.array(out[key][0]); sg=sgT if key=='top' else sgS; f,fq,n_=frame(Q,sg,1,1/((len(Q)//sg)-1)); src.append((f,sg)); s_=0 if key=='top' else 1 if key=='slv1' else -1
            if s_:   # the lower sleeve must hang clear of the body, or the two would be welded together
                for _ in range(2):
                    for i,x in enumerate(Q):
                        if x[2]<j['sh'][2]-.15:
                            h=ttop.find_nearest(Vector(x)); nr=h[1]; o_=np.array([h[0][0],h[0][1]-j['pel'][1],0]); nr=nr if nr@Vector(o_)>0 else -nr; d=(Vector(x)-h[0])@nr
                            if d<.02: Q[i]=x+np.array(nr)*(.02-d)
                for k in range(len(Q)//sg):   # a flat sleeve still has two sides
                    R_=Q[k*sg:(k+1)*sg]; m_=R_.mean(0); u_,s1,vt=np.linalg.svd(R_-m_,full_matrices=False); ax_=vt[1]; q_=(R_-m_)@ax_; a_=(R_-m_)@vt[0]; L_=max(np.abs(a_).max(),1e-4); want=.013*np.sqrt(np.clip(1-(a_/L_)**2,0,1))+.004; sg_=np.where(np.arange(sg)<sg/2,1,-1); side_=np.sign((q_*sg_).sum()) or 1; mid=np.zeros(sg)
                    for i in range(sg): o_=(sg-i)%sg; mid[i]=(q_[i]+q_[o_])/2
                    h_=(q_-mid)*sg_*side_; h_=np.maximum(h_,want); Q[k*sg:(k+1)*sg]=R_+((mid+h_*sg_*side_)-q_)[:,None]*ax_
                Q=wlap(Q,fq,2,hold=edgehold(fq,len(Q)))
                r0=Q[:sg]; c0=r0.mean(0); inn=[c0+(r0-c0)*k_+np.array([-s_*x_,0,z_]) for x_,z_,k_ in((.075,.012,.72),(.035,.008,.9))]; Q=np.concatenate([*inn,Q])
            n2=len(Q)//sg; fa=[list(q) for q in tube(range(n2),sg)]; V=[tuple(x) for x in Q]; e0=len(V); V+= [tuple(Q[:sg].mean(0)),tuple(Q[-sg:].mean(0))]; c1=[(e0,(i+1)%sg,i) for i in range(sg)]; c2=[(e0+1,(n2-1)*sg+i,(n2-1)*sg+(i+1)%sg) for i in range(sg)]; fa+=c1+c2; obs.append((V,fa)); caps.append((V,(c1 if not s_ else [])+c2))
        import bmesh
        from scipy.spatial import ConvexHull
        for s_,(V,fa) in zip((1,-1),obs[1:3]):   # a rounded shoulder that bridges body and sleeve
            a_=np.array(V[sgS*3:sgS*8]); a_=a_[a_[:,2]>a_[:,2].max()-.11]; b_=topQ[(topQ[:,0]*s_>j['sh'][0]-.055)&(topQ[:,2]>j['sh'][2]-.075)]; q=np.concatenate([a_,b_]); h=ConvexHull(q); mm=q.mean(0); f_=[]
            for t in h.simplices: A,B_,C_=q[t]; f_.append(list(map(int,t if np.cross(B_-A,C_-A)@(A-mm)>0 else t[::-1])))
            obs.append(([tuple(x) for x in q],f_))
        for V,fa in obs[1:3]:   # keep the hanging end of the sleeve in one volume even where its two sides cross
            nr=(len(V)-2)//sgS
            for k in range(int(nr*.5),nr-1):
                q=np.array(V[k*sgS:(k+2)*sgS]); mm=q.mean(0); u_,s1,vt=np.linalg.svd(q-mm,full_matrices=False); q=np.concatenate([q+vt[2]*.007,q-vt[2]*.007]); h=ConvexHull(q); obs.append(([tuple(x) for x in q],[list(map(int,t if np.cross(q[t[1]]-q[t[0]],q[t[2]]-q[t[0]])@(q[t[0]]-mm)>0 else t[::-1])) for t in h.simplices]))
        VV=[];FF=[]
        for V,fa in obs: o0=len(VV); VV+=V; FF+=[[i+o0 for i in f] for f in fa]
        me=bpy.data.meshes.new('robe'); me.from_pydata(VV,[],FF); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('robe',me); bpy.context.scene.collection.objects.link(o); r_=o.modifiers.new('r','REMESH'); r_.mode='VOXEL'; r_.voxel_size=.0065; dg=bpy.context.evaluated_depsgraph_get(); m=o.evaluated_get(dg).to_mesh(); Q=np.array([x.co[:] for x in m.vertices]); fr_=[list(p.vertices) for p in m.polygons]
        ct=[BVHTree.FromPolygons(V,c) for V,c in caps]; dcap=np.array([min(t.find_nearest(Vector(x))[3] for t in ct) for x in Q]); rs=[[f(x) for x in Q] for f,_ in src]; dsrc=np.array([[a[0] for a in r] for r in rs]); rn=np.array([tuple(x.vector) for x in m.vertex_normals]); al=np.array([abs(Vector(q)@min((t.find_nearest(Vector(x)) for t in ct),key=lambda h:h[3])[1]) for x,q in zip(Q,rn)]); cut=(dcap<.0062)&(dcap<dsrc.min(0)-.0005)&(al>.45); sg0=np.array([min(np.linalg.norm(x-(A_+(B_-A_)*np.clip((x-A_)@(B_-A_)/((B_-A_)@(B_-A_)),0,1.15))) for A_,B_ in ((j['el']*[s_,1,1],j['ha']*[s_,1,1]) for s_ in(1,-1))) for x in Q]); own=dsrc.argmin(0); cut&=(own==0)|(sg0<.075);   # sleeves are sewn shut below the hand
        keep=[f for f in fr_ if not cut[f].all()]
        # biggest connected piece only, then relax the weld line
        ec={}
        for f in keep:
            for q in range(len(f)): e=(f[q],f[(q+1)%len(f)]); ec[e]=1
        nx_={b:a for a,b in ec if (b,a) not in ec}; loops=[]   # boundary loops, walked backwards so a fan faces out
        while nx_:
            a0,b0=nx_.popitem(); L_=[a0,b0]
            while L_[-1] in nx_: L_.append(nx_.pop(L_[-1]))
            if L_[-1]==a0: L_.pop()
            loops.append(L_)
        ln=[sum(np.linalg.norm(Q[L_[i]]-Q[L_[i-1]]) for i in range(len(L_))) for L_ in loops]; big4=set(np.argsort(ln)[-4:]); print('loops',[round(x,2) for x in sorted(ln)[::-1]][:9])
        fillQ=[]
        for i_,L_ in enumerate(loops):
            if i_ in big4 or len(L_)<3: continue
            fillQ.append(Q[L_].mean(0)); ci=len(Q)+len(fillQ)-1; keep+=[[ci,L_[i],L_[i-1]] for i in range(len(L_))]
        if fillQ: Q=np.concatenate([Q,np.array(fillQ)]); ex=[[f(x) for x in fillQ] for f,_ in src]; rs=[r+e for r,e in zip(rs,ex)]; dsrc=np.concatenate([dsrc,np.array([[a[0] for a in r] for r in ex])],1)
        us=np.unique(np.concatenate(keep)); mp=np.full(len(Q),-1); mp[us]=np.arange(len(us)); keep=[[int(mp[i]) for i in f] for f in keep]; Q=Q[us]; dsrc=dsrc[:,us]; rs=[[r[i] for i in us] for r in rs]
        ed=np.array([(f[q],f[(q+1)%len(f)]) for f in keep for q in range(len(f))]); G_=sp.coo_matrix((np.ones(len(ed)),(ed[:,0],ed[:,1])),shape=(len(Q),)*2); from scipy.sparse.csgraph import connected_components as cc_; _,lab=cc_(G_,False); big=np.bincount(lab).argmax(); keep=[f for f in keep if lab[f[0]]==big]
        cls=dsrc.argmin(0); wt=np.stack([tw(Q),sw(1)(Q),sw(-1)(Q)]); W0=wt[cls,np.arange(len(Q))]; dist=lambda x:np.clip((np.abs(np.sort(dsrc,0)[1]-np.sort(dsrc,0)[0]))/.05,0,1)
        W0=wlap(W0,keep,34); W0=np.maximum(W0,0); W0/=W0.sum(1,keepdims=True); hold=1-dist(0)*.85; Q=wlap(Q,keep,26,hold=hold*edgehold(keep,len(Q)))
        # smooth, full shoulders: iron out the dents, then give back the roundness the iron took
        iw=np.clip((Q[:,2]-(j['sh'][2]-.30))/.10,0,1)*np.clip((np.abs(Q[:,0])-(j['sh'][0]-.09))/.05,0,1)*edgehold(keep,len(Q)); Q1=wlap(Q,keep,80,hold=iw)
        def nrm(q):
            a=np.zeros_like(q); fk=np.array([f[:3] for f in keep]); c_=np.cross(q[fk[:,1]]-q[fk[:,0]],q[fk[:,2]]-q[fk[:,0]]); [np.add.at(a,fk[:,m_],c_) for m_ in range(3)]; return a/np.maximum(np.linalg.norm(a,axis=1,keepdims=True),1e-9)
        n1=nrm(Q1); lost=((Q-Q1)*n1).sum(1); lost=wlap(np.repeat(lost[:,None],3,1),keep,140)[:,0]; Q=Q1+n1*(lost*iw)[:,None]
        bt_=BVHTree.FromPolygons([tuple(x) for x in P[:nb]],[[i for i,_ in f] for f in bodyF])
        for _ in range(3):   # the cloth always lies outside the skin
            for i,x in enumerate(Q):
                h=bt_.find_nearest(Vector(x),.03)
                if h[0] is not None:
                    d_=(Vector(x)-h[0])@h[1]
                    if d_<.007: Q[i]=x+np.array(h[1])*(.007-d_)
            Q=wlap(Q,keep,2,hold=edgehold(keep,len(Q)))
        cf=[]; UV=[]; 
        for f in keep:
            c_=np.bincount(cls[f],minlength=3).argmax(); sg=src[c_][1]; it=np.array([rs[c_][i][1] for i in f]); vt=[rs[c_][i][2] for i in f]
            if it.max()-it.min()>sg/2: it=np.where(it<sg/2,it+sg,it)
            q=[]
            for i,a_,b_ in zip(f,it,vt): UV.append((a_/sg*1.0,1-b_*.62) if c_==0 else (a_/sg*.62+2.,1-b_*.7)); q.append((i,len(UV)-1))
            cf.append(q)
        Q0r=Q; kq=cKDTree(Q); add('robe',Q,cf,np.array(UV),lambda p:W0[kq.query(p)[1]],'main',7000,True); print('robe',len(Q),len(keep),'open edges',int((edgehold(keep,len(Q))==0).sum()))
        Q,fa,uv=out['hak']; add('skirt',Q,fa,uv,lw,'lower' if g=='hak' else 'main',3800 if g=='hak' else 2000,smooth=1)
        ftop=out['top'][1]; tt=BVHTree.FromPolygons([tuple(x) for x in topQ],ftop); ax=j['pel'][1]
        def onto(x,z,back=False,off=.006):
            o=Vector((x,ax+(1 if back else -1)*.8,z)); h=tt.ray_cast(o,Vector((0,-1 if back else 1,0)),1.2); return np.array(h[0])+np.array([0,(1 if back else -1)*off,0]) if h[0] else None
        nk=j['neck']; we=j['waist']
        rb=BVHTree.FromPolygons([tuple(x) for x in Q0r],keep)
        def outside(q,gap):   # lift a point until it lies on the finished robe instead of cutting through it
            h=rb.find_nearest(Vector(q),.05)
            if h[0] is None: return q
            nr=np.array(h[1]); d_=(q-np.array(h[0]))@nr; return q+nr*max(0,gap-d_)
        def band(n,pts,w,mat,th=.006,W=None,lie=None):   # soft padded strip lying on the cloth
            pts=np.array(pts); n_=len(pts); 
            if lie is not None:
                for _ in range(6): pts[1:-1]=(pts[:-2]+pts[1:-1]*2+pts[2:])/4; pts=np.array([outside(p,lie) for p in pts])
                pts[-1]=2*pts[-2]-pts[-3]
            for _ in range(2): pts[1:-1]=(pts[:-2]+pts[1:-1]*2+pts[2:])/4
            tan=np.gradient(pts,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True); c0=np.stack([np.zeros(n_),np.full(n_,nk[1]+.01),pts[:,2]],1); nor=pts-c0; nor/=np.linalg.norm(nor,axis=1,keepdims=True); sd=np.cross(tan,nor); sd/=np.linalg.norm(sd,axis=1,keepdims=True); nor=np.cross(sd,tan); prof=[(-.5,-.4),(-.42,.7),(0,1),(.42,.7),(.5,-.4)]; Q=[];uv=[]
            for i in range(n_):
                for a,b in prof: q_=pts[i]+sd[i]*a*w+nor[i]*b*th; Q.append(q_ if lie is None else outside(q_,lie+(b+.4)*th)); uv.append((a*w*3,i/n_))
            fa=[(i*5+q,i*5+q+1,(i+1)*5+q+1,(i+1)*5+q) for i in range(n_-1) for q in range(4)]; add(n,np.array(Q),fa,np.array(uv),W or (lambda p:wts(p,12)),mat)
        def vee(s,off,dx=0,end=we+(.02 if name!='lady' else .11)):
            p=[]; nb_=nk+np.array([0,.0,.0]); R=.071
            for a in np.linspace(np.pi,.35*np.pi,8): p.append([s*np.sin(a)*(R+dx),nb_[1]+.012-np.cos(a)*-0-np.cos(a)*(R+dx)*1.0*-1*-1,nb_[2]+.028-.012*(1-np.cos(a-np.pi))])
            x0=s*(R+dx)*.86; z0=nk[2]-.0
            for t in np.linspace(.08,1,16):
                x=x0+( -s*.075-x0)*t; z=z0+(end-z0)*t; h=onto(x,z,off=off); 
                if h is not None and t<.3: k_=t/.3; h1=onto(x0+(-s*.075-x0)*.32,z0+(end-z0)*.32,off=off); h=np.array([x,p[7][1]*(1-k_)+h1[1]*k_,p[7][2]*(1-k_)+z*k_]) if h1 is not None else h
                if h is not None: p.append(h)
            return p
        # y sign: front is -y
        def fixy(p): return p
        for nme,off,dx,mat,cut in (('inR',.003,-.008,'inner',11),('inL',.006,-.008,'inner',11)):
            s=-1 if nme=='inR' else 1; band(nme,vee(s,off,dx)[:8+cut-6],.036,mat,.004)
        band('coR',vee(-1,.006,.006)[:8+7],.046,'collar',.006,lie=.001); band('coL',vee(1,.012,.006),.046,'collar',.006,lie=.005)
        # belt
        sg=64; rows=[]; hs=(.075 if name!='lady' else .15); zb=we+(-.012 if name!='lady' else .0); lt=BVHTree.FromPolygons([tuple(x) for x in np.concatenate([topQ,out['hak'][0]])],ftop+[[i+len(topQ) for i in f] for f in out['hak'][1]])
        for z,o_ in ((zb+.004,-.03),(zb,.0),(zb+.004,.011),(zb+hs*.5,.013),(zb+hs-.004,.011),(zb+hs,.0),(zb+hs-.004,-.03)):
            rr=[]
            for i in range(sg):
                t=i/sg*2*np.pi; d=Vector((np.sin(t),-np.cos(t),0)); o0=Vector((0,ax+.01,z)); h=lt.ray_cast(o0+d*.7,-d,.7); rr.append(.7-h[3] if h[0] else .15)
            rr=np.array(rr)
            for _ in range(5): rr=np.maximum(rr,(np.roll(rr,1)+np.roll(rr,-1))/2)
            ff=np.fft.rfft(rr); ff[5:]=0; rr=np.fft.irfft(ff,sg)+.006
            if rows: rr=np.minimum(rr,rr0*1.05)
            else: rr0=rr
            t=np.arange(sg)/sg*2*np.pi; rows+=list(np.stack([np.sin(t)*(rr+o_),ax+.01-np.cos(t)*(rr+o_),np.full(sg,z)],1))
        beltR=np.array(rows).reshape(7,sg,3)[1:6]; add('belt',np.array(rows),tube(range(7),sg),np.array([[i/sg*2,k/7*.2] for k in range(7) for i in range(sg)]),lambda p:np.tile(np.eye(16)[1]*.5+np.eye(16)[0]*.5,(len(p),1)),'belt')
        yb=beltR[2,sg//2,1]; hip=lambda p:np.tile(np.eye(16)[0]*.6+np.eye(16)[1]*.4,(len(p),1))
        def slab_(n,ctr,w,h,t,mat,rot=0,tx=0,taper=1):
            m=[]; nx,nz=6,4
            for side in (0,1):
                for k in range(nz+1):
                    for i in range(nx+1): a=i/nx-.5;b=k/nz-.5; e=1-(abs(a)*2)**6*.6-(abs(b)*2)**6*.6; m.append((a*w*(taper+(1-taper)*(b+.5)),(1 if side else -1)*t*.5*max(.1,e)-.0,b*h))
            m=np.array(m); R=rx([0,1,0],rot)@rx([1,0,0],tx); m=m@R.T+ctr; o=(nx+1)*(nz+1); fa=[]
            for side in (0,1):
                for k in range(nz):
                    for i in range(nx): a=side*o+k*(nx+1)+i; q=(a,a+1,a+nx+2,a+nx+1); fa.append(q if side else q[::-1])
            rim=[i for i in range(nx+1)]+[k*(nx+1)+nx for k in range(1,nz+1)]+[nz*(nx+1)+i for i in range(nx-1,-1,-1)]+[k*(nx+1) for k in range(nz-1,0,-1)]; fa+=[(rim[i],rim[(i+1)%len(rim)],rim[(i+1)%len(rim)]+o,rim[i]+o)[::1] for i in range(len(rim))]   # closed all round
            add(n,m,fa,np.array([[x[0]*2,x[2]*2] for x in m]),hip,mat)
        if name=='mali': pass
        elif g=='hak': slab_('ita',np.array([0,yb+.014,zb+hs+.02]),.24,.13,.014,'lower',0,-.12,1.25); slab_('kn1',np.array([0,beltR[2,0,1]-.012,zb+.03]),.11,.035,.03,'belt'); slab_('kn2',np.array([0.0,beltR[2,0,1]-.02,zb+.03]),.028,.075,.03,'belt')
        elif name=='lady': slab_('kn1',np.array([0,yb+.05,zb+.11]),.26,.2,.09,'belt'); 
        else: slab_('kn1',np.array([0,yb+.02,zb+.04]),.1,.07,.035,'belt',.3)
        allm+=[(out[k][0],out[k][1]) for k in out]
    if c.get('hood'):
        cx=bl(joint(v,'head'))+np.array([0,.01,.09]); hh=BVHTree.FromPolygons([tuple(x) for x in P],[[i for i,_ in f] for f in bodyF if zc(f)>low-.02]); nu,nv=40,26; Q=[];uv=[]
        for k in range(nv):
            e=np.radians(-72+k/(nv-1)*158)
            for i in range(nu):
                a=(i/(nu-1)-.5)*2; open_=np.radians(128 if e<.5 else 128-28*np.sin(min(1,(e-.5)/.9))); t=np.pi+a*open_; d=Vector((np.sin(t)*np.cos(e),-np.cos(t)*np.cos(e),np.sin(e))); h=hh.ray_cast(Vector(cx)+d*.6,-d,.6); r=.6-h[3] if h[0] else .11; r=max(min(r,.128 if e>-.6 else .165),.096)+.013+.010*np.sin(a*9+e*4)*(e<.2)+.02*max(0,-np.cos(t))*(e<.9); Q.append(cx+np.array(d)*r+np.array([0,.018*max(0,np.sin(e)),0])); uv.append((a,k/nv))
        fa=[(k*nu+i,k*nu+i+1,(k+1)*nu+i+1,(k+1)*nu+i) for k in range(nv-1) for i in range(nu-1)]; Q=np.array(Q); Q[:nu*3,2]-=.02
        Q=lap(Q,fa,3); o=mesh('hd',Q,fa); so=o.modifiers.new('s','SOLIDIFY'); so.thickness=.012; so.offset=1; dg=bpy.context.evaluated_depsgraph_get(); m=o.evaluated_get(dg).to_mesh(); QQ=np.array([x.co[:] for x in m.vertices]); ff=[list(p.vertices) for p in m.polygons]
        if not HQ:   # no hair through the cloth of the hood
            ht=BVHTree.FromPolygons([tuple(x) for x in Q],fa); h=parts['hair']; t=h['i'].reshape(-1,3); out_=np.zeros(len(h['p']),bool)
            for i,x in enumerate(h['p']): d=x-cx; l_=np.linalg.norm(d); q_=ht.ray_cast(Vector(cx),Vector(d/l_),.5); out_[i]=q_[0] is not None and q_[3]<l_+.006
            h['i']=t[~out_[t].any(1)].ravel()
        add('hood',QQ,ff,np.stack([QQ[:,0]*3,QQ[:,2]*3],1),lambda p:np.where((p[:,2]<j['neck'][2])[:,None],np.eye(16)[2],eye*.9+np.eye(16)[2]*.1),'hood',2600)
    if HQ:
        os.makedirs('hq',exist_ok=True); lm={k:bl(joint(v,k)).tolist() for k in('head','neck','l-eye','r-eye','l-shoulder','l-elbow','l-hand','r-hand','r-elbow','r-shoulder','pelvis')}; hd_=[[i for i,_ in f] for f in bodyF]; pickle.dump(dict(parts=parts,lm=lm,body=(P[:nb],hd_),skin=c['skin'],g=g,W=W16[:nb],waist=j.get('waist'),out={k:(o_[0],o_[1]) for k,o_ in out.items()} if g else None),open(f'hq/{full}.pkl','wb')); print(full,'hq',round(time.time()-t0,1)); return
    if name=='neon':
        jk=parts['male_casualsuit05']; jt=BVHTree.FromPolygons([tuple(x) for x in jk['p']],[tuple(map(int,t)) for t in jk['i'].reshape(-1,3)])
        def ray(o,d):
            h=jt.ray_cast(Vector(o),Vector(d),1.5); return np.array(h[0])+np.array(h[1])*.004 if h[0] else None
        def strip(n,pts,w,mat,W):
            pts=[p for p in pts if p is not None]; pts=np.array(pts); 
            for _ in range(8): pts[1:-1]=(pts[:-2]+2*pts[1:-1]+pts[2:])/4
            tan=np.gradient(pts,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True); ref=pts-np.array([0,pts[:,1].mean()*0+.0,0]); ref[:,2]=0; ref/=np.maximum(np.linalg.norm(ref,axis=1,keepdims=True),1e-6); sd=np.cross(tan,ref); sd/=np.linalg.norm(sd,axis=1,keepdims=True); nn=np.cross(sd,tan); Q=np.concatenate([pts+sd*w/2,pts+nn*w*.45,pts-sd*w/2]); m_=len(pts); fa=[(i,i+1,m_+i+1,m_+i) for i in range(m_-1)]+[(m_+i,m_+i+1,2*m_+i+1,2*m_+i) for i in range(m_-1)]; add(n,Q,fa,np.zeros((len(Q),2)),W,mat)
        zz=np.linspace(j['neck'][2]-.09,j['pel'][2]+.02,18)
        for s,mt in((1,'glowP'),(-1,'glowT')):
            strip('gz%d'%s,[ray((s*(.055+.02*np.sin(i*.35)),-1,z),(0,1,0)) for i,z in enumerate(zz)],.011,mt,wts); strip('gb%d'%s,[ray((s*(.13-.05*i/17),1,z),(0,-1,0)) for i,z in enumerate(zz)],.011,mt,wts)
            A=j['sh']*[s,1,1];E_=j['el']*[s,1,1];H_=j['ha']*[s,1,1]; strip('ga%d'%s,[ray((A+(E_-A)*t if t<1 else E_+(H_-E_)*(t-1))+np.array([s*.5,-.12,.12]),-np.array([s*.5,-.12,.12])/np.linalg.norm([.5,.12,.12])) for t in np.linspace(.15,1.8,22)],.01,mt,wts)
            ax_=(H_-E_)/np.linalg.norm(H_-E_); c0=H_-ax_*.035; u1=np.cross(ax_,[0,1,0]); u1/=np.linalg.norm(u1); u2=np.cross(ax_,u1)
            for q_,(of,mt2) in enumerate(((0,'glowO'),(-.022,'glowP' if s<0 else 'glowT'))): strip('br%d%d'%(s,q_),[c0+ax_*of+(u1*np.cos(t)+u2*np.sin(t))*.052 for t in np.linspace(0,2*np.pi,20)],.013,mt2,wts)
    if name=='mali':
        for q in [q for q in parts if q[:2] in('co','in','kn')]: del parts[q]   # he wears a closed gown
    if g and name!='mali':   # open the robe between the collars before the shading is worked out
        d=parts['robe']; t=d['i'].reshape(-1,3); m=d['p'][t].mean(1); jo=lambda q:bl(v[list(GV['joint-'+q])].mean(0)); cy_=jo('spine-2')[1] if 'joint-spine-2' in GV else j['neck'][1]; zt=jo('head')[2]-.055
        f=(m[:,1]<j['neck'][1]+.0)&(m[:,2]>zt-.15)&(abs(m[:,0])<.068*(1-np.clip((zt-m[:,2])/.15,0,1))+.002); 
        if 'coL' in parts and 'coR' in parts:   # the cut edge of the robe ends under the middle of the collar
            xs=[]
            for q,s_ in(('coL',1),('coR',-1)): c_=parts[q]['p']; c_=c_[c_[:,1]<j['neck'][1]]; zs_=np.linspace(c_[:,2].min(),c_[:,2].max(),24); xs.append((zs_,np.array([s_*c_[abs(c_[:,2]-z_)<.014][:,0].mean() if (abs(c_[:,2]-z_)<.014).any() else 0 for z_ in zs_])))
            f|=(m[:,1]<j['neck'][1]+.0)&(m[:,0]<np.interp(m[:,2],*xs[0])-.004)&(-m[:,0]<np.interp(m[:,2],*xs[1])-.004)&(m[:,2]>zt-.2)&(np.interp(m[:,2],*xs[0])>.004)
            tv=d['p'][t]; f&=((tv[:,:,0]<np.interp(tv[:,:,2],*xs[0])+.012)&(-tv[:,:,0]<np.interp(tv[:,:,2],*xs[1])+.012)).all(1)   # never a triangle that reaches past the collar
        d['i']=t[~f].ravel()
    # baked soft shadow: how much sky each point sees
    vs=[];fs=[];o_=0
    for n,p in parts.items():
        if n in('lash','brow','eyel','eyer') : continue
        vs+=[tuple(x) for x in p['p']]; fs+=[tuple(int(a)+o_ for a in t) for t in p['i'].reshape(-1,3)]; o_+=len(p['p'])
    bv=BVHTree.FromPolygons(vs,fs); rg=np.random.default_rng(3); D=rg.normal(size=(40,3)); D/=np.linalg.norm(D,axis=1,keepdims=True)
    flip={}; redo=[]; order=list(parts.items()); redo=[n for n,_ in order]
    while redo:
        n=redo.pop(0); p=parts[n]; ao=[]
        for x,nn in zip(p['p'],p['n']):
            s_=0;t_=0
            for d in D:
                k=d@nn
                if k<0: d=-d;k=-k
                t_+=k; h=bv.ray_cast(Vector(x+nn*.006),Vector(d),.5)
                if h[0] is None: s_+=k
                else: s_+=k*min(1,h[3]/.5)*.8
            ao.append(s_/t_)
        if p['mat'] in('main','lower','belt','collar','inner','hood') and not flip.get(n):
            a2=[]
            for x,nn in zip(p['p'][::9],-p['n'][::9]):
                s_=0;t_=0
                for d in D:
                    kk=d@nn
                    if kk<0: d=-d;kk=-kk
                    t_+=kk; h=bv.ray_cast(Vector(x+nn*.006),Vector(d),.5); s_+=kk*(1 if h[0] is None else min(1,h[3]/.5)*.8)
                a2.append(s_/t_)
            if np.mean(a2)>np.mean(np.array(ao)[::9])+.02:
                flip[n]=1; p['n']=-p['n']; p['i']=p['i'].reshape(-1,3)[:,::-1].ravel().copy(); redo.append(n); continue
        p['ao']=np.array(ao) if n not in('lash','brow') else np.ones(len(p['p']))
        if 'hair' in n: p['ao']=p['ao']**.6
    bn=dict(hips='pelvis',spine='spine-3',chest='spine-2',head='head',armL='l-shoulder',foreL='l-elbow',handL='l-hand',armR='r-shoulder',foreR='r-elbow',handR='r-hand',thighL='l-upper-leg',shinL='l-knee',footL='l-ankle',thighR='r-upper-leg',shinR='r-knee',footR='r-ankle'); 
    pickle.dump((parts,{k:v[list(GV['joint-'+q])].mean(0).tolist() for k,q in bn.items()},{'yb':0}),open(f'cast/{name}.pkl','wb')); print(name,sum(len(p['i'])//3 for p in parts.values()),'tris',round(time.time()-t0,1))
    # check picture
    if '-shot' in sys.argv:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        COL=dict(glowP=(1,.05,.3),glowT=(0,.8,.8),glowO=(1,.4,.05),skin=(.5,.3,.2),main=(.42,.43,.46),lower=(.02,.02,.024),collar=(.03,.03,.035),inner=(.7,.68,.6),belt=(.05,.04,.04),hood=(.03,.04,.06),eye=(.8,.8,.8))
        for n,p in parts.items():
            o=mesh(n,p['p'],p['i'].reshape(-1,3),p['uv']); m=bpy.data.materials.new('m'); m.use_nodes=True; nt=m.node_tree; b=[q for q in nt.nodes if q.type=='BSDF_PRINCIPLED'][0]; o.data.materials.append(m); mt=p['mat']; b.inputs['Roughness'].default_value=.8; X='x_HumanGenWeb/data/'
            f={'skin':X+f'skins/{c["skin"]}.jpg','brow':X+'proxies/eyebrows/eyebrow001.webp'}.get(mt) or (X+'proxies/hair/'+mt[5:]+'.webp' if mt.startswith('hair:') else X+'proxies/clothes/'+mt[3:]+'.webp' if mt.startswith('cl:') else None)
            if f: t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(os.path.abspath(f)); nt.links.new(t.outputs[0],b.inputs['Base Color']); nt.links.new(t.outputs[1],b.inputs['Alpha'])
            else: b.inputs['Base Color'].default_value=(*COL.get(mt,(.1,.1,.1)),1)
            if mt=='lash': b.inputs['Alpha'].default_value=0
        shoot(os.path.abspath(f'pv/f_{name}_'),{'b':((1.2,4.2,1.7),(0,0,.88)),'a':((-1.2,-4.2,1.5),(0,0,.88))},res=(330,600),samples=8)
if __name__=='__main__': go(sys.argv[1])
