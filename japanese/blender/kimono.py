from char import *
import time,pickle
T0=time.time()
def base(race='asian',sex='male',age='young',mu='average',we='average',extra=()):
    v=rest(person(race,sex,age,mu,we,extra)); v=v*S; low=v[list(GV['body'])][:,1].min(); v[:,1]-=low; return v
def tube(rows,seg,closed=True):
    n=len(rows); F_=[]
    for j in range(n-1):
        for i in range(seg if closed else seg-1): a=j*seg+i;b=j*seg+(i+1)%seg; F_.append((a,b,b+seg,a+seg))
    return F_
def sim(o,pin,frames=45,mass=.25,bend=.6,stiff=18,shrink=0,quality=7,selfc=True):
    g=o.vertex_groups.new(name='pin')
    for i,w in enumerate(pin):
        if w>0: g.add([i],float(w),'REPLACE')
    c=o.modifiers.new('cloth','CLOTH'); s=c.settings; s.quality=quality; s.mass=mass; s.vertex_group_mass='pin'; s.tension_stiffness=s.compression_stiffness=stiff; s.shear_stiffness=stiff*.4; s.bending_stiffness=bend; s.air_damping=2; s.shrink_min=shrink; c.collision_settings.distance_min=.006; c.collision_settings.use_self_collision=selfc; c.collision_settings.self_distance_min=.004; c.point_cache.frame_end=frames
def run(frames):
    sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=frames
    for f in range(1,frames+1): sc.frame_set(f)
def result(o):
    dg=bpy.context.evaluated_depsgraph_get(); m=o.evaluated_get(dg).to_mesh(); return np.array([v.co[:] for v in m.vertices])
SLV=1;WS=1;FLARE=.55;PLEAT=.055;LEN=.075
def build(who=('asian','male','young','average','average')):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    v=base(*who); P=bl(v); bodyF=[[i for i,_ in f] for g,f in F if g=='body']; body=mesh('body',P[:max(max(f) for f in bodyF)+1],bodyF); body.modifiers.new('col','COLLISION'); body.collision.thickness_outer=.008; body.collision.cloth_friction=12
    tw=W16[:,[0,1,2,3]].sum(1)+W16[:,[4,7]].sum(1)*.0
    shj=bl(joint(v,'l-shoulder')); near=lambda i:abs(P[i][0])<shj[0]+.05
    aw=W16[:,[4,7]].sum(1); tf=[f for f in bodyF if np.mean([tw[i]+aw[i] for i in f])>.45 and all(near(i) for i in f)]; tree=BVHTree.FromPolygons([tuple(x) for x in P],tf)
    lf=[f for f in bodyF if np.mean([W16[i,[0,1,10,11,12,13,14,15]].sum() for i in f])>.5]; ltree=BVHTree.FromPolygons([tuple(x) for x in P],lf)
    jn=lambda n:bl(joint(v,n)); neck=jn('neck'); sh=jn('l-shoulder'); el=jn('l-elbow'); ha=jn('l-hand'); pel=jn('pelvis'); kn=jn('l-knee'); an=jn('l-ankle'); print('joints z',neck[2],sh,el,ha,pel[2],kn[2],an[2])
    cen=lambda z:np.array([0,pel[1]+(neck[1]-pel[1])*np.clip((z-pel[2])/(neck[2]-pel[2]),0,1)+.0,z])
    def section(tr,z,off,seg,minr=(.05,.05)):
        c=cen(z); out=[]
        for i in range(seg):
            t=i/seg*2*np.pi; d=Vector((np.sin(t),-np.cos(t),0)); o=Vector(c)+d*1.0; h=tr.ray_cast(o,-d,1.0); r=(1-h[3]) if h[0] else 0; out.append(max(r,minr[0]))
        r=np.array(out); 
        # convex-ish and smooth: cloth bridges hollows
        for _ in range(3): r=np.maximum(r,(np.roll(r,1)+np.roll(r,-1))/2)
        r+=off; t=np.arange(seg)/seg*2*np.pi; return np.stack([c[0]+np.sin(t)*r,c[1]-np.cos(t)*r,np.full(seg,z)],1)
    seg=96; waist=pel[2]+.10
    ob={}
    # kimono body: neck -> hips
    zs=np.r_[np.linspace(neck[2]+.015,sh[2]+.03,7),np.linspace(sh[2]+.0,waist-.03,30)]; R=[section(tree,z,.007,seg) for z in zs]
    top=np.concatenate(R); pin=np.zeros(len(top)); pin[:seg*8]=np.linspace(1,.5,seg*8); pin[-seg*3:]=1
    # a little extra cloth above the belt so it bags over it
    uv=np.array([[i/seg*1.0,z] for z in zs for i in range(seg)]); ob['top']=mesh('top',top,tube(R,seg),uv); sim(ob['top'],pin,bend=.35,stiff=9,shrink=-.03,selfc=False)
    # sleeves: wide, hanging bag
    for s in(1,-1):
        rows=[];sg=44;n=34; A0=sh*[s,1,1]; A=A0+(el*[s,1,1]-A0)*.16+np.array([0,0,.004]); E_=el*[s,1,1]; H=ha*[s,1,1]; L1=np.linalg.norm(E_-A);L2=np.linalg.norm(H-E_); tot=L1+L2*.86
        for k in range(n):
            q=k/(n-1)*tot; B_=lambda t:(1-t)**2*A+2*t*(1-t)*(E_*1.0+(E_-(A+H)/2)*.35)+t*t*H; tt=q/(L1+L2); c=B_(tt); ax=B_(tt+.01)-B_(tt-.01); ax/=np.linalg.norm(ax); bk=np.array([0,1.0,0]); bk-=ax*(bk@ax); bk/=np.linalg.norm(bk); sd=np.cross(ax,bk)
            u_=min(1,q/.13); w=(.064+.022*u_)*WS; drop=.068+.024*u_+(.05*u_+.14*np.clip(q/tot,0,1)**1.2)*SLV
            for i in range(sg):
                t=i/sg*2*np.pi; ct,st=np.cos(t),np.sin(t); b=(ct*w if ct<0 else ct*drop)   # cloth hangs behind the arm
                rows.append(c+bk*b+sd*st*w)
        pin=np.zeros(len(rows)); pin[:sg*3]=np.linspace(1,.6,sg*3); uv=np.array([[i/sg*.62,k/n*.7] for k in range(n) for i in range(sg)]); o=mesh('slv%d'%s,np.array(rows),tube(range(n),sg),uv); sim(o,pin,bend=.3,stiff=10,mass=.3,selfc=False); ob['slv%d'%s]=o
    # hakama: pleated skirt from the waist
    sg=192; n=46; z0=waist+.045; z1=LEN; r0=section(ltree,z0,.016,sg); rows=[]
    c0=cen(z0); pl=np.arange(sg)/sg*2*np.pi
    for k in range(n):
        q=k/(n-1); z=z0+(z1-z0)*q; d=r0-c0; d[:,2]=0; hip=section(ltree,max(z,pel[2]-.12),.02,sg)-cen(max(z,pel[2]-.12)); hip[:,2]=0; g=1+FLARE*q; rr=np.maximum(np.linalg.norm(d,axis=1),np.linalg.norm(hip,axis=1)*min(1,q*6)+np.linalg.norm(d,axis=1)*(1-min(1,q*6)))*g; pleat=1+PLEAT*np.minimum(1,q*3)*np.sign(np.cos(pl*14))*np.abs(np.cos(pl*14))**.4
        t=np.arctan2(d[:,0],-d[:,1]); rows+=list(np.stack([np.sin(t)*rr*pleat,c0[1]-np.cos(t)*rr*pleat*1.05,np.full(sg,z)],1))
    pin=np.zeros(len(rows)); pin[:sg*2]=1; uv=np.array([[i/sg*2.6,k/n*.95] for k in range(n) for i in range(sg)]); ob['hak']=mesh('hak',np.array(rows),tube(range(n),sg),uv); sim(ob['hak'],pin,bend=1.2,stiff=14,mass=.35,selfc=False)
    run(45); print('sim',round(time.time()-T0,1)); out={k:(result(o),[list(p.vertices) for p in o.data.polygons],np.array([d.uv[:] for d in o.data.uv_layers[0].data])) for k,o in ob.items()}
    for o in ob.values(): o.modifiers.clear()
    for k,o in ob.items(): o.data.vertices.foreach_set('co',out[k][0].ravel()); o.data.update()
    return v,P,body,ob,out,dict(neck=neck,sh=sh,el=el,ha=ha,pel=pel,kn=kn,an=an,waist=waist)
def shoot(path,cams,res=(420,720),samples=20):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=False; sc.render.resolution_x,sc.render.resolution_y=res; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.45,.55,.7,1); w.node_tree.nodes['Background'].inputs[1].default_value=.6
    l=bpy.data.lights.new('s','SUN'); l.energy=4; l.angle=.02; l.color=(1,.88,.7); lo=bpy.data.objects.new('s',l); lo.rotation_euler=(.85,.25,.5); sc.collection.objects.link(lo); c=bpy.data.cameras.new('c'); c.lens=70; co=bpy.data.objects.new('c',c); sc.collection.objects.link(co); sc.camera=co
    gp=mesh('gr',np.array([[-5,-5,0],[5,-5,0],[5,5,0],[-5,5,0]]),[(0,1,2,3)])
    for n,(p,t) in cams.items():
        co.location=p; co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=path+n+'.png'; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    v,P,body,ob,out,j=build(); pickle.dump((v,out,j),open('kim.pkl','wb'))
    def mat(o,c,r=.85):
        m=bpy.data.materials.new('m'); m.use_nodes=True; b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; o.data.materials.append(m)
    mat(body,(.55,.33,.22),.5)
    for k,o in ob.items(): mat(o,(.02,.02,.024) if k=='hak' else (.5,.5,.52))
    shoot(os.path.abspath('pv/k_'),{'back':((1.2,4.2,1.7),(0,0,.88)),'front':((-1.2,-4.2,1.5),(0,0,.88))}); print('all',round(time.time()-T0,1))
