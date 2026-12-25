import sys; sys.path.insert(0,'.')
from bl import *
import pickle
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
A='../as/'; X=A+'x_HumanGenWeb/data/'; T_=A+'mh/makehuman/data/targets/'
def delta(n,N_):
    d=np.zeros(N_)
    for l in open(f'{T_}{n}.target'):
        if l[0]!='#' and l.strip():
            p=l.split()
            if int(p[0])<N_: d[int(p[0])]=np.linalg.norm([float(x) for x in p[1:4]])
    return d/max(d.max(),1e-9)
NV=19158
MASK=dict(lip=['mouth/mouth-upperlip-volume-incr','mouth/mouth-lowerlip-volume-incr'],lid=['eyes/l-eye-height2-incr','eyes/r-eye-height2-incr'],cheek=['cheek/l-cheek-volume-incr','cheek/r-cheek-volume-incr'],ear=['ears/l-ear-scale-incr','ears/r-ear-scale-incr'],nose=['nose/nose-volume-incr'])
_M={}
def mask(k,n=NV):
    if k not in _M: _M[k]=np.max([delta(x,n) for x in MASK[k]],0)
    return _M[k]
def quads(name,Q,F,uv,mats,sub=0,attrs={},fl={}):
    used=np.unique(np.concatenate([np.array(f) for f in F])); mp=np.full(len(Q),-1); mp[used]=np.arange(len(used)); m=D.meshes.new(name); m.from_pydata(Q[used].tolist(),[],[mp[list(f)].tolist() for f in F]); m.uv_layers.new(name='uv').data.foreach_set('uv',np.asarray(uv,'f').ravel())
    for k,v in fl.items(): m.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',v[used].astype('f'))
    m.attributes.new('rest','FLOAT_VECTOR','POINT').data.foreach_set('vector',Q[used].astype('f').ravel()); m.shade_smooth()
    for x in mats: m.materials.append(x)
    o=D.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    return o
def ev(o):
    dg=bpy.context.evaluated_depsgraph_get(); m=o.evaluated_get(dg).to_mesh(); m.calc_loop_triangles(); P=np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get('co',P); I=np.empty(len(m.loop_triangles)*3,'i'); m.loop_triangles.foreach_get('vertices',I); return P.reshape(-1,3).astype(float),I.reshape(-1,3)
def at(g,k,v=False): return g.n('Attribute',attribute_name=k).outputs[1 if v else 2]
def noise3(P,s,sd=0):   # smooth pseudo noise, for shaping points
    r=np.random.default_rng(sd); o=np.zeros(len(P))
    for i in range(7): k=r.normal(size=3)*s*(1+.5*i); o+=np.sin(P@k+r.random()*6.3)/(1+.5*i)
    return o/3.2
# ---------------------------------------------------------------- skin
def skinmat(tex,tone=(1,1,1),lip=None,shadow=None,blush=.25,stub=0.,ink=False,scalpc=(.02,.016,.014),wet=0.,lipro=.34):
    g=N('skinF'); uv=g.n('UVMap',uv_map='uv').outputs[0]; re=at(g,'rest',True); t=g.tex(tex,uv).outputs[0]; t=g.n('HueSaturation',i_Color=t,i_Saturation=.80).outputs[0]; c=g.mix(1.,t,tone,'MULTIPLY')
    m1=g.noise(38,6,re,.62); m2=g.noise(160,4,re,.6); c=g.mix(g.ramp(m1,.42,.72,0,.30),c,g.mix(1.,c,(1.05,.78,.70),'MULTIPLY')); c=g.mix(g.ramp(m2,.55,.75,0,.16),c,g.mix(1.,c,(.72,.6,.52),'MULTIPLY'))
    fr=g.n('TexVoronoi',i_Scale=210.,i_Vector=re).outputs[0]; c=g.mix(g.math('MULTIPLY',g.ramp(fr,.10,.16,.35,0),g.ramp(m1,.5,.62)),c,g.mix(1.,c,(.58,.42,.34),'MULTIPLY'))
    c=g.mix(g.math('MULTIPLY',at(g,'cheek'),blush),c,g.mix(1.,c,(1.05,.62,.56),'MULTIPLY')); c=g.mix(g.math('MULTIPLY',at(g,'nose'),blush*.6),c,g.mix(1.,c,(1.05,.70,.64),'MULTIPLY')); c=g.mix(g.math('MULTIPLY',at(g,'ear'),.35),c,g.mix(1.,c,(1.08,.62,.52),'MULTIPLY'))
    if stub: s=g.ramp(g.noise(1500,2,re),.5,.62); c=g.mix(g.math('MULTIPLY',at(g,'beard'),g.math('ADD',.25*stub,g.math('MULTIPLY',s,.55*stub))),c,(.09,.075,.07))
    if ink:
        ii=INKS(g,re); c=g.mix(g.math('MULTIPLY',ii,.9),c,(.012,.03,.045))
    lm=g.ramp(at(g,'lip'),.30,.62)
    if lip: c=g.mix(lm,c,lip)
    else: c=g.mix(g.math('MULTIPLY',lm,.35),c,g.mix(1.,c,(1.0,.60,.56),'MULTIPLY'))
    if shadow: c=g.mix(g.ramp(at(g,'lid'),.25,.85,0,shadow[3]),c,shadow[:3])
    c=g.mix(at(g,'scalp'),c,scalpc)
    p1=g.n('TexVoronoi',i_Scale=1150.,i_Vector=re).outputs[0]; p2=g.n('TexVoronoi',i_Scale=2300.,i_Vector=re,feature='SMOOTH_F1').outputs[0]; h=g.math('ADD',g.math('MULTIPLY',g.ramp(p1,0,.45),.6),g.math('MULTIPLY',p2,.35)); wr=g.n('Mapping',i_Vector=re); wr.inputs['Scale'].default_value=(1,1,.12); lw=g.noise(900,3,wr.outputs[0]) if 0 else g.n('TexWave',i_Scale=190.,i_Distortion=2.,i_Vector=re,bands_direction='X').outputs[0]; h=g.math('ADD',h,g.math('MULTIPLY',g.math('MULTIPLY',lw,lm),.55))
    b=g.n('Bump',i_Height=h,i_Strength=.22,i_Distance=.0006).outputs[0]; b=g.n('Bump',i_Height=m2,i_Strength=.12,i_Distance=.0015,i_Normal=b).outputs[0]
    ro=g.math('ADD',g.ramp(m2,.3,.7,.40-wet*.15,.56-wet*.12),g.math('MULTIPLY',at(g,'nose'),-.07)); ro=g.math('ADD',g.math('MULTIPLY',ro,g.math('SUBTRACT',1.,lm)),g.math('MULTIPLY',lm,lipro))
    q=g.pbr(c,ro,b,Subsurface_Weight=.32,Coat_Weight=.06+wet*.25,Coat_Roughness=.3); q.inputs['Subsurface Radius'].default_value=(1,.3,.14); q.inputs['Subsurface Scale'].default_value=.0055; q.inputs['Specular IOR Level'].default_value=.45; return g.m
def INKS(g,re):   # swirling line tattoos: contour lines of a warped field, kept to chosen places by the 'ink' attribute
    n=g.noise(9.,1.5,re,.4,1.6); l=g.math('ABSOLUTE',g.math('SUBTRACT',g.math('FRACT',g.math('MULTIPLY',n,13.)),.5)); a=g.ramp(l,.13,.17,1,0); n2=g.noise(5.,0,re,.3,.6); l2=g.math('ABSOLUTE',g.math('SUBTRACT',g.math('FRACT',g.math('MULTIPLY',n2,6.)),.5)); b=g.ramp(l2,.09,.11,1,0); a=g.math('MAXIMUM',a,b); return g.math('MULTIPLY',a,g.ramp(at(g,'ink'),.45,.55))
def eyemat(iris=(.055,.024,.010)):
    g=N('eyeF'); d=g.n('Attribute',attribute_name='er').outputs[2]; a=g.n('Attribute',attribute_name='rest').outputs[1]; ray=g.noise(1.,4,g.n('VectorMath',operation='SCALE',i_Scale=1.).outputs[0]) ; 
    fib=g.n('TexNoise',i_Scale=2600.,i_Detail=3.,i_Vector=a).outputs[0]; ic=g.mix(g.ramp(fib,.35,.7),iris,[min(1,x*3.2) for x in iris]); ic=g.mix(g.ramp(d,.20,.44,.0,.0),ic,ic); ic=g.mix(g.ramp(d,.38,.47),ic,(.006,.004,.003)); sc=g.mix(g.ramp(d,.6,1.1),(.62,.58,.55),(.50,.30,.26)); v=g.noise(420,6,a,.75,2.); sc=g.mix(g.math('MULTIPLY',g.ramp(v,.60,.68),g.ramp(d,.55,.95,0,.55)),sc,(.42,.08,.06)); c=g.mix(g.ramp(d,.455,.50),ic,sc); c=g.mix(g.ramp(d,.185,.205,1,0),c,(.001,.001,.001)); g.pbr(c,.35,Coat_Weight=1.,Coat_Roughness=.015,Coat_IOR=1.45,Subsurface_Weight=.1,Subsurface_Scale=.002); return g.m
# ---------------------------------------------------------------- hair grown from the scalp
HLF=([0,30,52,70,84,96,112,140,180],[29,28,21,4,-4,0,-14,-36,-43])
HL=([0,30,52,70,84,96,112,140,180],[37,35,24,3,-4,0,-14,-36,-43])
def scalpfn(P,c,line=HL,sd=1,soft=5):
    v=P-c; az=np.degrees(np.arctan2(abs(v[:,0]),-v[:,1])); el=np.degrees(np.arctan2(v[:,2],np.hypot(v[:,0],v[:,1]))); h=np.interp(az,*line)+2.2*noise3(P,120,sd); return np.clip((el-h)/soft+.5,0,1)
class Head: pass
def strandmat(cols,ro=.30,tip=None,melt=1.):
    g=N('strand'); inf=g.n('HairInfo'); r=inf.outputs['Random']; q=g.n('ValToRGB',i_Fac=r); e=q.color_ramp.elements; e[0].color=(*cols[0],1); e[1].color=(*cols[-1],1); 
    for i,c in enumerate(cols[1:-1]): x=e.new((i+1)/(len(cols)-1)); x.color=(*c,1)
    c=q.outputs[0]
    if tip: c=g.mix(g.ramp(inf.outputs['Intercept'],.15,.8),c,tip)
    b=g.n('BsdfHairPrincipled',model='CHIANG',parametrization='COLOR'); g.set(b,'Color',c); b.inputs['Roughness'].default_value=ro; b.inputs['Radial Roughness'].default_value=.45; b.inputs['Random Roughness'].default_value=.25; b.inputs['IOR'].default_value=1.4; g.t.links.new(b.outputs[0],g.out.inputs[0]); return g.m
BLACK=[(.0035,.003,.0028),(.006,.0048,.004),(.0025,.002,.002)]
def curves(name,P,rad,mat):
    rad=rad*(1.45 if name not in('lash','brow','beard') else 1.)
    return strands(name,P,rad,mat)
def grow(H,L,dirfn,n=30000,G=700,K=22,grav=.5,stiff=.55,off=.002,clump=.55,frizz=.004,mat=None,rad=.00006,where=None,curl=0,cf=55,line=None,sd=0,cp=1.3,name='hair',trees=(),tsd=0,lsd=.18,lay=0.):
    line=line or H.line; r=np.random.default_rng(sd); P,I=H.P,H.I; T=P[I]; ar=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); ce=T.mean(1); w=ar*(scalpfn(ce,H.c,line)>.5)*(H.ear[I].mean(1)<.3)
    if where is not None: w=w*where(ce-H.c)
    def pick(m):
        f=r.choice(len(I),m,p=w/w.sum()); b=r.random((m,2)); b=np.where(b.sum(1,keepdims=True)>1,1-b,b); t=T[f]; n_=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); n_/=np.linalg.norm(n_,axis=1,keepdims=True); p=t[:,0]+(t[:,1]-t[:,0])*b[:,:1]+(t[:,2]-t[:,0])*b[:,1:]; n_*=np.sign((n_*(p-H.c)).sum(1,keepdims=True)); return p,n_
    R,Nn=pick(G); l=(L(R-H.c) if callable(L) else np.full(G,L))*r.uniform(1-lsd,1+lsd,G); sg=(l/(K-1))[:,None]; p=R.copy(); d=Nn*.8+dirfn(R-H.c,Nn,0,r); d/=np.linalg.norm(d,axis=1,keepdims=True); path=[p.copy()]; jit=r.normal(size=(G,3))
    for k in range(1,K):
        t=k/(K-1); tg=dirfn(p-H.c,Nn,t,r)+jit*tsd; ur=(p-H.c)/np.linalg.norm(p-H.c,axis=1,keepdims=True); tg=tg-ur*np.maximum(0,(tg*ur).sum(1,keepdims=True))*lay; d=d*stiff+tg*(1-stiff)+np.array([0,0,-grav*(.15+t)])*.35; d/=np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-6); p=p+d*sg
        for tr,o_ in [(H.tree,off)]+[(x,.004) for x in trees]:
            for i in range(G):
                h=tr.find_nearest(Vector(p[i]),.03)
                if h[0] is not None:
                    n_=np.array(h[1]); q=np.array(h[0]); e=(p[i]-q)@n_
                    if e<o_*min(1,k/3): p[i]+=n_*(o_*min(1,k/3)-e)
        path.append(p.copy())
    GP=np.stack(path,1); C,_=pick(n); kd=cKDTree(R); ds,ix=kd.query(C,k=3); wt=1/(ds+.0015); wt/=wt.sum(1,keepdims=True); rel=GP-GP[:,:1]; W=(rel[ix]*wt[...,None,None]).sum(1); S_=C[:,None]+W; t=np.linspace(0,1,K)[None,:,None]; lead=GP[ix[:,0]]; k_=clump*r.uniform(.6,1.1,(n,1,1))*np.minimum(1,t*1.15)**cp; S_=S_*(1-k_)+lead*k_
    if curl: ph=r.random((G,1,1))[ix[:,0]]*6.3+r.normal(size=(n,1,1))*.35; s_=t*cf*np.median(l)/.3; ax=np.stack([np.cos(s_[...,0]+ph[...,0]),np.sin(s_[...,0]+ph[...,0]),0*s_[...,0]+np.sin(2*s_[...,0]+ph[...,0])*.3],-1); S_=S_+ax*curl*np.minimum(1,t*3)
    S_=S_+r.normal(size=(n,1,3))*frizz*t**1.4+np.stack([noise3((C*300+j*7),1,j)[:,None]*np.sin(t[...,0]*9+j) for j in range(3)],-1)*frizz*.35*t
    cut=r.uniform(.78,1.,(n,1,1)); S_=np.stack([np.array([np.interp(cut[i,0,0]*t[0,:,0],t[0,:,0],S_[i,:,a]) for i in range(n)]) for a in range(3)],-1) if n<9000 else S_
    return curves(name,S_,rad,mat)
def swept(H,tie,n=36000,off=.004,puff=.006,mat=None,rad=.00006,line=None,where=None,sd=0,name='sweep',loose=.0015,K=20,G=420,wave=.0):
    """hair combed over the head and gathered at one point"""
    line=line or H.line; r=np.random.default_rng(sd); P,I=H.P,H.I; T=P[I]; ar=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); ce=T.mean(1); w=ar*(scalpfn(ce,H.c,line)>.5)*(H.ear[I].mean(1)<.3)
    if where is not None: w=w*where(ce-H.c)
    f=r.choice(len(I),n,p=w/w.sum()); b=r.random((n,2)); b=np.where(b.sum(1,keepdims=True)>1,1-b,b); t=T[f]; R=t[:,0]+(t[:,1]-t[:,0])*b[:,:1]+(t[:,2]-t[:,0])*b[:,1:]
    u=R-H.c; r0=np.linalg.norm(u,axis=1,keepdims=True); u/=r0; q=(tie-H.c); q/=np.linalg.norm(q); om=np.arccos(np.clip(u@q,-.995,.999))[:,None,None]; s=np.linspace(0,1,K)[None,:,None]; U=(np.sin((1-s)*om)*u[:,None]+np.sin(s*om)*q)/np.sin(om); U/=np.linalg.norm(U,axis=2,keepdims=True)
    # head surface along any direction: from a small table
    gd=r.normal(size=(5000,3)); gd/=np.linalg.norm(gd,axis=1,keepdims=True); rr=[]
    for v in gd: h=H.tree.ray_cast(Vector(H.c+v*.4),Vector(-v),.4); rr.append(.4-h[3] if h[0] is not None else .1)
    rr=np.minimum(np.array(rr),.135); kd=cKDTree(gd); dd,ii=kd.query(U.reshape(-1,3),k=6); ww=1/(dd+.02); sf=((rr[ii]*ww).sum(1)/ww.sum(1)).reshape(n,K,1)
    e=np.sin(s*np.pi); lay=r.random((n,1,1)); rad_=np.maximum(sf,0)+off*np.minimum(1,s*5)*(.25+lay)+puff*e*(.6+.8*noise3(u,5,sd+3)[:,None,None]*.5+.5*lay)+wave*np.sin(u[:,:1,None]*60+s*9)*e; rad_[:,0]=r0; O=H.c+U*rad_; O=O*(1-s**7)+(tie+r.normal(size=(n,1,3))*.006)*s**7+r.normal(size=(n,1,3))*loose*e; gr=np.sin(u[:,:1,None]*170+u[:,2:,None]*90)*.0011; O+=U*gr*e; return curves(name,O,rad,mat)
def coil(tie,axis,R,r_,turns,n,mat,rad=.00006,sd=0,squash=1.,name='bun',messy=.002):
    r=np.random.default_rng(sd); axis=np.array(axis,float); axis/=np.linalg.norm(axis); a=np.cross(axis,[1,.2,.1]); a/=np.linalg.norm(a); b=np.cross(axis,a); K=40; s=np.linspace(0,1,K)[None,:]; ph=r.random((n,1))*6.28; q=r.random((n,1))*6.28; w=np.sqrt(r.random((n,1)))*r_; an=ph+s*turns*6.28*r.uniform(.35,.7,(n,1)); q2=q+s*3.2; rr=R+np.cos(q2)*w; O=tie+(a*(np.cos(an)*rr)[...,None]+b*(np.sin(an)*rr)[...,None]+axis*(np.sin(q2)*w*squash)[...,None]); return curves(name,O+r.normal(size=(n,1,3))*messy*(s[...,None]-.5)**2*4,rad,mat)
def tail(tie,pts,n,mat,w0=.008,w1=.03,rad=.00006,curl=.0,cf=20,frizz=.006,sd=0,name='tail',locks=40):
    r=np.random.default_rng(sd); pts=np.array([tie]+[np.array(p,float) for p in pts]); K=30; s=np.linspace(0,1,K); 
    from scipy.interpolate import CubicSpline
    q=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; q/=q[-1]; ax=CubicSpline(q,pts)(s); lk=r.integers(locks,size=n); lo=r.normal(size=(locks,3))*[1,1,.35]; hi=r.normal(size=(n,3))*[1,1,.4]; t=s[None,:,None]; wd=w0+(w1-w0)*np.sin(np.minimum(t*1.25,1)*np.pi*.5); O=ax[None]+lo[lk][:,None]*wd*.75+hi[:,None]*wd*.28*(1-.3*t); ph=(r.random(locks)*6.3)[lk][:,None]+r.normal(size=(n,1))*.3; an=s[None]*cf+ph; O+=np.stack([np.cos(an),np.sin(an),np.sin(an*.5)*.5],-1)*curl*np.minimum(1,t*3); O+=r.normal(size=(n,1,3))*frizz*t**2; return curves(name,O,rad,mat)
def brows(H,d,mat,n=420,up=.3,sd=2):
    b=d['parts']['brow']; Q=b['Q']; r=np.random.default_rng(sd); F=[f for f in b['F']]; im=np.asarray(__import__('PIL.Image',fromlist=['Image']).open(X+'proxies/eyebrows/'+('eyebrow006' if H.fem else 'eyebrow001')+'.webp').convert('RGBA')); k=0; pts=[];uvs=[]
    for f in F: pts.append(Q[f].mean(0)) 
    pts=np.array(pts); out=[]
    T=[];U=[]; 
    for f in F: u=b['uv'][k:k+len(f)]; k+=len(f); T+=[Q[[f[0],f[1],f[2]]],Q[[f[0],f[2],f[3]]]] if len(f)==4 else [Q[f]]; U+=[u[[0,1,2]],u[[0,2,3]]] if len(f)==4 else [u]
    T=np.array(T);U=np.array(U); i=r.integers(len(T),size=n*60); q=r.random((n*60,2)); q=np.where(q.sum(1,keepdims=True)>1,1-q,q); p=T[i,0]+(T[i,1]-T[i,0])*q[:,:1]+(T[i,2]-T[i,0])*q[:,1:]; u=U[i,0]+(U[i,1]-U[i,0])*q[:,:1]+(U[i,2]-U[i,0])*q[:,1:]; h,w=im.shape[:2]; al=im[np.clip(((1-u[:,1]%1)*h).astype(int),0,h-1),np.clip((u[:,0]%1*w).astype(int),0,w-1),3]; p=p[al>120][:n*2]; sg=np.sign(p[:,:1]); 
    x=abs(p[:,0]); m=np.clip((x-.012)/.04,0,1)[:,None]; dr=np.c_[sg[:,0],np.full(len(p),.15),np.zeros(len(p))]*(.35+.65*m)+np.array([0,-.12,1])*(up*(1-m)+.06); dr/=np.linalg.norm(dr,axis=1,keepdims=True); s=np.linspace(0,1,6)[None,:,None]; ln=r.uniform(.005,.0085,(len(p),1,1)); O=p[:,None]+dr[:,None]*ln*s+np.array([0,-.0012,0])*np.sin(s*2.2)+np.array([0,.0012,0])+r.normal(size=(len(p),1,3))*.0007*s; curves('brow',O,.000055,mat)
def lashes(H,d,mat,L=.008,n=150):
    lid=mask('lid')[:len(d['body'][0])]; r=np.random.default_rng(5)
    for s,k in((1,'l'),(-1,'r')):
        e=d['parts']['eye'+k]['Q']; c=(e.max(0)+e.min(0))/2; R=(e[:,2].max()-e[:,2].min())/2; hd=H.P[np.linalg.norm(H.P-c,axis=1)<R*1.6]; 
        for up,LL,nn in((1,L,n),(-1,L*.45,n//2)):
            pts=[]
            for a in np.linspace(-.80,.86,26):   # find the lid's edge column by column
                x=c[0]+a*R*1.12; q=None
                for z in np.linspace(0,1,40)*R*.95*up+c[2]:
                    h=H.tree.ray_cast(Vector((x,c[1]-.05,z)),Vector((0,1,0)),.05+R*.2); er=R*R-(x-c[0])**2-(z-c[2])**2; ey=c[1]-np.sqrt(er) if er>0 else 9
                    if h[0] is not None and h[0][1]<ey-.0001: q=np.array(h[0]); break
                if q is not None: pts.append(q)
            if len(pts)<6: continue
            pts=np.array(pts); 
            for _ in range(4): pts[1:-1]=(pts[:-2]+2*pts[1:-1]+pts[2:])/4
            t=np.linspace(0,len(pts)-1.001,nn)+r.random(nn)*.1; i=np.clip(t.astype(int),0,len(pts)-2); f=(t-i)[:,None]; p=pts[i]*(1-f)+pts[i+1]*f; a=np.linspace(-1,1,nn)[:,None]*1.; dr=np.c_[a*.55+s*.15,np.full(nn,-1.),np.full(nn,.25*up)]; dr/=np.linalg.norm(dr,axis=1,keepdims=True); q=np.linspace(0,1,7)[None,:,None]; ln=LL*r.uniform(.7,1.1,(nn,1,1)); O=p[:,None]+dr[:,None]*ln*q+np.array([0,0,1.])*up*ln*.55*q**2+r.normal(size=(nn,1,3))*.0005*q; curves('lash',O,.00006,mat)
def head(d,sm,fem=False,iris=(.05,.022,.01),line=None,cap=.88,capwhere=None,ink=None,chest=None):
    line=line or (HLF if fem else HL); H=Head(); H.fem=fem; H.line=line; p=d['parts']; Q=p['head']['Q']; n=len(Q); cy=(d['lm']['l-eye'][1]+d['lm']['head'][1])/2; ez=(p['eyel']['Q'][:,2].max()+p['eyel']['Q'][:,2].min())/2
    for k_ in 'lr': e_=p['eye'+k_]['Q']; d['lm'][k_+'-eye']=((e_.max(0)+e_.min(0))/2).tolist()
    bp,bf=d['body']; hz=bp[bp[:,2]>ez-.02]; H.c=np.array([0,(hz[:,1].min()+hz[:,1].max())/2,ez+.012]); print('eye',ez,'top',hz[:,2].max(),'y',hz[:,1].min(),hz[:,1].max()); H.top=hz[:,2].max(); H.back=hz[:,1].max(); H.front=hz[:,1].min(); H.ez=ez
    fl={k:np.r_[mask(k),np.zeros(max(0,n-NV))][:n] for k in MASK}; ve=Q-H.c; fl['ear']=fl['ear']*(np.degrees(np.arctan2(ve[:,2],np.hypot(ve[:,0],ve[:,1])))<7)*(ve[:,2]>-.085); sc=scalpfn(Q,H.c,line)*cap*(fl['ear']<.3); 
    if capwhere is not None: sc=sc*capwhere(Q-H.c)
    fl['scalp']=sc; fl['lid']=fl['lid']*np.clip((Q[:,2]-ez+.0035)/.004,0,1); v=Q-H.c; fl['beard']=np.clip((-.035-v[:,2]+abs(v[:,0])*.35)/.02,0,1)*np.clip((v[:,2]+.13)/.02,0,1)*np.clip((.03-v[:,1])/.03,0,1)*(1-np.clip(fl['lip']*2,0,1)); fl['ink']=ink(Q,H) if ink else np.zeros(n)
    hF,hU=list(p['head']['F']),p['head']['uv']
    if chest:
        have={tuple(sorted(f)) for f in hF}; vt,fu=fulluv(); add=[i for i,f in enumerate(bf) if tuple(sorted(f)) not in have and chest(bp[f].mean(0))]; hF=hF+[bf[i] for i in add]; hU=np.concatenate([hU]+[vt[fu[i]] for i in add])
    H.o=quads('head',Q,hF,hU,[sm],2,fl=fl); H.o['part']='head'; H.P,H.I=ev(H.o); H.tree=BVHTree.FromPolygons([tuple(x) for x in H.P],H.I.tolist()); kd=cKDTree(Q); H.ear=fl['ear'][kd.query(H.P)[1]]
    if len(p['limbs']['F']): H.limb=quads('limb',Q,p['limbs']['F'],p['limbs']['uv'],[sm],2,fl={**fl,'scalp':fl['scalp']*0,'beard':fl['beard']*0})
    em=eyemat(iris)
    for k in 'lr':
        e=p['eye'+k]['Q']; c=(e.max(0)+e.min(0))/2; R=(e[:,2].max()-e[:,2].min())/2; bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=64,radius=R,location=c); o=bpy.context.object; bpy.ops.object.transform_apply(location=True); q=np.array([x.co[:] for x in o.data.vertices]); w=(q-c)/R; a=np.hypot(w[:,0]-(.0),w[:,2]+.02); a=np.where(w[:,1]<0,a,1.2); bul=np.where((w[:,1]<0)&(a<.5),1+.035*(1-(a/.5)**2),1); q=c+(q-c)*bul[:,None]; o.data.vertices.foreach_set('co',q.astype('f').ravel()); o.data.attributes.new('er','FLOAT','POINT').data.foreach_set('value',a.astype('f')); o.data.attributes.new('rest','FLOAT_VECTOR','POINT').data.foreach_set('vector',q.astype('f').ravel()); o.data.shade_smooth(); o.data.materials.append(em)
    return H
_UV=None
def fulluv():
    global _UV
    if _UV is None:
        vt=[];f=[];g=''
        for l in open(A+'mh/makehuman/data/3dobjs/base.obj'):
            p=l.split()
            if not p: continue
            if p[0]=='vt': vt.append([float(x) for x in p[1:3]])
            elif p[0]=='g': g=p[1]
            elif p[0]=='f' and g=='body': f.append([int(q.split('/')[1])-1 for q in p[1:]])
        _UV=(np.array(vt),f)
    return _UV
def bareskin(d,sm,keep,ink=None,H=None,name='bare'):   # body skin with its own picture coordinates
    P,F=d['body']; vt,fu=fulluv(); k=[i for i,f in enumerate(F) if keep(P[f].mean(0))]; n=len(P); z=np.zeros(n); fl={m:z for m in('lip','lid','cheek','ear','nose','scalp','beard')}; fl['ink']=ink(P,H) if ink else z; return quads(name,P,[F[i] for i in k],np.concatenate([vt[fu[i]] for i in k]),[sm],2,fl=fl)
# ---------------------------------------------------------------- clothes
def garment(names,d,mat,vox=.0045,it=5,thick=.0028,seam=None,cut=None):
    """several simulated pieces welded into one garment"""
    V_=[];F_=[];o=0
    for n in names: p=d['parts'][n]; V_.append(p['Q']); F_+=[[i+o for i in f] for f in p['F'] if not(n=='top' and cut is not None and cut(p['Q'][f].mean(0)))]; o+=len(p['Q'])
    o=0
    for n in names:
        if n.startswith('slv'): F_.append([i+o for i in range(44)])   # close the sleeve where it meets the shoulder
        o+=len(d['parts'][n]['Q'])
    V_=np.concatenate(V_); m=D.meshes.new('g'); m.from_pydata(V_.tolist(),[],F_); ob=D.objects.new('garment',m); bpy.context.scene.collection.objects.link(ob); s=ob.modifiers.new('a','SOLIDIFY'); s.thickness=thick*2.2; s.offset=0; r=ob.modifiers.new('b','REMESH'); r.mode='VOXEL'; r.voxel_size=vox; r.use_smooth_shade=True; q=ob.modifiers.new('c','CORRECTIVE_SMOOTH' if 0 else 'SMOOTH'); q.iterations=it; q.factor=.5
    dg=bpy.context.evaluated_depsgraph_get(); m2=D.meshes.new_from_object(ob.evaluated_get(dg)); D.objects.remove(ob); P=np.empty(len(m2.vertices)*3,'f'); m2.vertices.foreach_get('co',P); P=P.reshape(-1,3)
    if seam is not None:    # melt the ridge where sleeve meets shoulder
        e=np.empty(len(m2.edges)*2,'i'); m2.edges.foreach_get('vertices',e); e=e.reshape(-1,2); import scipy.sparse as sp; A_=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(P),)*2).tocsr(); dg_=np.asarray(A_.sum(1)).ravel(); w=np.max([np.exp(-(np.linalg.norm(P-np.array(c),axis=1)/r_)**2) for c,r_ in seam],0)[:,None]
        for _ in range(60): P=P+(A_@P/np.maximum(dg_,1)[:,None]-P)*.6*w
        m2.vertices.foreach_set('co',P.astype('f').ravel())
    m2.attributes.new('rest','FLOAT_VECTOR','POINT').data.foreach_set('vector',P.astype('f').ravel()); m2.materials.clear(); m2.materials.append(mat); m2.shade_smooth(); ob=D.objects.new('garment',m2); bpy.context.scene.collection.objects.link(ob); return ob
def weave(tex,col,scale=8.,gamma=1.,ro=.85,fold=1.,sheen=.3,layer2=None):
    global_=N('weave'); g=global_; re=at(g,'rest',True); t=g.tex(tex,re,box=.2,scale=scale).outputs[0]; t=g.n('Gamma',i_Color=t,i_Gamma=gamma).outputs[0]; c=g.mix(1.,t,col,'MULTIPLY'); mp=g.n('Mapping',i_Vector=re); mp.inputs['Scale'].default_value=(1,1,.3); fo=g.noise(13,3,mp.outputs[0],.5,1.); c=g.mix(g.ramp(g.noise(4,6,re),.4,.75,0,.28),c,g.mix(1.,c,(.62,.57,.52),'MULTIPLY')); h=g.tex('tx/rough_linen_disp.jpg',re,True,.25,7.).outputs[0]; dv=g.tex('tx/rough_linen_diff.jpg',re,False,.25,7.).outputs[0]; bw=g.n('RGBToBW',i_Color=dv).outputs[0]; c=g.mix(.55,c,g.mix(1.,c,g.n('CombineColor',i_Red=g.ramp(bw,.1,.6,.55,1.25),i_Green=g.ramp(bw,.1,.6,.55,1.25),i_Blue=g.ramp(bw,.1,.6,.55,1.25)).outputs[0],'MULTIPLY')); b=g.n('Bump',i_Height=fo,i_Strength=.4*fold,i_Distance=.015).outputs[0]; b=g.n('Bump',i_Height=h,i_Strength=.35,i_Distance=.0012,i_Normal=b).outputs[0]; g.pbr(c,ro,b,Sheen_Weight=sheen,Sheen_Roughness=.45); return g.m
CHEST=lambda d:(lambda c:c[2]>d['lm']['neck'][2]-.32 and abs(c[0])<.12 and c[1]<d['lm']['neck'][1]+.05)
def piece(d,n,mat,sub=1):
    p=d['parts'][n]; return quads(n,p['Q'],p['F'],p['uv'],[mat],sub)
CT='cast_t/'
def kimono(H,d,main,lower,collar,inner,belt,lady=False,hak=True):
    lm=d['lm']; s=np.array(lm['l-shoulder']); se=[(s*[i,1,1]+[0,0,-.0],.075) for i in(1,-1)]; nk=np.array(lm['neck']); en=d['waist']+(.11 if lady else .02); hh=nk[2]-en
    def cut(c): return c[1]<nk[1]+.015 and abs(c[0])<.070*(1-(nk[2]-c[2])/(hh*.47))+.004 or c[2]>nk[2]+.0 and abs(c[0])<.066
    garment(['top','slv1','slv-1'],d,main,seam=se,cut=cut); 0
    def lift(n,k):
        Q=d['parts'][n]['Q']; v=Q-np.array([0,nk[1]+.02,0]); v[:,2]=0; d['parts'][n]['Q']=Q+v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-9)*k
    for n,k in(('inR',.004),('inL',.005),('coR',.006),('coL',.008),('belt',.004)): lift(n,k)
    o=piece(d,'skirt',lower if hak else main,1); so=o.modifiers.new('t','SOLIDIFY'); so.thickness=.004
    for n in('inR','inL'): piece(d,n,inner,2)
    for n in('coR','coL'): piece(d,n,collar,2)
    piece(d,'belt',belt,2)
    for n in('ita',): 
        if n in d['parts']: piece(d,n,lower,2)
    for n in('kn1','kn2'):
        if n in d['parts']: piece(d,n,belt,2)
def bodyuv(): 
    return None
def shell(d,keep,off,mat,sub=2,smooth=0,name='shell',th=.002,push=None):
    P,F=d['body']; P=P.copy(); T=[f for f in F if keep(P[f].mean(0),f)]; nr=np.zeros_like(P)
    for f in F: n=np.cross(P[f[1]]-P[f[0]],P[f[2]]-P[f[0]]); nr[f]+=n
    nr/=np.maximum(np.linalg.norm(nr,axis=1,keepdims=True),1e-12)
    if smooth:
        import scipy.sparse as sp; e=np.array([(f[q],f[(q+1)%len(f)]) for f in F for q in range(len(f))]); A_=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(P),)*2).tocsr(); A_.data[:]=1; dg=np.maximum(np.asarray(A_.sum(1)).ravel(),1); 
        P0=P.copy()
        for _ in range(smooth): P=P+(A_@P/dg[:,None]-P)*.5
        P=P+nr*np.maximum(0,((P0-P)*nr).sum(1,keepdims=True))   # cloth bridges hollows but never sinks into the body
    P=P+nr*(off(P) if callable(off) else off)[...,None] if callable(off) else P+nr*off
    uv=np.zeros((sum(len(f) for f in T),2)); o=quads(name,P,T,uv,[mat],sub); s=o.modifiers.new('t','SOLIDIFY'); s.thickness=th; return o
# ---------------------------------------------------------------- photo studio
def studio(cam,look,fov,res,keyl,fill,rim,bg=(.10,.10,.105),amb=.18,dof=None):
    s=bpy.context.scene
    def area(p,t,sz,pw,c):
        l=D.lights.new('a','AREA'); l.energy=pw; l.size=sz; l.color=c; o=D.objects.new('a',l); s.collection.objects.link(o); o.location=p; o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    for a in(keyl,fill)+tuple(rim): area(*a)
    w=D.worlds.new('w'); s.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*bg,1); b.inputs[1].default_value=amb/.18
    c=D.cameras.new('c'); o=D.objects.new('c',c); s.collection.objects.link(o); s.camera=o; o.location=cam; o.rotation_euler=(Vector(look)-Vector(cam)).to_track_quat('-Z','Y').to_euler(); c.sensor_fit='VERTICAL'; c.sensor_height=24; c.lens=12/math.tan(math.radians(fov)/2); c.clip_start=.01; s.render.resolution_x,s.render.resolution_y=res
    if dof: c.dof.use_dof=True; c.dof.focus_distance=dof[0]; c.dof.aperture_fstop=dof[1]
    return o
