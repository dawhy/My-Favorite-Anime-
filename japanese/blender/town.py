import sys; sys.path.insert(0,'.')
from bl import *
Q=float(sys.argv[1]) if len(sys.argv)>1 else .5; SM=int(sys.argv[2]) if len(sys.argv)>2 else 40; OUT=sys.argv[3] if len(sys.argv)>3 else 'o1.png'
t0=time.time(); s=reset(); d=Dump('town'); rg=np.random.default_rng(4); HX,HZ=.05,19.8
# --- signs and flags get their carved, painted versions
from PIL import Image
gates=[];flags=[]
for i,m in enumerate(d.h['mat']):
    if m['map']<0: continue
    w,h=Image.open(f"town_t/{m['map']}.png").size
    if (w,h)==(344,798): gates.append(m['map'])
    if (w,h)==(192,1024): flags.append(m['map'])
print(len(gates),len(flags)); _sg=sign
sm={t:f'sg/{i//2}.png' for i,t in enumerate(gates)}; fm={t:f'sg/f{i}.png' for i,t in enumerate(flags)}
import bl
bl.WIDE=1.15
def sign2(t):
    k=int(t.split('/')[1][:-4]); g=N('sign'); uv=g.n('UVMap',uv_map='uv').outputs[0]
    if k in sm: c=g.tex(sm[k],uv).outputs[0]; h=g.tex(sm[k][:-4]+'_h.png',uv,True).outputs[0]; g.pbr(c,.72,g.n('Bump',i_Height=h,i_Strength=.8,i_Distance=.012).outputs[0]); return g.m
    if k in fm:
        c=g.tex(fm[k],uv).outputs[0]; b=g.n('BsdfDiffuse',i_Color=c); tr=g.n('BsdfTranslucent',i_Color=c); mx=g.n('MixShader'); g.set(mx,'0',.45); g.t.links.new(b.outputs[0],mx.inputs[1]); g.t.links.new(tr.outputs[0],mx.inputs[2]); g.t.links.new(mx.outputs[0],g.out.inputs[0]); return g.m
    return _sg(t)
bl.sign=sign2
hero=[]
def skip(e,m):
    if m['surf'] and e['v'] in(151*421,161*15): return True
    if e['skin'] or 'Physical' in m['t']:
        P=d.arr(e['p']); c=P.mean(0)
        if abs(c[2]-HZ)<.4 and abs(c[0]-HX)<.5:
            if e['part']=='skin': hero.append(P)
            if e['part'].startswith('hair') or (m['at'] and not e['part']): return True
    return False
bring(d,skip,hair=.7); H=hero[0]; H=H[H[:,1]>1.5]; hc=(H.max(0)+H.min(0))/2; print('head',H.min(0),H.max(0))
# --- the hero's hair: swept back, tied high, loose and untidy
def herohair():
    lo,hi=H.min(0),H.max(0); top=hi[1]; h=H[H[:,1]>top-.14]; c=(h.max(0)+h.min(0))/2; c[1]=top-.098; R=np.array([(h[:,0].max()-h[:,0].min())/2*.99+.006,.108,(h[:,2].max()-h[:,2].min())/2+.004]); print('skull',c,R); tie=c+np.array([0,.055,.118]); n=9000; k=9; u=rg.normal(size=(n*3,3)); u/=np.linalg.norm(u,axis=1,keepdims=True); face=(u[:,2]<-.35)&(u[:,1]<.52); low=u[:,1]<-.42; u=u[~face&~low][:n]; n=len(u); t=np.linspace(0,1,k)[None,:,None]; a=u[:,None]; b=((tie-c)/R); b/=np.linalg.norm(b); q=a*(1-t)+b*t; q/=np.maximum(np.linalg.norm(q,axis=2,keepdims=True),.2); puff=1.02+.035*np.sin(t*np.pi)*rg.random((n,1,1))+.03*np.sin(u[:,:1,None]*23+t*3); P=c+q*R*puff; P=P*(1-t**6)+tie*t**6; P+=rg.normal(size=(n,1,3))*.0035*np.sin(t*np.pi)
    m=hairmat(); strands('h1',Y(P),.0009,m)
    nc=60; A=[]
    for j in range(nc):
        th=rg.uniform(-1.9,1.9); L=rg.uniform(.08,.23); out=rg.uniform(.02,.075); w=90; t=np.linspace(0,1,11)[None,:,None]; dr=np.array([np.sin(th)*out,0,np.cos(th)*out*.9+.012]); base=tie+rg.normal(size=(w,1,3))*.009; up=rg.uniform(.0,.05); cl=rg.normal(size=(w,1,3))*.006; bend=rg.normal(size=3)*[.045,.0,.02]
        A.append(base+dr*np.sin(t*1.7)*1.1+np.array([0,1,0])*(up*np.sin(t*np.pi)-L*t**1.35)+bend*t**2+cl*np.sin(t*2.2)+rg.normal(size=(w,1,3))*.004*t**3)
    strands('h2',Y(np.concatenate(A)),.0009,m)
    n=260; u=rg.normal(size=(n,3)); u[:,2]=abs(u[:,2])*.9; u[:,1]=u[:,1]*.6; u/=np.linalg.norm(u,axis=1,keepdims=True); t=np.linspace(0,1,8)[None,:,None]; P=c+u[:,None]*R*(1.03+.22*t*rg.random((n,1,1)))+np.array([0,-1,0])*t**1.5*rg.uniform(.02,.12,(n,1,1))+rg.normal(size=(n,1,3))*.02*t**2; strands('h3',Y(P),.0006,m)
    # cloth tie
    g=N('tie'); g.pbr((.5,.02,.02),.8); bpy.ops.mesh.primitive_torus_add(major_radius=.013,minor_radius=.006,location=Y(tie+np.array([0,.0,.004]))); bpy.context.object.data.materials.append(g.m)
herohair()
# --- trampled ground, really modelled
def smp(f,u,v):
    a=np.asarray(Image.open(f).convert('L')).astype(np.float32)/255; h,w=a.shape; x=(u%1)*w; y=((1-v)%1)*h; i=x.astype(int)%w; j=y.astype(int)%h; fx=x-np.floor(x); fy=y-np.floor(y); i2=(i+1)%w; j2=(j+1)%h; return (a[j,i]*(1-fx)+a[j,i2]*fx)*(1-fy)+(a[j2,i]*(1-fx)+a[j2,i2]*fx)*fy
def vn(x,y,sd=0):
    def h(a,b): v=np.sin(a*127.1+b*311.7+sd*17.3)*43758.5453; return v-np.floor(v)
    i=np.floor(x);j=np.floor(y);u=x-i;v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v); return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v
nx,nz=1150,1500; X=np.linspace(-8.7,8.7,nx); Z=22.6-54*(np.linspace(0,1,nz)**2.6); X,Z=np.meshgrid(X,Z)
def gy(x,z): return -.05*np.exp(-(((x+1.1)/.28)**2))-.05*np.exp(-(((x-.9)/.28)**2))+np.sin(x*2.1+z*.7)*.012+np.sin(x*5.3-z*3.1)*.008+.05*np.maximum(0,abs(x)-3.4)
wob=.5*vn(Z*.13,Z*0,3)+.18*vn(Z*.6,Z*0,4); G=gy(X,Z)*.4+(smp('tx/dirt_floor_disp.jpg',X*.42,-Z*.42)-.5)*.034+(smp('tx/brown_mud_dry_disp.jpg',X*.23+.3,-Z*.23)-.5)*.045+(vn(X*1.3,Z*1.3)-.5)*.05+(vn(X*4.3,Z*4.3,2)-.5)*.022
for c,w,dp in((-1.35,.07,.05),(-.95,.06,.04),(-1.1,.05,.03),(.75,.07,.03),(1.15,.06,.035),(-1.7,.05,.025)): q=X-c-wob*(1 if c<0 else -.6)+.12*vn(Z*2.2,Z*0,c); e=np.exp(-(q/w)**2); G-=dp*e*(.4+.9*vn(X*2,Z*.8,c+5)); G+=dp*.45*np.exp(-((abs(q)-w*1.9)/(w*.7))**2)*vn(X*5,Z*5,c)
fr=rg.random((700,4)); 
for a,b,c,e in fr:   # footprints
    x0=(a-.5)*6; z0=22-b*13; r=(abs(X[0]-x0)<.2); k=np.where(abs(Z[:,0]-z0)<.2)[0]; ix=np.where(r)[0]
    if len(k)==0: continue
    sl=np.ix_(k,ix); an=(c-.5)*.8; dx=X[sl]-x0; dz=Z[sl]-z0; u=dx*np.cos(an)+dz*np.sin(an); v=-dx*np.sin(an)+dz*np.cos(an); G[sl]-=.013*np.exp(-((u/.045)**4+(v/.12)**4))
P=np.stack([X,G-.01,Z],-1).reshape(-1,3); idx=np.arange(nx*nz).reshape(nz,nx); a,b,c,e=idx[:-1,:-1].ravel(),idx[:-1,1:].ravel(),idx[1:,1:].ravel(),idx[1:,:-1].ravel(); I=np.concatenate([np.c_[a,b,c],np.c_[a,c,e]]); uv=P[:,[0,2]]*[1,-1]*.42
g=N('ground'); pos=g.n('NewGeometry').outputs['Position']; u=g.n('UVMap',uv_map='box').outputs[0]; A=g.tex('tx/dirt_floor_diff.jpg',u).outputs[0]; B=g.tex('tx/brown_mud_dry_diff.jpg',u).outputs[0]; big=g.noise(.9,7,pos,.65); f=g.ramp(big,.38,.62); cA=g.mix(1.,A,1/meanlin('tx/dirt_floor_diff.jpg')**.8,'MULTIPLY'); cB=g.mix(1.,B,1/meanlin('tx/brown_mud_dry_diff.jpg')**.8,'MULTIPLY'); cc=g.mix(1.,g.mix(f,cA,cB),(.40,.25,.145),'MULTIPLY'); cc=g.mix(g.ramp(g.noise(3.2,8,pos,.7),.5,.75,0,.55),cc,g.mix(1.,cc,(.52,.46,.42),'MULTIPLY')); nm=g.n('NormalMap',uv_map='box',i_Strength=1.3,i_Color=g.mix(f,g.tex('tx/dirt_floor_nor_gl.jpg',u,True).outputs[0],g.tex('tx/brown_mud_dry_nor_gl.jpg',u,True).outputs[0])).outputs[0]; bp=g.n('Bump',i_Height=g.noise(70,8,pos,.8),i_Strength=.35,i_Distance=.01,i_Normal=nm).outputs[0]; g.pbr(cc,.95,bp)
mesh('ground',Y(P),I,[g.m],uvs={'box':uv[I]})
# --- pebbles, straw, goods
def H_(x,z): return float(G[np.abs(Z[:,0]-z).argmin(),np.abs(X[0]-x).argmin()])
st=model('namaqualand_stones_01'); 
for i in range(1500): sd=rg.random()<.62; x=(rg.choice([-1,1])*(3.2+rg.random()*1.4)) if sd else (rg.random()-.5)*7; z=22-rg.random()**1.6*26; put(st[i%len(st)],x,H_(x,z)-.004,z,rg.uniform(.015,.05)*(1.5 if sd else .45),rg.random()*6)
bar,buc,bas,cra,pot,vas=[model(k) for k in('wooden_barrels_01','wooden_bucket_01','wicker_basket_02','wooden_crate_01','planter_pot_clay','antique_ceramic_vase_01')]
def dims(ms):
    lo=np.min([np.min([v.co[:] for v in m.vertices],0) for m in ms],0); hi=np.max([np.max([v.co[:] for v in m.vertices],0) for m in ms],0); return lo,hi
for k in('wooden_barrels_01','wooden_bucket_01','wicker_basket_02','wooden_crate_01','planter_pot_clay','antique_ceramic_vase_01','namaqualand_stones_01','tree_small_02','island_tree_01','shrub_02'): print(k,len(model(k)),[np.round(q,2).tolist() for q in dims(model(k)[:3])])
print('in',round(time.time()-t0,1),flush=True)
def hills():
    g=N('hill'); po=g.n('NewGeometry').outputs['Position']; c=g.mix(g.ramp(g.noise(.6,8,po,.75),.35,.65),(.018,.035,.012),(.05,.08,.025)); g.pbr(c,1.,g.n('Bump',i_Height=g.noise(.8,8,po,.8),i_Strength=1.,i_Distance=2.).outputs[0]); tr=model('tree_small_02')+model('island_tree_01')
    for z0,hh,sd,n in((-62,7,1,120),(-110,20,2,260),(-190,44,3,0)):
        x=np.linspace(-170,170,260); t=np.linspace(0,1,40); X1,T1=np.meshgrid(x,t); ht=hh*(.55+.5*vn(X1*.02,X1*0,sd)+.22*vn(X1*.07,X1*0,sd+3)); Zz=z0-T1*hh*2.4; Hh=ht*np.sin(T1*1.57)+vn(X1*.3,Zz*.3,sd)*1.2; P=np.stack([X1,Hh,Zz],-1).reshape(-1,3); ix=np.arange(P.shape[0]).reshape(40,260); a,b,c_,e=ix[:-1,:-1].ravel(),ix[:-1,1:].ravel(),ix[1:,1:].ravel(),ix[1:,:-1].ravel(); mesh('hill',Y(P),np.concatenate([np.c_[a,b,c_],np.c_[a,c_,e]]),[g.m])
        for i in range(n): j=rg.integers(len(P)); 
        for j in rg.integers(0,len(P),n):
            if abs(P[j,0])<60: put(tr[j%len(tr)],P[j,0],P[j,1]-.3,P[j,2],rg.uniform(.9,1.6)*(1.2 if z0<-100 else 1),rg.random()*6)
hills()
def haze(z,a,col=(.40,.62,.85)):
    g=N('haze'); e=g.n('Emission'); e.inputs[0].default_value=(*col,1); tr=g.n('BsdfTransparent'); mx=g.n('MixShader'); y=g.n('SeparateXYZ',i_Vector=g.n('NewGeometry').outputs['Position']).outputs[2]; lp=g.n('LightPath').outputs[0]; g.set(mx,'0',g.math('MULTIPLY',g.ramp(y,0,70,a,0),lp)); g.t.links.new(tr.outputs[0],mx.inputs[1]); g.t.links.new(e.outputs[0],mx.inputs[2]); g.t.links.new(mx.outputs[0],g.out.inputs[0]); P=np.array([[-300,-5,z],[300,-5,z],[300,120,z],[-300,120,z]],float); mesh('hz',Y(P),np.array([[0,1,2],[0,2,3]]),[g.m])
haze(-58,.06); haze(-105,.12); haze(-185,.22)
for me in bar: print('b',[round(q,2) for q in me['dim']],end=' ')
big_=[m for m in bar if .5<m['dim'][2]<1.3 and max(m['dim'][:2])<1.1]; print(len(big_))
def pile(x,z,n,sd):
    x+=np.sign(x)*1.1
    q=np.random.default_rng(sd)
    for i in range(n): m=big_[int(q.integers(len(big_)))]; put(m,x+q.uniform(-.25,.25),H_(x,z),z-i*.72,.82,q.random()*6)
if big_: pile(-3.95,12.4,3,1); pile(-3.75,8.7,3,2); pile(4.0,11.5,2,3); pile(-3.8,3,3,4); pile(3.8,1,3,5)
for x,z,k in((-4.6,15.7,2.2),(-3.4,11.6,2.4),(-3.2,7.6,2.3),(3.5,6.4,2.2)): put(bas[0],x,H_(x,z),z,k,x); put(cra[0],x-.75*np.sign(-x)*-1,H_(x,z),z+.1,.8,.3)
for x,z,k in((-5,16.2,2.6),(-4.9,10.7,2.6),(5,9.6,2.6)): put(pot[0],x,H_(x,z),z,k,1)
lm=D.materials.get('L_plaster')
for n_ in lm.node_tree.nodes:
    if n_.type=='BSDF_PRINCIPLED':
        l_=n_.inputs[0].links[0]; so=l_.from_socket; mx_=lm.node_tree.nodes.new('ShaderNodeMix'); mx_.data_type='RGBA'; mx_.blend_type='MULTIPLY'; mx_.inputs[0].default_value=1; mx_.inputs[7].default_value=(2.1,2.15,2.2,1); lm.node_tree.links.new(so,mx_.inputs[6]); lm.node_tree.links.new(mx_.outputs[2],n_.inputs[0])
camera(d.h['cam'],int(1091*Q),int(536*Q)); t,b,e,o=world('hdr/kloofendal_48d_partly_cloudy_puresky_c.hdr',.5,2.6)
# what the camera sees of the sky is a deeper cyan than what it lights with
lp=t.nodes.new('ShaderNodeLightPath'); b2=t.nodes.new('ShaderNodeBackground'); mx=t.nodes.new('ShaderNodeMixShader'); mu=t.nodes.new('ShaderNodeMix'); mu.data_type='RGBA'; mu.blend_type='MULTIPLY'; mu.inputs[0].default_value=1; mu.inputs[7].default_value=(.16,1.0,1.5,1); t.links.new(e.outputs[0],mu.inputs[6]); t.links.new(mu.outputs[2],b2.inputs[0]); b2.inputs[1].default_value=1.5; t.links.new(lp.outputs[0],mx.inputs[0]); t.links.new(b.outputs[0],mx.inputs[1]); t.links.new(b2.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0])
sun([13,20,7],10,(1,.93,.82)); shoot(OUT,SM,exp=.6); print('all',round(time.time()-t0,1))
