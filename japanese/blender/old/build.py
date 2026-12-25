import sys; sys.path.insert(0,'.')
from mh import *
import bpy,struct,os
from PIL import Image
S=.107
parts={}   # name -> dict(p,n,uv,i,c)
def deci(name,P,UV,faces,target,smooth=True,keepuv=True):
    """P verts, faces: list of [(vi,uvi)...], UV array -> decimated indexed arrays"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m=bpy.data.meshes.new('m'); used=sorted({v for f in faces for v,_ in f}); mp={v:i for i,v in enumerate(used)}
    m.from_pydata([tuple(P[v]) for v in used],[],[[mp[v] for v,_ in f] for f in faces])
    if UV is not None:
        l=m.uv_layers.new(name='uv'); k=0
        for f in faces:
            for _,t in f: l.data[k].uv=UV[t]; k+=1
    m.validate(); o=bpy.data.objects.new('o',m); bpy.context.scene.collection.objects.link(o); return fin(name,o,target)
def fin(name,o,target,cell=None):
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    t=o.modifiers.new('t','TRIANGULATE'); dg=bpy.context.evaluated_depsgraph_get(); n=len(o.evaluated_get(dg).data.polygons)
    if n>target: d=o.modifiers.new('d','DECIMATE'); d.ratio=target/n; d.use_symmetry=False; o.modifiers.new('t2','TRIANGULATE')
    dg=bpy.context.evaluated_depsgraph_get(); m=o.evaluated_get(dg).to_mesh(); m.calc_loop_triangles()
    uv=m.uv_layers.active.data if m.uv_layers.active else None; vn=m.vertex_normals; key={};P=[];N=[];U=[];I=[]
    for t in m.loop_triangles:
        for li,vi in zip(t.loops,t.vertices):
            u=tuple(round(x,4) for x in uv[li].uv) if uv else (0,0); k=(vi,u)
            if k not in key: key[k]=len(P); P.append(tuple(m.vertices[vi].co)); N.append(tuple(vn[vi].vector)); U.append(u)
            I.append(key[k])
    parts[name]=dict(p=np.array(P),n=np.array(N),uv=np.array(U),i=np.array(I)); print(name,n,'->',len(I)//3,'tris',len(P),'verts'); return parts[name]
def cat(name,L):
    p,n,u,i,c=[],[],[],[],[];o=0
    for d in L: p.append(d['p']);n.append(d['n']);u.append(d['uv']);i.append(d['i']+o);o+=len(d['p'])
    parts[name]=dict(p=np.concatenate(p),n=np.concatenate(n),uv=np.concatenate(u),i=np.concatenate(i))
if __name__=='__main__':
    body=[f for g,f in F if g=='body']
    HEADS={'am':('asian','male','young','average','average',(),'young_asian_male'),'am2':('asian','male','young','average','max',(),'middleage_asian_male'),'am3':('asian','male','old','average','average',(),'old_asian_male'),'af':('asian','female','young','average','average',(),'young_asian_female'),'af2':('asian','female','old','average','average',(),'middleage_asian_female'),
     'cm':('caucasian','male','young','max','average',(),'young_caucasian_male'),'cm2':('caucasian','male','young','average','average',(),'middleage_caucasian_male'),'bm':('african','male','young','max','average',(),'young_african_male'),'bm2':('african','male','old','average','average',(),'middleage_african_male')}
    CW,CH=340,640; U0,U1,V0,V1=.632,.985,.148,.835; atl=Image.new('RGB',(CW*5,CH*2),(120,90,70))
    HAIR=['ponytail01','short04','short02','bob01']; HA=512
    hat=np.zeros((1024+128,1024,4),np.uint8)
    def norm(im,g=.62):
        a=np.asarray(im.convert('RGBA')).astype(float); A=a[...,3:]/255; L=a[...,:3].mean(-1,keepdims=True); m=(L*A).sum()/A.sum(); s=np.sqrt((((L-m)**2)*A).sum()/A.sum()); L=np.clip((L-m)/s*34+150,20,255)*1.0
        L=np.where(A>.02,L,150); return np.dstack([L[...,0]]*3+[a[...,3]]).astype(np.uint8)
    for k,h in enumerate(HAIR): hat[(k//2)*512:(k//2)*512+512,(k%2)*512:(k%2)*512+512]=norm(Image.open(f'x_HumanGenWeb/data/proxies/hair/{h}.webp').resize((512,512),Image.LANCZOS))
    BR=['eyebrow001','eyebrow006']
    for k,h in enumerate(BR): hat[1024:1152,k*256:k*256+256]=norm(Image.open(f'x_HumanGenWeb/data/proxies/eyebrows/{h}.webp').resize((256,128),Image.LANCZOS))
    Image.fromarray(hat).save('out/hair.webp',quality=82,alpha_quality=90)
    from functools import reduce
    for k,(name,(ra,se,ag,mu,we,ex,sk)) in enumerate(HEADS.items()):
        v=person(ra,se,ag,mu,we,ex); o=joint(v,'head'); P=(v-o)*S; ny=joint(v,'neck')[1]
        im=Image.open(f'x_HumanGenWeb/data/skins/{sk}.jpg'); w,h=im.size; atl.paste(im.crop((int(U0*w),int((1-V1)*h),int(U1*w),int((1-V0)*h))).resize((CW,CH),Image.LANCZOS),(k%5*CW,k//5*CH))
        hf=[f for f in body if all(U0<VT[t][0]<U1 and V0<VT[t][1]<V1 for _,t in f) and min(v[i][1] for i,_ in f)>ny-.9 and max(abs(v[i][0]) for i,_ in f)<1.6]
        uv=VT.copy(); uv[:,0]=(k%5+(VT[:,0]-U0)/(U1-U0))/5; uv[:,1]=1-(k//5+1-(VT[:,1]-V0)/(V1-V0))/2
        deci('head_'+name,P,uv,hf,2300)
        e=joint(v,'l-eye'); hv=v[list(GV['helper-l-eye'])]; r=(hv.max(0)-hv.min(0))[1]/2; c=(hv.max(0)+hv.min(0))/2; parts['head_'+name]['meta']={'eye':[round(float(x),4) for x in (c-o)*S],'r':round(float(r*S),4),'top':round(float(P[[i for f in hf for i,_ in f]][:,1].max()),3),'chin':round(float((joint(v,'jaw')-o)[1]*S),3)}
        def prox(kind,n,cell,ch,cw,targ,pn):
            q,u,quad=fit(kind+'/'+n,v); q=(q-o)*S; u=u.copy(); u[:,0]=(cell[0]+u[:,0]*cw)/1024; u[:,1]=1-(cell[1]+(1-u[:,1])*ch)/1152
            deci(pn,q,u,[[(i,i) for i in f] for f in quad.tolist()],targ)
        prox('eyebrows',BR[0 if se=='male' else 1],((0 if se=='male' else 256),1024),128,256,120,'brow_'+name)
        W={'am':(0,1),'am2':(1,),'am3':(0,1),'af':(0,3),'af2':(0,),'cm':(2,),'cm2':(2,1),'bm':(),'bm2':()}[name]
        for q in W: prox('hair',HAIR[q],(q%2*512,q//2*512),512,512,1500,f'hair_{name}_{HAIR[q][:4]}')
    atl.save('out/skin.webp',quality=84)
    # hands and the seated statue, posed with the MakeHuman weights
    wj=json.load(open(B+'rigs/default_weights.mhw'))['weights']; sk=json.load(open(B+'rigs/default.mhskel')); bones=sk['bones']; J=sk['joints']
    def pose(v,rot):
        hd={b:v[J[bones[b]['head']]].mean(0) for b in bones}; G={}
        def g(b):
            if b in G: return G[b]
            p=bones[b]['parent']; R=rot.get(b,np.eye(3)) 
            if p: Rp,tp=g(p); G[b]=(Rp@R, Rp@(hd[b]-hd[p])+tp)
            else: G[b]=(R,hd[b])
            return G[b]
        out=np.zeros_like(v); tot=np.zeros(len(v))
        for b,l in wj.items():
            if b not in bones: continue
            a=np.array(l); i=a[:,0].astype(int); w=a[:,1]; R,t=g(b); out[i]+=w[:,None]*((v[i]-hd[b])@R.T+t); tot[i]+=w
        ok=tot>0; out[ok]/=tot[ok][:,None]; out[~ok]=v[~ok]; return out
    def rx(a,d):
        a=np.asarray(a,float)/np.linalg.norm(a); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(d)*K+(1-np.cos(d))*K@K
    v=person('asian','male','young'); w=joint(v,'l-hand'); el=joint(v,'l-elbow'); ax=(w-el)/np.linalg.norm(w-el)
    kn=joint(v,'l-finger-5-1')-joint(v,'l-finger-2-1')   # across the knuckles
    curl={f'finger{i}-{j}.L':rx(kn,s) for i in range(2,6) for j,s in ((1,.75),(2,1.0),(3,.7))}
    for sgn in (1,-1):
        c={b:(R if sgn>0 else R.T) for b,R in curl.items()}; pv=pose(v,c); d=np.linalg.norm(pv[J[bones['finger3-3.L']['tail']]].mean(0)-w); print('curl',sgn,d)
        if sgn>0: best=(d,pv)
        elif d<best[0]: best=(d,pv)
    pv=best[1]; Y=-ax; X=kn-(kn@Y)*Y; X/=np.linalg.norm(X); Z=np.cross(X,Y); M=np.stack([X,Y,Z])
    hw={i for b,l in wj.items() if b.startswith(('finger','wrist','metacarpal')) and b.endswith('.L') for i,q in l if q>.35}
    hf=[f for f in body if all(i in hw for i,_ in f)]; deci('hand',((pv-w)@M.T)*S,None,hf,520)
    open('hf.txt','w').write(str(len(hf)))
    # statue
    txt=os.popen('git -C x_HumanGenWeb show HEAD:data/poses/callharvey3d_lotus.bvh').read().split('\n'); names=[l.split()[1] for l in txt if l.strip().startswith(('ROOT','JOINT'))]; fr=[float(x) for x in txt[[i for i,l in enumerate(txt) if l.startswith('Frame Time')][0]+1].split()]
    rot={n:rx([1,0,0],np.radians(fr[k*6+3]))@rx([0,1,0],np.radians(fr[k*6+4]))@rx([0,0,1],np.radians(fr[k*6+5])) for k,n in enumerate(names)}
    v=person('asian','male','young','average','max'); sv=pose(v,rot)*S; keep=[f for f in body]
    bpy.ops.wm.read_factory_settings(use_empty=True); m=bpy.data.meshes.new('s'); m.from_pydata([tuple(x) for x in sv],[],[[i for i,_ in f] for f in keep]); o=bpy.data.objects.new('s',m); bpy.context.scene.collection.objects.link(o)
    hc=sv[J[bones['head']['head']]].mean(0); top=sv[[i for f in keep for i,_ in f]][:,1].max(); low=sv[[i for f in keep for i,_ in f]][:,1].min(); print('statue',hc,top,low)
    def blob(c,r,s=(1,1,1)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,radius=r,location=c); b=bpy.context.object; b.scale=s; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return b
    B2=[blob((0,top+.0,hc[2]+.02),.075),blob((0,hc[1]+.11,hc[2]-.015),.108,(1,.95,1.08))]
    pel=sv[J[bones['spine05']['head']]].mean(0) if 'spine05' in bones else hc-np.array([0,.6,0]); B2+=[blob((0,(pel[1]+hc[1])/2-.02,hc[2]-.05),.2,(1.15,1.45,.72)),blob((0,low+.12,pel[2]+.16),.3,(1.45,.42,1.02)),blob((0,low+.2,pel[2]+.2),.36,(1.5,.62,1.0)),blob((0,low+.36,pel[2]+.1),.3,(1.25,.8,.95)),blob((0,low+.5,pel[2]+.04),.24,(1.1,1.0,.9)),blob((.26,low+.42,pel[2]+.16),.13,(.9,1.3,1)),blob((-.26,low+.42,pel[2]+.16),.13,(.9,1.3,1))]
    for ob in bpy.context.scene.collection.objects: ob.select_set(True)
    bpy.context.view_layer.objects.active=o; bpy.ops.object.join(); r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.018; s=o.modifiers.new('s','SMOOTH'); s.iterations=3; s.factor=.5
    o=bpy.context.object; fin('statue',o,6500); q=parts['statue']; q['p'][:,1]-=q['p'][:,1].min()
    # scanned props
    PR={'boulder':('namaqualand_boulder_05',900),'barrel':('wine_barrel_01',900),'bucket':('wooden_bucket_02',800),'katana':('antique_katana_01',900),'basket':('wicker_basket_01',900),'aircon':('exterior_aircon_unit',500),'crate':('plastic_crate_02',900),'bin':('metal_trash_can',900)}
    pa=Image.new('RGB',(1536,1536))
    for k,(n,(a,t)) in enumerate(PR.items()):
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'props/{a}/{a}.gltf')); obs=[o for o in bpy.context.scene.objects if o.type=='MESH']; print(n,[o.name for o in obs])
        if n=='aircon': obs=obs[:1]
        if n=='bin': obs=[o for o in obs if 'rust' not in o.name][:4]
        for o in bpy.context.scene.objects: o.select_set(o in obs)
        bpy.context.view_layer.objects.active=obs[0]
        if len(obs)>1: bpy.ops.object.join()
        o=bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        d=fin(n,o,t); p=d['p']; d['p']=np.stack([p[:,0],p[:,2],-p[:,1]],1); q=d['n']; d['n']=np.stack([q[:,0],q[:,2],-q[:,1]],1)
        c=(d['p'].min(0)+d['p'].max(0))/2; c[1]=d['p'][:,1].min(); d['p']-=c; print('   size',(d['p'].max(0)-d['p'].min(0)).round(2))
        u=d['uv']%1.0; x,y=k%3,k//3; d['uv']=np.stack([(x+.004+u[:,0]*.992)/3,1-(y+1-(.004+u[:,1]*.992))/3],1)
        ims=[f for f in os.listdir(f'props/{a}/textures') if '_diff_' in f and 'glass' not in f and 'rust' not in f]; ims.sort(); pa.paste(Image.open(f'props/{a}/textures/{ims[0]}').convert('RGB').resize((512,512),Image.LANCZOS),(x*512,y*512))
    pa.save('out/props.webp',quality=80)
    import pickle; pickle.dump(parts,open('parts.pkl','wb'))
    # one binary: JSON head, then per part positions (int16), normals (int8 x4), uv (uint16), index (uint16)
    head={};blob=b''
    for n,d in parts.items():
        s=float(np.abs(d['p']).max()); off=len(blob); nv=len(d['p'])
        a=(d['p']/s*32767).round().astype('<i2'); a=np.c_[a,np.zeros(nv,'<i2')]; b=np.c_[(d['n']*127).round().astype('i1'),np.zeros(nv,'i1')]; u=(np.clip(d['uv'],0,1)*65535).round().astype('<u2'); i=d['i'].astype('<u2'); i=np.r_[i,np.zeros(len(i)%2,'<u2')]
        blob+=a.tobytes()+b.tobytes()+u.tobytes()+i.tobytes(); head[n]={'o':off,'n':nv,'i':len(d['i']),'s':round(s,5),**d.get('meta',{})}
    h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4); open('out/people.bin','wb').write(struct.pack('<I',len(h))+h+blob); print(len(parts),'parts',sum(len(d['i'])//3 for d in parts.values()),'tris'); os.system('ls -la out')
