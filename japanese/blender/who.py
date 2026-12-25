from film import *
def load(n): return pickle.load(open(A+f'hq/{n}.pkl','rb'))
Z=lambda v,a,b:np.clip((v-a)/(b-a),0,1)
def nrm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
SK=X+'skins/'
def samurai(d):
    H=head(d,chest=CHEST(d),sm=skinmat(SK+'young_asian_male.jpg',(.90,.80,.72),stub=.5,blush=.2)); m=strandmat(BLACK); tie=H.c+np.array([0,.075,.098])
    swept(H,tie,26000,off=.005,puff=.012,mat=m,loose=.004,wave=.0015)
    def back(v,n,t,r): return nrm(np.array([0,.9,.15])+v*np.array([6,3,2]))*(1-t)+np.array([0,.35,-1])*t
    grow(H,lambda v:np.where(v[:,1]>.02,.085,.055),back,16000,G=420,grav=.6,stiff=.72,off=.007,clump=.75,frizz=.004,mat=m,sd=3,tsd=.35,lsd=.4,where=lambda v:(v[:,1]>-.03)*1.)
    grow(H,.13,lambda v,n,t,r:np.array([0,-.45,-.7])+np.sign(v[:,:1])*np.array([.22,0,0]),1900,G=34,grav=1.,stiff=.66,off=.008,clump=.9,frizz=.003,mat=m,sd=5,tsd=.4,lsd=.35,where=lambda v:((v[:,1]<-.055)&(v[:,2]>.05))*1.)
    coil(tie+np.array([0,.012,.012]),[0,.6,.8],.010,.010,2,3500,m)
    tail(tie+np.array([0,.012,.02]),[tie+[0,.045,.045],tie+[.01,.085,.02],tie+[.015,.10,-.04]],5000,m,.007,.022,frizz=.014,locks=26,curl=.003)
    brows(H,d,m,430,.35); lashes(H,d,m,.0055)
    kimono(H,d,weave(CT+'5.png',(.62,.63,.66),9.,1.5),weave(CT+'6.png',(.02,.02,.024),4.,1.),weave(CT+'7.png',(.018,.018,.022)),weave(CT+'7.png',(.7,.66,.56)),weave(CT+'7.png',(.012,.012,.014))); return H
def master(d):
    H=head(d,chest=CHEST(d),sm=skinmat(SK+'old_asian_male.jpg',(.78,.70,.64),stub=.5,blush=.25),cap=.35); m=strandmat([(.30,.29,.27),(.50,.49,.46),(.14,.135,.13)],.35); tie=H.c+np.array([0,.07,.10])
    swept(H,tie,24000,off=.003,puff=.004,mat=m,loose=.002); coil(tie+np.array([0,.01,.018]),[0,.4,1],.013,.011,3,4500,m); brows(H,d,m,300,.3); lashes(H,d,strandmat(BLACK),.004)
    # thin moustache and beard
    P=H.P; k=np.where((abs(P[:,0])<.03)&(P[:,1]<H.front+.035)&(P[:,2]<H.ez-.075)&(P[:,2]>H.ez-.125)&(scalpfn(P,H.c)<.1))[0]; r=np.random.default_rng(3); z=P[k]; lipz=d['lm']['l-eye'][2]-.068; ch=k[(P[k][:,2]<H.ez-.098)&(abs(P[k][:,0])<.017)]; i=r.choice(ch,900); p=P[i]+r.normal(size=(900,3))*.0012; s=np.linspace(0,1,12)[None,:,None]; ln=r.uniform(.02,.055,(900,1,1)); O=p[:,None]+np.array([0,-.25,-1])*ln*s+np.array([0,.25,0])*ln*s**2*.6-p[:,None]*np.array([1,0,0])*s*.6+r.normal(size=(900,1,3))*.003*s; curves('beard',O,.00006,m)
    kimono(H,d,weave(CT+'7.png',(.045,.07,.13),6.),weave(CT+'6.png',(.13,.12,.135),4.),weave(CT+'7.png',(.012,.018,.03)),weave(CT+'7.png',(.8,.75,.64)),weave(CT+'7.png',(.012,.012,.014))); return H
def crop(H,m,L=.055,sd=1,part=.03,n=34000,front=.075):
    def dr(v,n_,t,r): s=np.sign(v[:,:1]-part); return nrm(np.c_[v[:,0]*7+s[:,0]*.45,np.where(v[:,1]<0,-.45,.55),np.full(len(v),-.75)])
    grow(H,lambda v:np.where(v[:,2]>.045,np.where(v[:,1]<-.03,front,L*1.15),L*.55),dr,n,G=650,grav=.9,stiff=.5,off=.006,clump=.5,frizz=.0025,mat=m,sd=sd,tsd=.20,lsd=.3,lay=1.)
def man_1(d):
    H=head(d,chest=CHEST(d),sm=skinmat(SK+'middleage_asian_male.jpg',(.74,.62,.53),stub=.7)); m=strandmat(BLACK); crop(H,m); brows(H,d,m,430); lashes(H,d,m,.005); c=(.06,.115,.20)
    kimono(H,d,weave(CT+'6.png',c,3.5),None,weave(CT+'7.png',(.015,.018,.035)),weave(CT+'7.png',(.6,.54,.44)),weave(CT+'7.png',(.012,.012,.02)),hak=False); return H
def man_2(d):
    H=head(d,chest=CHEST(d),sm=skinmat(SK+'young_asian_male.jpg',(.68,.55,.45),stub=.35)); m=strandmat([(.006,.004,.003),(.010,.0065,.0045),(.004,.003,.0025)]); tie=H.c+np.array([0,.085,.075]); swept(H,tie,26000,off=.004,puff=.007,mat=m,loose=.003); coil(tie+np.array([0,.015,.012]),[0,.8,.6],.011,.011,2,3800,m); brows(H,d,m,400); lashes(H,d,m,.005)
    kimono(H,d,weave(CT+'11.png',(.26,.21,.06),4.),None,weave(CT+'7.png',(.04,.03,.012)),weave(CT+'7.png',(.6,.54,.44)),weave(CT+'7.png',(.02,.017,.012)),hak=False); return H
def updo(H,m,sd=0,high=1.):
    tie=H.c+np.array([0,.085,.062*high]); swept(H,tie,40000,off=.005,puff=.016,mat=m,loose=.0012,sd=sd); coil(tie+np.array([0,.022,.012]),[0,1,.45],.026,.017,2,9000,m,squash=1.1)
    grow(H,.13,lambda v,n,t,r:np.c_[np.sign(v[:,0])*.5,np.full(len(v),-.35),np.full(len(v),-1.)],900,G=16,grav=.8,stiff=.75,off=.006,clump=.85,frizz=.002,mat=m,sd=sd+7,where=lambda v:((v[:,1]<-.02)&(abs(v[:,0])>.05)&(v[:,2]<.055))*1.); return tie
def lady_1(d):
    H=head(d,chest=CHEST(d),sm=skinmat(SK+'young_asian_female.jpg',(.92,.84,.80),lip=(.36,.035,.03),shadow=(.35,.10,.08,.35),blush=.3),fem=True); m=strandmat(BLACK,.24); t=updo(H,m); brows(H,d,m,230,.15); lashes(H,d,m,.008)
    pin(t+np.array([0,.03,.03]),(.65,.42,.10),(.45,.02,.03)); kimono(H,d,weave(CT+'15.png',(.42,.065,.10),4.,1.,.6),None,weave(CT+'7.png',(.75,.66,.56)),weave(CT+'7.png',(.85,.8,.72)),weave(CT+'15.png',(.50,.33,.09),7.,1.,.5),lady=True,hak=False); return H
def lady_2(d):
    H=head(d,chest=CHEST(d),sm=skinmat(SK+'young_asian_female.jpg',(.85,.74,.68),lip=(.38,.09,.07),blush=.3),fem=True); m=strandmat([(.007,.0045,.0035),(.012,.0075,.005),(.004,.003,.0025)],.26)
    tie=H.c+np.array([0,.10,-.02]); swept(H,tie,40000,off=.005,puff=.010,mat=m,loose=.001); b=d['lm']['neck'][2]; tail(tie+np.array([0,.01,0]),[tie+[0,.035,-.06],[.0,tie[1]+.05,b-.10],[.0,tie[1]+.045,b-.26]],14000,m,.010,.020,frizz=.004,locks=20); brows(H,d,m,230,.15); lashes(H,d,m,.0075)
    kimono(H,d,weave(CT+'15.png',(.085,.17,.30),4.,1.,.7),None,weave(CT+'7.png',(.75,.69,.6)),weave(CT+'7.png',(.85,.8,.72)),weave(CT+'15.png',(.25,.035,.035),7.,1.,.5),lady=True,hak=False); return H
def pin(p,gold,red):
    g=N('gold'); g.pbr(gold,.22,Metallic=1.); r=N('red'); r.pbr(red,.18,Coat_Weight=1.)
    bpy.ops.mesh.primitive_cylinder_add(radius=.0018,depth=.19,location=p,rotation=(0,1.35,.3)); bpy.context.object.data.materials.append(g.m)
    q=p+np.array([.088,.02,.02]); bpy.ops.mesh.primitive_uv_sphere_add(radius=.0095,location=q); bpy.context.object.data.materials.append(r.m); bpy.context.object.data.shade_smooth()
def ring(p,R,r,mat,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,location=p,rotation=rot,major_segments=48,minor_segments=16); o=bpy.context.object; o.data.materials.append(mat); o.data.shade_smooth(); return o
def suitmat(tex):
    g=N('wool'); uv=g.n('UVMap',uv_map='uv').outputs[0]; re=at(g,'rest',True); c=g.mix(1.,g.tex(tex,uv).outputs[0],(.55,.56,.62),'MULTIPLY'); h=g.tex('tx/rough_linen_disp.jpg',re,True,.25,12.).outputs[0]; g.pbr(c,.7,g.n('Bump',i_Height=h,i_Strength=.2,i_Distance=.0006).outputs[0],Sheen_Weight=.25); return g.m
def citym(d):
    H=head(d,chest=CHEST(d),sm=skinmat(SK+'young_asian_male.jpg',(.86,.75,.67),stub=.3)); m=strandmat(BLACK,.24); crop(H,m,.05,4,.035,36000,.09); brows(H,d,m,400); lashes(H,d,m,.005)
    for k in d['parts']:
        if k.startswith('male_') or k.startswith('shoes'): piece(d,k,suitmat(X+'proxies/clothes/'+k+'.webp'),1)
    return H
