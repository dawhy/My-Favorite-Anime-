from who import *
LIGHT={};BG={};ANG={'neon':.35,'neon_pink':-1.62,'neon_wine':-.28}
def iri(name='iri',uvtex=None,dark=(.012,.016,.026),amount=1.,top=9):
    """dark shell cloth with a shimmering teal, red and magenta print"""
    g=N(name); re=at(g,'rest',True); n1=g.noise(11,5,re,.65,1.8); n2=g.noise(24,7,re,.7,2.6); n3=g.noise(6,3,re,.5,.8)
    ed=g.math('ABSOLUTE',g.math('SUBTRACT',g.math('FRACT',g.math('MULTIPLY',n2,7.)),.5)); line=g.ramp(ed,.04,.10,1,0); hue=g.n('ValToRGB',i_Fac=n1); e=hue.color_ramp.elements; e[0].position=.34; e[0].color=(.0,.30,.33,1); e[1].position=.68; e[1].color=(.55,.015,.20,1)
    for p,c in((.44,(.01,.10,.22)),(.51,(.30,.01,.02)),(.58,(.62,.05,.03)),(.63,(.25,.01,.35))): x=e.new(p); x.color=(*c,1)
    col=hue.outputs[0]; m=g.math('MULTIPLY',g.math('ADD',g.math('MULTIPLY',line,.9),g.ramp(n2,.5,.66,0,.45)),g.ramp(n3,.42,.6,.12,1.)); c=g.mix(g.math('MULTIPLY',m,amount,clamp=True),dark,col)
    wr=g.noise(9,4,re,.55,1.5); fine=g.noise(55,5,re,.6,1.); b=g.n('Bump',i_Height=wr,i_Strength=.75,i_Distance=.03).outputs[0]; b=g.n('Bump',i_Height=fine,i_Strength=.3,i_Distance=.004,i_Normal=b).outputs[0]; h=g.tex('tx/fabric_leather_01_disp.jpg',re,True,.25,5.).outputs[0]; b=g.n('Bump',i_Height=h,i_Strength=.3,i_Distance=.0012,i_Normal=b).outputs[0]
    q=g.pbr(c,g.ramp(fine,.3,.7,.24,.46),b,Metallic=.25,Coat_Weight=.55,Coat_Roughness=.16); q.inputs['Thin Film Thickness'].default_value=430; q.inputs['Thin Film IOR'].default_value=1.6; g.set(q,'Emission Color',col); g.set(q,'Emission Strength',g.math('MULTIPLY',g.math('MULTIPLY',line,m),.28*amount)); return g.m
def leather(col=(.008,.009,.012),ro=.32,crease=1.):
    g=N('leather'); re=at(g,'rest',True); h=g.tex('tx/fabric_leather_01_disp.jpg',re,True,.25,6.).outputs[0]; wr=g.noise(22,6,re,.6,1.5); b=g.n('Bump',i_Height=wr,i_Strength=.45*crease,i_Distance=.012).outputs[0]; b=g.n('Bump',i_Height=h,i_Strength=.4,i_Distance=.0012,i_Normal=b).outputs[0]; g.pbr(col,g.ramp(wr,.3,.7,ro-.08,ro+.12),b,Coat_Weight=.35,Coat_Roughness=.2); return g.m
def metal(c=(.55,.56,.58),r=.18): g=N('metal'); g.pbr(c,r,Metallic=1.); return g.m
def lamp(c,p): g=N('lamp'); e=g.n('Emission',i_Color=(*c,1),i_Strength=p); g.t.links.new(e.outputs[0],g.out.inputs[0]); return g.m
def box(p,sz,mat,rot=(0,0,0),bev=.002):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot); o=bpy.context.object; o.scale=sz; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; o.data.materials.append(mat); return o
def bokeh(cam,look,seed,cols,n=26,dist=(5,11),w=(.12,.5),pw=(3,14),spread=.55):
    r=np.random.default_rng(seed); f=nrm(np.array(look)-np.array(cam)); rt=nrm(np.cross(f,[0,0,1])); up=np.cross(rt,f)
    for i in range(n):
        q=r.uniform(*dist); p=np.array(cam)+f*q+rt*r.uniform(-spread,spread)*q*.62+up*r.uniform(-spread,spread)*q*.7; a=r.uniform(*w); b_=a*r.choice([.12,.3,1,2.6]); o=box(p,(a,.02,b_),lamp(cols[r.integers(len(cols))],r.uniform(*pw))); o.rotation_euler=(0,0,math.atan2(rt[1],rt[0]))
def view(H,a,dist=1.5): look=H.c+np.array([0,0,-.045]); return look+np.array([np.sin(a)*dist,-np.cos(a)*dist,.05]),look
def drape(H,L,where,mat,n,sd,trees,front=1.,out=.35,G=220,name='long',curl=.004,cf=16,line=None,off=.006):
    def f(v,n_,t,r): s=np.sign(v[:,:1]+1e-6); low=(v[:,2:]<-.02); return np.where(low,np.array([0,-.08*front,-1.]),nrm(np.c_[s[:,0]*out*2.2,np.where(v[:,1]<0,-.12*front,.2),np.full(len(v),-1.)]))
    grow(H,L,f,n,G=G,K=34,grav=.5,stiff=.62,off=off,clump=.62,frizz=.004,mat=mat,sd=sd,tsd=.10,lsd=.18,where=where,trees=trees,curl=curl,cf=cf,line=line,name=name)
def neon(d):
    H=head(d,skinmat(SK+'young_asian_female.jpg',(.80,.66,.57),lip=(.30,.075,.06),shadow=(.10,.035,.045,.65),blush=.35,wet=.5),True); m=strandmat([(.004,.006,.012),(.006,.010,.020),(.003,.004,.007)],.26,tip=(.006,.014,.030)); brows(H,d,m,280,.2); lashes(H,d,strandmat(BLACK),.0085)
    jm=iri(); jk=None
    for k in d['parts']:
        if k.startswith('male_'):
            p=d['parts'][k]; Q=p['Q']; pz=d['lm']['pelvis'][2]; sh=d['lm']['l-shoulder'][2]; c=np.array([0,Q[:,1].mean(),0]); v=Q-c; v[:,2]=0; w=Z(Q[:,2],pz-.03,pz+.05)*(1-Z(Q[:,2],sh-.0,sh+.05)); fr=(abs(Q[:,0])<.05)&(Q[:,1]<c[1]); P2=Q.copy(); ax=np.where(abs(Q[:,0])>.19,1,0)
            P2[:,:2]+=(nrm(v)*(w*(.020+.010*noise3(Q,16,3))*(1-ax)*(1-fr*.7))[:,None])[:,:2]
            for s,a,b in((1,'l-elbow','l-hand'),(-1,'r-elbow','r-hand')):   # puffed arms
                for j0,j1 in((a.replace('elbow','shoulder'),a),(a,b)):
                    A0,A1=np.array(d['lm'][j0]),np.array(d['lm'][j1]); u=A1-A0; t=np.clip(((Q-A0)@u)/(u@u),0,1); o=Q-(A0+t[:,None]*u); dd=np.linalg.norm(o,axis=1); k_=(dd<.09)&(t>.06)&(t<.97)&(ax>0); P2[k_]+=(nrm(o)*(.016+.010*np.sin(t*26))[:,None])[k_]
            p['Q']=P2; jm2=suitmat(X+'proxies/clothes/'+k+'.webp'); hi=[f for f in p['F'] if Q[f][:,2].mean()>pz-.035]; o=quads('jacket',P2,p['F'],p['uv'],[jm,leather((.012,.012,.016),.4)],2); mi=np.array([0 if Q[f][:,2].mean()>pz-.02 else 1 for f in p['F']]); o.data.polygons.foreach_set('material_index',mi.astype('i')); jk=o
        elif k.startswith('shoes'): piece(d,k,leather(),1)
    hq=d['parts']['hood']['Q']; hc=hq.mean(0); t_=np.clip((hq[:,2]-(H.c[2]-.10))/.08,0,1)[:,None]; hq2=H.c+(hq-H.c)*np.array([.84,.86,.86]); d['parts']['hood']['Q']=hq*(1-t_)+hq2*t_
    hd=piece(d,'hood',iri('iri2',amount=.8),1); trees=[BVHTree.FromPolygons([tuple(x) for x in a],b.tolist()) for a,b in (ev(jk),)]
    drape(H,.40,lambda v:((v[:,1]<.03)&(abs(v[:,0])>.004))*1.,m,42000,2,trees,front=1.25,out=.13); pt_=np.array([0,-.0,.12])
    lm=d['lm']; nz=lm['neck']; ck=np.array([0,nz[1]-.004,nz[2]+.035]); ring(ck,.0545,.0068,leather((.006,.006,.008),.3),(.22,0,0)).scale=(1,1.08,1.6); ring(ck+[0,-.066,-.014],.0085,.0017,metal((.75,.55,.2),.2),(1.4,0,0))
    c=nz[0:1]; g=metal((.80,.58,.22),.2); s=np.linspace(-1,1,60)
    for x in s: p=np.array([x*.062,nz[1]-.052-.035*(1-x*x)**.5,nz[2]-.055*(1-abs(x)**1.8)+.005]); h=H.tree.find_nearest(Vector(p)); bpy.ops.mesh.primitive_uv_sphere_add(radius=.0021,segments=10,ring_count=6,location=p); bpy.context.object.data.materials.append(g)
    cm,lk=view(H,ANG['neon']); bokeh(cm,lk,4,[(1,.05,.45),(0,.75,.85),(1,.35,.03),(.9,.02,.25)],34); c=H.c
    LIGHT['neon']=((c+[-.55,-1.15,.55],c,.8,17,(1,.80,.70)),(c+[1.1,-.5,.0],c,.8,12,(.1,.75,1)),[(c+[-1.0,.7,.35],c,.5,30,(1,.08,.42)),(c+[.8,1.0,.5],c,.5,26,(.05,.75,.95))]); BG['neon']=(.012,.018,.035); return H
def neon_pink(d):
    side=lambda v:np.clip((-v[:,0]-.018)/.004,0,1)*np.clip((.115-v[:,2]*1.0-abs(v[:,0])*.35+.0)/.01,0,1)   # her right side is shaved
    def ink(P,H):
        v=P-H.c; sh=np.array(d['lm']['r-shoulder']); el=np.array(d['lm']['r-elbow']); a=(v[:,0]<-.03)&(v[:,2]>-.03)&(v[:,1]>-.045); fc=(v[:,0]<-.045)&(v[:,2]<.02)&(v[:,2]>-.055)&(v[:,1]>-.06)&(v[:,1]<-.0); nb=(v[:,2]<-.09)&(v[:,2]>-.42)&((v[:,1]>.0)|(abs(v[:,0])>.125)); return np.where(a|fc|nb,1.,0.)*(1-np.clip(mask('ear')[:len(P)]*4,0,1) if len(P)<=NV else 1.)
    sm=skinmat(SK+'young_asian_female.jpg',(.86,.72,.64),lip=(.33,.05,.07),shadow=(.05,.012,.03,.8),blush=.3,wet=.55,ink=True,scalpc=(.20,.085,.10)); H=head(d,sm,True,cap=.45,ink=ink,chest=lambda c:c[2]>d['lm']['pelvis'][2]+.05)
    pk=[(.75,.02,.24),(.95,.06,.38),(.55,.01,.20)]; m=strandmat(pk,.28,tip=(1.,.10,.45)); dk=strandmat(BLACK); brows(H,d,dk,280,.2); lashes(H,d,dk,.0095); nos=lambda v:1.-side(v); trees=[]
    body=H.tree
    def f(v,n_,t,r): return np.where(v[:,2:]<.03,np.array([-.04,.12,-1.]),nrm(np.c_[np.where(v[:,0]>-.0,.55,-.35),np.where(v[:,1]<-.05,.2,1.0),np.full(len(v),-.15)]))
    grow(H,.36,f,30000,G=230,K=34,grav=1.1,stiff=.55,off=.010,clump=.6,frizz=.006,mat=m,sd=3,tsd=.35,lsd=.35,where=nos,trees=[],curl=.008,cf=34,name='mane',rad=.00007,lay=1.)
    grow(H,.17,lambda v,n_,t,r:nrm(np.c_[np.full(len(v),.55),np.full(len(v),-.55),np.full(len(v),.25-1.3*t)]),7000,G=50,K=24,grav=1.,stiff=.6,off=.008,clump=.7,frizz=.004,mat=m,sd=5,tsd=.1,where=lambda v:nos(v)*(v[:,1]<-.03),curl=.003,lay=1.)
    grow(H,.0035,lambda v,n_,t,r:nrm(n_+np.array([0,.6,-.3])),26000,G=600,K=5,grav=0,stiff=.6,off=.0004,clump=0,frizz=.0004,mat=strandmat([(.35,.03,.14),(.22,.02,.09)],.35),sd=8,where=side,rad=.00004,name='stub')
    lt=leather(); nz=np.array(d['lm']['neck']); sh=np.array(d['lm']['l-shoulder'])
    shell(d,lambda c,f:c[2]>d['lm']['pelvis'][2] and c[2]<nz[2]-.045-(.02 if c[1]<nz[1] else .10-abs(c[0])*.55) and abs(c[0])<sh[0]-.045+max(0,(c[1]-nz[1]))*0,.005,lt,2,12)
    # tall leather collar in overlapping bands
    for i in range(4):
        z=nz[2]-.012+i*.022; R=.078-.004*i; k=64; an=np.linspace(0,6.283,k,endpoint=False); rows=[]
        for t,o_ in((-.013,.0),(-.010,.004),(0,.006),(.010,.004),(.013,.0)): rows+=[[np.sin(a)*(R+o_),nz[1]+.006+i*-.003-np.cos(a)*(R+o_)*1.06,z+t+.010*np.cos(a)*-1] for a in an]
        F=[(r_*k+j,r_*k+(j+1)%k,(r_+1)*k+(j+1)%k,(r_+1)*k+j) for r_ in range(4) for j in range(k)]; quads('collar',np.array(rows),F,np.zeros((len(F)*4,2)),[lt],1)
    def strap(pts,w,th=.004,off=.006):
        pts=np.array(pts); s=np.linspace(0,len(pts)-1,60); q=np.stack([np.interp(s,np.arange(len(pts)),pts[:,i]) for i in range(3)],1)
        for _ in range(8): q[1:-1]=(q[:-2]+2*q[1:-1]+q[2:])/4
        o=[];nn=[]
        for x in q: h=body.find_nearest(Vector(x)); nn.append(h[1]); o.append(np.array(h[0]))
        o=np.array(o); nn=np.array(nn)
        for _ in range(6): nn[1:-1]=(nn[:-2]+2*nn[1:-1]+nn[2:])/4; o[1:-1]=(o[:-2]+2*o[1:-1]+o[2:])/4
        t=nrm(np.gradient(o,axis=0)); sd=nrm(np.cross(t,nn)); R=[]
        for a,b in((-.5,0),(-.47,1),(0,1.25),(.47,1),(.5,0)): R.append(o+sd*w*a+nn*(off+th*b))
        R=np.concatenate(R); n=len(o); F=[(r_*n+j,r_*n+j+1,(r_+1)*n+j+1,(r_+1)*n+j) for r_ in range(4) for j in range(n-1)]; quads('strap',R,F,np.zeros((len(F)*4,2)),[lt],1)
    y=nz[1]+.12
    for s in(1,-1): strap([[s*.085,nz[1]-.03,nz[2]-.02],[s*.095,y-.05,nz[2]-.03],[s*.06,y,nz[2]-.12],[s*.01,y,nz[2]-.24]],.042)
    red=lamp((1,.02,.06),22); mt=metal((.10,.10,.11),.3)
    for i in range(8):
        z=nz[2]-.10-i*.034; h=body.ray_cast(Vector((0,nz[1]+.5,z)),Vector((0,-1,0))); yy=(h[0][1] if h[0] else y)+.016; box((0,yy,z),(.040-.001*i,.022,.026),mt,(.15,0,0),.005); box((.0,yy+.012,z),(.018,.006,.016),mt,(.15,0,0),.003)
        for s in(-1,1):
            if i%2==0: bpy.ops.mesh.primitive_uv_sphere_add(radius=.0042,location=(s*.0145,yy+.0115,z)); bpy.context.object.data.materials.append(red)
    # rings and drops in the ear
    e=np.where(H.ear>.6)[0]; E_=H.P[e]; E_=E_[E_[:,0]<0]; mm=metal((.7,.7,.72),.12); x=E_[:,0].min(); lo,hi=E_[:,2].min(),E_[:,2].max(); yb=E_[:,1].mean()
    for i,z in enumerate((lo+.022,lo+.012,lo+.002)): 
        h=H.tree.ray_cast(Vector((-.3,yb-.012+i*.001,z)),Vector((1,0,0))); px=(h[0][0] if h[0] else x)-.004; bpy.ops.mesh.primitive_cylinder_add(radius=.0062,depth=.006,location=(px,yb-.012,z),rotation=(0,1.57,0)); o=bpy.context.object; o.data.materials.append(mm); o.modifiers.new('b','BEVEL').width=.0012; ring((px-.003,yb-.012,z),.0042,.0011,mm,(0,1.57,0))
    bpy.ops.mesh.primitive_cone_add(radius1=.003,depth=.03,location=(x+.004,yb-.012,lo-.022),rotation=(3.14,0,0)); g=N('ruby'); g.pbr((.5,.0,.02),.08,Coat_Weight=1.); bpy.context.object.data.materials.append(g.m)
    cm,lk=view(H,ANG['neon_pink'],1.9); bokeh(cm,lk,11,[(1,.12,.6),(.85,.8,1),(.35,.4,1),(1,.05,.35)],22,(5,10),(.12,.4)); c=H.c; s=np.array([np.sin(-1.62),-np.cos(-1.62),0]); rt=np.array([-s[1],s[0],0])
    LIGHT['neon_pink']=((c+s*1.2+rt*.7+[0,0,.5],c,.8,24,(1,.86,.84)),(c+s*1.0-rt*1.1+[0,0,-.2],c,.9,9,(.35,.55,1)),[(c-s*.9-rt*.8+[0,0,.4],c,.5,20,(1,.06,.5)),(c-s*.9+rt*.9+[0,0,.3],c,.5,12,(.55,.45,1))]); BG['neon_pink']=(.012,.012,.035); return H
def ribbed():
    g=N('ribbed'); re=at(g,'rest',True); sp=g.n('SeparateXYZ',i_Vector=re); x,y,z=[sp.outputs[i] for i in range(3)]; ax=g.math('ABSOLUTE',x); d_=g.math('ADD',g.math('MULTIPLY',z,1.),g.math('MULTIPLY',ax,.75)); rib=g.math('SINE',g.math('MULTIPLY',d_,1500.)); big=g.math('ABSOLUTE',g.math('SINE',g.math('MULTIPLY',d_,120.))); nz=g.noise(14,5,re,.6,1.); shd=g.ramp(z,1.33,1.37); h=g.math('ADD',g.math('MULTIPLY',rib,.05),g.math('MULTIPLY',g.math('POWER',big,.35),shd)); wr=g.n('Bump',i_Height=nz,i_Strength=.35,i_Distance=.015).outputs[0]; b=g.n('Bump',i_Height=h,i_Strength=.6,i_Distance=.004,i_Normal=wr).outputs[0]
    c=g.mix(g.ramp(rib,-1,1),(.050,.010,.060),(.17,.040,.19)); c=g.mix(g.ramp(nz,.4,.7,0,.4),c,(.05,.012,.07)); g.pbr(c,g.ramp(nz,.3,.7,.36,.55),b,Coat_Weight=.15,Coat_Roughness=.3,Sheen_Weight=.15); return g.m
def neon_wine(d):
    H=head(d,skinmat(SK+'young_caucasian_female.jpg',(.92,.80,.76),lip=(.085,.006,.022),shadow=(.06,.010,.022,.85),blush=.35,wet=.55,lipro=.22),True,iris=(.09,.045,.05)); m=strandmat([(.010,.0012,.002),(.024,.0015,.003),(.005,.001,.0015)],.28,tip=(.05,.002,.005)); dk=strandmat(BLACK); brows(H,d,dk,330,.15); lashes(H,d,dk,.0105,190)
    tie=H.c+np.array([0,.055,.108]); swept(H,tie,46000,off=.006,puff=.020,mat=m,loose=.004,sd=2,wave=.002)
    for i,(a,b) in enumerate((((0,.02,.03),.030),((.025,.03,.02),.024),((-.024,.03,.025),.024))): coil(tie+np.array(a),[.3*(i-1),.5,1],b,.017,3,7000,m,sd=i,messy=.007)
    tail(tie+np.array([0,.02,.04]),[tie+[.03,.05,.08],tie+[.06,.09,.05],tie+[.07,.11,-.03]],3500,m,.01,.03,frizz=.02,curl=.006,locks=22)
    f=lambda v,n_,t,r:nrm(np.c_[np.sign(v[:,0]+.008)*(.38-.5*t),np.full(len(v),-.30),np.full(len(v),.0-1.6*t)])
    grow(H,.17,f,6000,G=60,K=26,grav=.6,stiff=.7,off=.012,clump=.75,frizz=.006,mat=m,sd=9,tsd=.16,lsd=.35,where=lambda v:((v[:,1]<-.045)&(v[:,2]>.045)&(abs(v[:,0])>.02)&(abs(v[:,0])<.07))*1.,curl=.003,cf=18)
    nz=np.array(d['lm']['neck']); rb=ribbed(); pz=d['lm']['pelvis'][2]; hz=d['lm']['l-hand'][2]
    st=shell(d,lambda c,f:c[2]<nz[2]-.006 and c[2]>pz-.02 and not(c[2]<hz+.02 and abs(c[0])>.2),.006,rb,2,3); T=BVHTree.FromPolygons([tuple(x) for x in ev(st)[0]],ev(st)[1].tolist())
    k=72; an=np.linspace(-2.72,2.72,k); rows=[]; tt=np.linspace(0,1,7)
    for t in tt: rows+=[[np.sin(a)*(.074+.004*t),nz[1]+.004-.014*t-np.cos(a)*(.080+.010*t),nz[2]-.022+.070*t+.012*np.cos(a)*-1*(1-t)+.012*t*np.cos(a)*-1] for a in an]
    F=[(r_*k+j,r_*k+j+1,(r_+1)*k+j+1,(r_+1)*k+j) for r_ in range(6) for j in range(k-1)]; o=quads('collar',np.array(rows),F,np.zeros((len(F)*4,2)),[rb],1); o.modifiers.new('t','SOLIDIFY').thickness=.005
    dkm=leather((.02,.012,.03),.3); redm=N('buckle'); redm.pbr((.42,.008,.012),.22,Coat_Weight=1.); mt=metal((.45,.45,.5),.25)
    def onf(x,z): h=T.ray_cast(Vector((x,-1,z)),Vector((0,1,0))); return (np.array(h[0]),np.array(h[1])) if h[0] is not None else (None,None)
    def bar(x0,z0,x1,z1,w,mat,off=.003,th=.003):
        s=np.linspace(0,1,14); R=[]; c=[onf(x0+(x1-x0)*t,z0+(z1-z0)*t) for t in s]; c=[q for q in c if q[0] is not None]; o=np.array([q[0] for q in c]); nn=np.array([-q[1] if q[1][1]>0 else q[1] for q in c]); t=nrm(np.gradient(o,axis=0)); sd=nrm(np.cross(t,nn)); n=len(o)
        for a,b in((-.5,0),(-.45,1),(.45,1),(.5,0)): R.append(o+sd*w*a+nn*(off+th*b))
        F=[(r_*n+j,r_*n+j+1,(r_+1)*n+j+1,(r_+1)*n+j) for r_ in range(3) for j in range(n-1)]; quads('bar',np.concatenate(R),F,np.zeros((len(F)*4,2)),[mat],1); return o[0],nn[0]
    zc=nz[2]-.06
    bar(0,nz[2]-.03,0,pz,.010,dkm,.002,.002)
    for s in(1,-1): bar(s*.012,nz[2]-.03,s*.016,pz,.0025,mt,.003,.0015)
    for i,z in enumerate((zc-.035,zc-.075)):
        for s in(1,-1):
            bar(s*.020,z,s*.105,z-.020+.055*(i==0),.014,dkm,.003,.003); p,n_=onf(s*.036,z+.002); box(p+np.array([0,-.009,0]),(.024,.009,.021),redm.m,(0,s*.2,s*-.15),.003); box(p+np.array([s*.0,-.013,0]),(.010,.006,.012),mt,(0,s*.2,0),.002); bar(s*.062,z-.018,s*.098,z-.030,.005,mt,.006,.002)
    for s in(1,-1): p,n_=onf(s*.125,zc+.005); box(p+np.array([0,-.006,0]),(.016,.008,.012),redm.m,(0,0,s*-.4),.002)
    # hoops, nose ring, small jewels under the eyes
    sv=metal((.8,.8,.82),.1); e=H.P[H.ear>.6]
    for s in(1,-1): q=e[np.sign(e[:,0])==s]; lo=q[q[:,2].argmin()]; ring((s*(abs(lo[0])+.001),lo[1],lo[2]-.024),.026,.0011,sv,(1.57,0,1.2*s))
    L=d['lm']
    for s,k_ in((1,'l-eye'),(-1,'r-eye')):
        for dx,dz,r_ in((0,-.017,.0016),(.004,-.021,.0012),(-.002,-.027,.0010),(-.003,-.034,.0014),(.012,-.014,.0012),(.019,-.006,.0014)): h=H.tree.ray_cast(Vector((L[k_][0]+s*dx,-1,L[k_][2]+dz)),Vector((0,1,0))); bpy.ops.mesh.primitive_uv_sphere_add(radius=r_,location=h[0]); bpy.context.object.data.materials.append(sv)
    h=H.tree.ray_cast(Vector((-.011,-1,L['l-eye'][2]-.045)),Vector((0,1,0))); ring(np.array(h[0])+[0,.001,-.001],.0042,.0006,sv,(1.57,0,.6))
    cm,lk=view(H,ANG['neon_wine']); bokeh(cm,lk,21,[(1,.92,.85),(.25,.45,1),(1,.75,.5),(.5,.6,1)],20,(5,10),(.15,.6),(1.5,7)); c=H.c
    LIGHT['neon_wine']=((c+[-.6,-1.1,.6],c,.7,17,(1,.88,.84)),(c+[1.2,-.6,.0],c,1.,7,(.45,.6,1)),[(c+[-.9,.9,.4],c,.5,15,(1,.8,.75)),(c+[.9,.9,.5],c,.5,14,(.3,.5,1))]); BG['neon_wine']=(.012,.018,.035); return H
