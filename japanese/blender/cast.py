import kimono as K
from kimono import *
from scipy.spatial import cKDTree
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
    c=dict(CAST[name.split('_')[0]]); HQ='-hq' in sys.argv; c['b']=c['b']+((FACE.get({'lady':'lady_1','neon':'neon'}.get(name,name) if not HQ else name,()),) if (HQ or name in('lady','neon')) else ()); full=name; name=name.split('_')[0]; t0=time.time(); parts={}; g=c.get('g')
    if g=='hak': K.SLV=1.75 if name=='samurai' else 1.15
    if g=='robe': K.FLARE=.10 if 'lady'!=name else .02; K.PLEAT=.006; K.SLV=.8 if name in('man','manb') else 1.25; K.LEN=.1
    if name=='mali': K.FLARE=.42; K.PLEAT=.03; K.SLV=1.9; K.WS=1.35
    if g: v,P,body,ob,out,j=build(c['b'])
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True); v=base(*c['b']); P=bl(v); ob={}; jn=lambda n:bl(joint(v,n)); j=dict(neck=jn('neck'),sh=jn('l-shoulder'),el=jn('l-elbow'),ha=jn('l-hand'),pel=jn('pelvis'),kn=jn('l-knee'),an=jn('l-ankle'))
    bodyF=[f for g_,f in F if g_=='body']; nb=13380; kd=cKDTree(P[:nb])
    def wts(Q,k=6):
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
        p=np.array(p); hi=np.array([tuple(x.vector) for x in m.vertex_normals]); i0=cKDTree(Q).query(p)[1]; N=hi[i0]; W_=W(p); parts[n]=dict(p=p,n=N,uv=np.array(u),i=np.array(I),w=W_,mat=mat)
    # body skin that shows
    zc=lambda f:np.mean([P[i][2] for i,_ in f]); hw=W16[:,[6,9]].sum(1); fw=W16[:,[12,15]].sum(1); hd=W16[:,3]; low=j['neck'][2]-.055
    fore=W16[:,[5,8]].sum(1); show=[f for f in bodyF if zc(f)>low and np.mean([hd[i] for i,_ in f])>.02 or np.mean([hw[i] for i,_ in f])>.3 or (g or name=='cityf') and (np.mean([fore[i] for i,_ in f])>.5) or (g and np.mean([fw[i] for i,_ in f])>.3) or (name=='cityf' and zc(f)<.55)]
    headF=[f for f in show if zc(f)>low]; rest_=[f for f in show if zc(f)<=low]; add('head',P,headF,VT,lambda p:wts(p),'skin',2600,True); add('limbs',P,rest_,VT,lambda p:wts(p),'skin',1500,True)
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
        Q,fa,uv=out['top']; topQ=Q; add('top',Q,fa,uv,tw,'main',2600,smooth=1); 
        for s in (1,-1): Q,fa,uv=out['slv%d'%s]; add('slv%d'%s,Q,fa,uv,sw(s),'main',1500,smooth=2)
        Q,fa,uv=out['hak']; add('skirt',Q,fa,uv,lw,'lower' if g=='hak' else 'main',3800 if g=='hak' else 2000,smooth=1)
        ftop=out['top'][1]; tt=BVHTree.FromPolygons([tuple(x) for x in topQ],ftop); ax=j['pel'][1]
        def onto(x,z,back=False,off=.006):
            o=Vector((x,ax+(1 if back else -1)*.8,z)); h=tt.ray_cast(o,Vector((0,-1 if back else 1,0)),1.2); return np.array(h[0])+np.array([0,(1 if back else -1)*off,0]) if h[0] else None
        nk=j['neck']; we=j['waist']
        def band(n,pts,w,mat,th=.006,W=None):   # soft padded strip lying on the cloth
            pts=np.array(pts); n_=len(pts); 
            for _ in range(2): pts[1:-1]=(pts[:-2]+pts[1:-1]*2+pts[2:])/4
            tan=np.gradient(pts,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True); c0=np.stack([np.zeros(n_),np.full(n_,nk[1]+.01),pts[:,2]],1); nor=pts-c0; nor/=np.linalg.norm(nor,axis=1,keepdims=True); sd=np.cross(tan,nor); sd/=np.linalg.norm(sd,axis=1,keepdims=True); nor=np.cross(sd,tan); prof=[(-.5,-.4),(-.42,.7),(0,1),(.42,.7),(.5,-.4)]; Q=[];uv=[]
            for i in range(n_):
                for a,b in prof: Q.append(pts[i]+sd[i]*a*w+nor[i]*b*th); uv.append((a*w*3,i/n_))
            fa=[(i*5+q,i*5+q+1,(i+1)*5+q+1,(i+1)*5+q) for i in range(n_-1) for q in range(4)]; add(n,np.array(Q),fa,np.array(uv),W or (lambda p:wts(p,12)),mat)
        def vee(s,off,dx=0,end=we+(.02 if name!='lady' else .11)):
            p=[]; nb_=nk+np.array([0,.0,.0]); R=.071
            for a in np.linspace(np.pi,.35*np.pi,8): p.append([s*np.sin(a)*(R+dx),nb_[1]+.012-np.cos(a)*-0-np.cos(a)*(R+dx)*1.0*-1*-1,nb_[2]+.028-.012*(1-np.cos(a-np.pi))])
            x0=s*(R+dx)*.86; z0=nk[2]-.0
            for t in np.linspace(.08,1,16):
                x=x0+( -s*.075-x0)*t; z=z0+(end-z0)*t; h=onto(x,z,off=off); 
                if h is not None: p.append(h)
            return p
        # y sign: front is -y
        def fixy(p): return p
        for nme,off,dx,mat,cut in (('inR',.003,-.008,'inner',11),('inL',.006,-.008,'inner',11)):
            s=-1 if nme=='inR' else 1; band(nme,vee(s,off,dx)[:8+cut-4],.036,mat,.004)
        band('coR',vee(-1,.006,.006)[:8+10],.046,'collar',.006); band('coL',vee(1,.012,.006),.046,'collar',.006)
        # belt
        sg=64; rows=[]; hs=(.075 if name!='lady' else .15); zb=we+(-.012 if name!='lady' else .0); lt=BVHTree.FromPolygons([tuple(x) for x in np.concatenate([topQ,out['hak'][0]])],ftop+[[i+len(topQ) for i in f] for f in out['hak'][1]])
        for z,o_ in ((zb,.0),(zb+.004,.011),(zb+hs*.5,.013),(zb+hs-.004,.011),(zb+hs,.0)):
            rr=[]
            for i in range(sg):
                t=i/sg*2*np.pi; d=Vector((np.sin(t),-np.cos(t),0)); o0=Vector((0,ax+.01,z)); h=lt.ray_cast(o0+d*.7,-d,.7); rr.append(.7-h[3] if h[0] else .15)
            rr=np.array(rr)
            for _ in range(5): rr=np.maximum(rr,(np.roll(rr,1)+np.roll(rr,-1))/2)
            ff=np.fft.rfft(rr); ff[5:]=0; rr=np.fft.irfft(ff,sg)+.006
            if rows: rr=np.minimum(rr,rr0*1.05)
            else: rr0=rr
            t=np.arange(sg)/sg*2*np.pi; rows+=list(np.stack([np.sin(t)*(rr+o_),ax+.01-np.cos(t)*(rr+o_),np.full(sg,z)],1))
        beltR=np.array(rows).reshape(5,sg,3); add('belt',np.array(rows),tube(range(5),sg),np.array([[i/sg*2,k/5*.2] for k in range(5) for i in range(sg)]),lambda p:np.tile(np.eye(16)[1]*.5+np.eye(16)[0]*.5,(len(p),1)),'belt')
        yb=beltR[2,sg//2,1]; hip=lambda p:np.tile(np.eye(16)[0]*.6+np.eye(16)[1]*.4,(len(p),1))
        def slab_(n,ctr,w,h,t,mat,rot=0,tx=0,taper=1):
            m=[]; nx,nz=6,4
            for side in (0,1):
                for k in range(nz+1):
                    for i in range(nx+1): a=i/nx-.5;b=k/nz-.5; e=1-(abs(a)*2)**6*.6-(abs(b)*2)**6*.6; m.append((a*w*(taper+(1-taper)*(b+.5)),(1 if side else -1)*t*.5*max(.1,e)-.0,b*h))
            m=np.array(m); R=rx([0,1,0],rot)@rx([1,0,0],tx); m=m@R.T+ctr; o=(nx+1)*(nz+1); fa=[]
            for side in (0,1):
                for k in range(nz):
                    for i in range(nx): a=side*o+k*(nx+1)+i; q=(a,a+1,a+nx+2,a+nx+1); fa.append(q if not side else q[::-1])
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
        Q=lap(Q,fa,3); o=mesh('hd',Q,fa); so=o.modifiers.new('s','SOLIDIFY'); so.thickness=.012; so.offset=1; dg=bpy.context.evaluated_depsgraph_get(); m=o.evaluated_get(dg).to_mesh(); QQ=np.array([x.co[:] for x in m.vertices]); ff=[list(p.vertices) for p in m.polygons]; add('hood',QQ,ff,np.stack([QQ[:,0]*3,QQ[:,2]*3],1),lambda p:np.where((p[:,2]<j['neck'][2])[:,None],np.eye(16)[2],eye*.9+np.eye(16)[2]*.1),'hood',2600)
    if HQ:
        os.makedirs('hq',exist_ok=True); lm={k:bl(joint(v,k)).tolist() for k in('head','neck','l-eye','r-eye','l-shoulder','l-elbow','l-hand','r-hand','r-elbow','r-shoulder','pelvis')}; hd_=[[i for i,_ in f] for f in bodyF]; pickle.dump(dict(parts=parts,lm=lm,body=(P[:nb],hd_),skin=c['skin'],g=g,W=W16[:nb],waist=j.get('waist'),out={k:(o_[0],o_[1]) for k,o_ in out.items()} if g else None),open(f'hq/{full}.pkl','wb')); print(full,'hq',round(time.time()-t0,1)); return
    if name=='neon':
        jk=parts['male_casualsuit05']; jt=BVHTree.FromPolygons([tuple(x) for x in jk['p']],[tuple(map(int,t)) for t in jk['i'].reshape(-1,3)])
        def ray(o,d):
            h=jt.ray_cast(Vector(o),Vector(d),1.5); return np.array(h[0])+np.array(h[1])*.004 if h[0] else None
        def strip(n,pts,w,mat,W):
            pts=[p for p in pts if p is not None]; pts=np.array(pts); 
            for _ in range(2): pts[1:-1]=(pts[:-2]+2*pts[1:-1]+pts[2:])/4
            tan=np.gradient(pts,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True); ref=pts-np.array([0,pts[:,1].mean()*0+.0,0]); ref[:,2]=0; ref/=np.maximum(np.linalg.norm(ref,axis=1,keepdims=True),1e-6); sd=np.cross(tan,ref); sd/=np.linalg.norm(sd,axis=1,keepdims=True); nn=np.cross(sd,tan); Q=np.concatenate([pts+sd*w/2,pts+nn*w*.45,pts-sd*w/2]); m_=len(pts); fa=[(i,i+1,m_+i+1,m_+i) for i in range(m_-1)]+[(m_+i,m_+i+1,2*m_+i+1,2*m_+i) for i in range(m_-1)]; add(n,Q,fa,np.zeros((len(Q),2)),W,mat)
        zz=np.linspace(j['neck'][2]-.09,j['pel'][2]+.02,18)
        for s,mt in((1,'glowP'),(-1,'glowT')):
            strip('gz%d'%s,[ray((s*(.055+.02*np.sin(i*.35)),-1,z),(0,1,0)) for i,z in enumerate(zz)],.011,mt,wts); strip('gb%d'%s,[ray((s*(.13-.05*i/17),1,z),(0,-1,0)) for i,z in enumerate(zz)],.011,mt,wts)
            A=j['sh']*[s,1,1];E_=j['el']*[s,1,1];H_=j['ha']*[s,1,1]; strip('ga%d'%s,[ray((A+(E_-A)*t if t<1 else E_+(H_-E_)*(t-1))+np.array([s*.5,-.12,.12]),-np.array([s*.5,-.12,.12])/np.linalg.norm([.5,.12,.12])) for t in np.linspace(.15,1.8,22)],.01,mt,wts)
            ax_=(H_-E_)/np.linalg.norm(H_-E_); c0=H_-ax_*.035; u1=np.cross(ax_,[0,1,0]); u1/=np.linalg.norm(u1); u2=np.cross(ax_,u1)
            for q_,(of,mt2) in enumerate(((0,'glowO'),(-.022,'glowP' if s<0 else 'glowT'))): strip('br%d%d'%(s,q_),[c0+ax_*of+(u1*np.cos(t)+u2*np.sin(t))*.052 for t in np.linspace(0,2*np.pi,20)],.013,mt2,wts)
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
