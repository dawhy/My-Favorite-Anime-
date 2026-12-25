import bpy,numpy as np,json,os,time,math
from mathutils import Vector
LN='plain plaster red planks wood tiles dirt slab wall rock grass leaves asphalt bark cloth leather wave check stripe scale'.split()
SC=[1,.35,.3,.55,.8,.5,.3,.42,.5,.28,.4,.5,.35,.8,2.2,1.6,2.4,3,3.2,3.4]
TX=dict(plaster='white_plaster_rough_01',red='red_plaster_weathered',planks='wood_planks_grey',wood='rough_wood',tiles='grey_roof_tiles',dirt='dirt_floor',slab='concrete_pavement',wall='japanese_stone_wall',rock='rock_face_03',grass='withered_grass',leaves='leaves_forest_ground',asphalt='asphalt_02',bark='sakura_bark',cloth='rough_linen',leather='fabric_leather_01',wave='rough_linen',check='rough_linen',stripe='rough_linen',scale='rough_linen')
Y=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)
D=bpy.data
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.max_bounces=7; c.diffuse_bounces=4; c.glossy_bounces=3; c.transparent_max_bounces=24; c.caustics_reflective=c.caustics_refractive=False; s.render.use_persistent_data=False; return s
def img(f,data=False):
    f=os.path.abspath(f); i=D.images.load(f,check_existing=True)
    if data: i.colorspace_settings.name='Non-Color'
    return i
_m={}
def meanlin(f):
    k=('mean',f)
    if k not in _m:
        from PIL import Image
        a=np.asarray(Image.open(f).convert('RGB').resize((64,64))).astype(float)/255; a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); _m[k]=a.mean((0,1))
    return _m[k]
class N:   # tiny helper for node trees
    def __init__(s,name,mat=None):
        s.m=mat or D.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.t.nodes.new('ShaderNodeOutputMaterial')
    def n(s,k,**kw):
        q=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items():
            if a.startswith('i_'):
                s.set(q,a[2:].replace('_',' '),v)
            else: setattr(q,a,v)
        return q
    def set(s,q,k,v):
        i=q.inputs[int(k)] if k.isdigit() else q.inputs[k]
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,i)
        else: i.default_value=v
    def math(s,op,a,b=0.,c=None,clamp=False):
        q=s.n('Math',operation=op,use_clamp=clamp); s.set(q,'0',a); s.set(q,'1',b)
        if c is not None: s.set(q,'2',c)
        return q.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        q=s.n('Mix',data_type='RGBA',blend_type=mode,clamp_factor=True); s.set(q,'0',f); s.set(q,'6',a if isinstance(a,bpy.types.NodeSocket) else (*a,1)); s.set(q,'7',b if isinstance(b,bpy.types.NodeSocket) else (*b,1)); return q.outputs[2]
    def ramp(s,v,a,b,x=0.,y=1.):
        q=s.n('MapRange',i_Value=v); 
        for k,z in (('From Min',a),('From Max',b),('To Min',x),('To Max',y)): q.inputs[k].default_value=z
        return q.outputs[0]
    def noise(s,scale,detail=5,vec=None,rough=.6,dist=0.):
        q=s.n('TexNoise',i_Scale=scale,i_Detail=detail,i_Roughness=rough,i_Distortion=dist); 
        if vec: s.set(q,'Vector',vec)
        return q.outputs[0]
    def tex(s,f,vec=None,data=False,box=0,scale=None):
        q=s.n('TexImage'); q.image=img(f,data); 
        if box: q.projection='BOX'; q.projection_blend=box
        if vec is not None:
            if scale: v=s.n('VectorMath',operation='SCALE'); s.set(v,'0',vec); v.inputs[3].default_value=scale; vec=v.outputs[0]
            s.set(q,'Vector',vec)
        return q
    def pbr(s,col,ro,nor=None,**kw):
        q=s.n('BsdfPrincipled'); s.set(q,'Base Color',col if isinstance(col,bpy.types.NodeSocket) else (*col,1)); s.set(q,'Roughness',ro)
        if nor: s.set(q,'Normal',nor)
        for a,v in kw.items(): s.set(q,a.replace('_',' '),v)
        s.t.links.new(q.outputs[0],s.out.inputs[0]); return q
def layer(name,ground=False):
    k='L_'+name+('_g' if ground else '')
    if k in D.materials: return D.materials[k]
    g=N(k); vc=g.n('Attribute',attribute_name='col').outputs[0]; pos=g.n('NewGeometry').outputs['Position']
    if name=='plain':
        nz=g.noise(9,6,pos); c=g.mix(g.ramp(nz,.35,.7,0,.35),vc,(.02,.018,.015)); bv=g.n('Bevel',samples=3,i_Radius=.004); g.pbr(c,g.ramp(nz,.3,.7,.45,.75),bv.outputs[0]); return g.m
    a=TX[name]; uv=g.n('UVMap',uv_map='box').outputs[0]; d=g.tex(f'tx/{a}_diff.jpg',uv).outputs[0]; r=g.tex(f'tx/{a}_rough.jpg',uv,True).outputs[0]; n=g.tex(f'tx/{a}_nor_gl.jpg',uv,True).outputs[0]; h=g.tex(f'tx/{a}_disp.jpg',uv,True).outputs[0]
    m=meanlin(f'tx/{a}_diff.jpg'); inv=[1/(x**.75*m.mean()**.25) for x in m]; nd=g.mix(1.,d,inv,'MULTIPLY'); g.t.nodes[-1].clamp_result=False; c=g.mix(1.,vc,nd,'MULTIPLY')
    big=g.noise(.7,6,pos); mid=g.noise(4,7,pos,.7); z=g.n('SeparateXYZ',i_Vector=pos).outputs[2]
    c=g.mix(g.ramp(big,.35,.68,0,.38 if name!='plaster' else .14),c,g.mix(1.,c,(.42,.38,.33),'MULTIPLY'))                       # broad weathering
    if name in('plaster','red'):   # rain streaks, dirt creeping up from the ground, stained under the eaves
        st=g.n('Mapping',i_Vector=pos); st.inputs['Scale'].default_value=(5,5,.35); s=g.noise(1.6,7,st.outputs[0],.7); c=g.mix(g.ramp(s,.55,.8,0,.32),c,g.mix(1.,c,(.45,.41,.36),'MULTIPLY')); c=g.mix(g.ramp(g.math('ADD',z,g.math('MULTIPLY',mid,1.3)),.7,1.6,.6,0),c,g.mix(1.,c,(.34,.26,.18),'MULTIPLY'))
    elif name in('wood','planks'):
        c=g.mix(g.ramp(mid,.45,.75,0,.5),c,g.mix(1.,c,(.55,.52,.5),'MULTIPLY')); c=g.mix(g.ramp(g.math('ADD',z,g.math('MULTIPLY',mid,.8)),.4,1.1,.55,0),c,(.16,.115,.075))
    elif name=='tiles' or name=='slab': c=g.mix(g.ramp(mid,.52,.7,0,.35),c,(.17,.165,.12))
    ao=g.n('AmbientOcclusion',samples=4,only_local=False); ao.inputs['Distance'].default_value=.22; c=g.mix(g.ramp(ao.outputs[1],.25,.8,.6,0),c,g.mix(1.,c,(.22,.18,.14),'MULTIPLY'))
    nm=g.n('NormalMap',uv_map='box',i_Color=n,i_Strength=1.15).outputs[0]; bp=g.n('Bump',i_Height=h,i_Strength=.55,i_Distance=.03,i_Normal=nm).outputs[0]
    if name in('wood','planks','slab','tiles'):
        bv=g.n('Bevel',samples=3,i_Radius=.012 if name!='slab' else .02); q=g.n('VectorMath',operation='ADD'); q2=g.n('VectorMath',operation='SUBTRACT'); ge=g.n('NewGeometry').outputs['Normal']; g.set(q2,'0',bv.outputs[0]); g.set(q2,'1',ge); g.set(q,'0',bp); g.set(q,'1',q2.outputs[0]); qn=g.n('VectorMath',operation='NORMALIZE'); g.set(qn,'0',q.outputs[0]); bp=qn.outputs[0]
    kw=dict(Sheen_Weight=.25) if name in('cloth','wave','check','stripe','scale') else {}
    g.pbr(c,g.math('MULTIPLY',r,1.,clamp=True),bp,**kw); return g.m
def mesh(name,P,I,mats,mi=None,Nv=None,col=None,uvs={},attrs={}):
    m=D.meshes.new(name); nt=len(I); m.vertices.add(len(P)); m.vertices.foreach_set('co',P.astype('f').ravel()); m.loops.add(nt*3); m.loops.foreach_set('vertex_index',I.astype('i').ravel()); m.polygons.add(nt); m.polygons.foreach_set('loop_start',np.arange(0,nt*3,3,dtype='i')); 
    if mi is not None: m.polygons.foreach_set('material_index',mi.astype('i'))
    m.polygons.foreach_set('use_smooth',np.ones(nt,bool))
    for k,u in uvs.items(): l=m.uv_layers.new(name=k); l.data.foreach_set('uv',u.astype('f').ravel())
    if col is not None: a=m.color_attributes.new('col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[col,np.ones(len(col))].astype('f').ravel())
    for k,v in attrs.items(): a=m.attributes.new(k,'FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',v.astype('f').ravel())
    for x in mats: m.materials.append(x)
    m.update(); m.validate(clean_customdata=False)
    if Nv is not None and len(m.vertices)==len(P): m.normals_split_custom_set_from_vertices(Nv.astype('f').tolist())
    o=D.objects.new(name,m); bpy.context.scene.collection.objects.link(o); return o
def widen(P,I,dx,th=2.3,zmin=-14):   # move whole pieces (posts, houses, signs) outwards, never bending one
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    _,w=np.unique(np.round(P,4),axis=0,return_inverse=True); w=w.ravel(); T=w[I]; n=w.max()+1; r=np.r_[T[:,0],T[:,1]]; c=np.r_[T[:,1],T[:,2]]; k,l=cc(coo_matrix((np.ones(len(r)),(r,c)),(n,n)),False); lv=l[w]; m=np.bincount(lv,minlength=k); cx=np.bincount(lv,P[:,0],k)/np.maximum(m,1); cz=np.bincount(lv,P[:,2],k)/np.maximum(m,1); d=np.where((abs(cx)>th)&(cz>zmin),np.sign(cx)*dx,0); P=P.copy(); P[:,0]+=d[lv]; return P
WIDE=0
class Dump:
    def __init__(s,n): s.n=n; s.h=json.load(open(n+'.json')); s.b=np.memmap(n+'.bin',np.uint8,'r')
    def arr(s,q,t='<f4',w=3): return np.frombuffer(s.b[q[0]:q[0]+q[1]*4].tobytes(),t).reshape(-1,w).copy()
    def get(s,e):
        P=s.arr(e['p']); Nn=s.arr(e['n']); I=s.arr(e['i'],'<u4').astype(int); C=s.arr(e['c']) if 'c' in e else np.ones_like(P); U=s.arr(e['u'],w=2) if 'u' in e else None; Lr=s.arr(e['l'],w=1)[:,0] if 'l' in e else None; R=s.arr(e['lp']) if 'lp' in e else P
        if WIDE and not e['skin'] and 'Physical' not in s.h['mat'][e['mat']]['t'] : P=widen(P,I,WIDE)
        return P,Nn,I,C,U,Lr,R
def boxuv(P,I,L):
    T=P[I]; fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); a=np.abs(fn); l=L[I[:,0]]; li=(l+.01).astype(int); sw=(l+.01)%1>.2; ax=np.where((a[:,1]>a[:,0])&(a[:,1]>a[:,2]),1,np.where(a[:,0]>a[:,2],0,2)); uv=np.where((ax==1)[:,None,None],T[...,[0,2]],np.where((ax==0)[:,None,None],T[...,[2,1]],T[...,[0,1]])); uv=np.where(sw[:,None,None],uv[...,::-1],uv)*np.array(SC)[li][:,None,None]
    return uv,li
def camera(cam,w,h,f=None):
    s=bpy.context.scene; c=D.cameras.new('c'); o=D.objects.new('c',c); s.collection.objects.link(o); s.camera=o; p,d=Y(np.array(cam['p'])),Y(np.array(cam['d'])); o.location=p; o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler(); c.sensor_fit='VERTICAL'; c.sensor_height=24; c.lens=12/math.tan(math.radians(f or cam['f'])/2); c.clip_end=2000; s.render.resolution_x=w; s.render.resolution_y=h; return o
def world(hdr,strength,rot=0,sky=None):
    s=bpy.context.scene; w=D.worlds.new('w'); s.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputWorld'); b=t.nodes.new('ShaderNodeBackground'); e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=D.images.load(os.path.abspath(hdr)); m=t.nodes.new('ShaderNodeMapping'); g=t.nodes.new('ShaderNodeTexCoord'); m.inputs['Rotation'].default_value=(0,0,rot); t.links.new(g.outputs[0],m.inputs[0]); t.links.new(m.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],b.inputs[0]); b.inputs[1].default_value=strength; t.links.new(b.outputs[0],o.inputs[0]); return t,b,e,o
def sun(d,power,col,ang=.6):
    l=D.lights.new('sun','SUN'); l.energy=power; l.color=col; l.angle=math.radians(ang); o=D.objects.new('sun',l); bpy.context.scene.collection.objects.link(o); o.rotation_euler=Vector([-x for x in Y(np.array(d,float))]).to_track_quat('-Z','Y').to_euler(); return o
_mod={}
def model(a):   # joined, one mesh, ready to be scattered
    if a in _mod: return _mod[a]
    b=set(D.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'md/{a}/{a}.gltf')); nw=[o for o in D.objects if o not in b]; out=[]
    for o in nw:
        if o.type=='MESH': 
            o.data.transform(o.matrix_world); out.append(o.data)
    for o in nw: D.objects.remove(o)
    for me in out:   # stand every piece on its own foot
        n=len(me.vertices); v=np.empty(n*3,'f'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); lo,hi=v.min(0),v.max(0); me.transform(__import__('mathutils').Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2]))); me['dim']=[float(q) for q in hi-lo]
    _mod[a]=out; return out
def put(me,x,y,z,k=1,r=0,rx=0,ry=0):   # game coordinates
    o=D.objects.new(me.name,me); o.location=(x,-z,y); o.scale=(k,)*3 if not hasattr(k,'__len__') else k; o.rotation_euler=(rx,ry,r); bpy.context.scene.collection.objects.link(o); return o
def strands(name,pts,rad,mat):   # pts: (n,k,3) blender space
    n,k,_=pts.shape; c=D.hair_curves.new(name); c.add_curves([k]*n); c.position_data.foreach_set('vector',pts.astype('f').ravel()); a=c.attributes.get('radius') or c.attributes.new('radius','FLOAT','POINT'); t=np.linspace(0,1,k); a.data.foreach_set('value',(np.tile(rad*(1-.75*t**2),n)*np.repeat(np.random.default_rng(1).uniform(.7,1.2,n),k)).astype('f')); c.materials.append(mat); o=D.objects.new(name,c); bpy.context.scene.collection.objects.link(o); return o
def hairmat(col=(.006,.005,.005),ro=.42):
    g=N('hair'); g.pbr(col,ro,Specular_IOR_Level=.35,Anisotropic=.6); return g.m
def comb(P,I,U,n,L,k=6,seed=0,lift=.004,mess=.006,away=None):
    """short strands lying along the painted hair of a card mesh"""
    r=np.random.default_rng(seed); T=P[I]; ar=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); f=r.choice(len(I),n,p=ar/ar.sum()); b=r.random((n,2)); b=np.where(b.sum(1,keepdims=True)>1,1-b,b); t=T[f]; u=U[I][f]; e1,e2=t[:,1]-t[:,0],t[:,2]-t[:,0]; d1,d2=u[:,1]-u[:,0],u[:,2]-u[:,0]; det=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1]; det=np.where(abs(det)<1e-9,1e-9,det); dv=(e2*d1[:,:1]-e1*d2[:,:1])/det[:,None]; dv/=np.maximum(np.linalg.norm(dv,axis=1,keepdims=True),1e-9); nn=np.cross(e1,e2); nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9); ctr=P.mean(0); p=t[:,0]+e1*b[:,:1]+e2*b[:,1:]; nn*=np.sign((nn*(p-ctr)).sum(1,keepdims=True)); dv*=np.sign((dv*(away if away is not None else np.array([0,0,-1.]))).sum(1,keepdims=True)+1e-9)
    q=np.linspace(0,1,k)[None,:,None]; ln=L*r.uniform(.5,1.2,(n,1,1)); w=r.normal(size=(n,1,3))*mess; return p[:,None]+dv[:,None]*ln*q+nn[:,None]*(lift*np.sin(q*np.pi)+.001)+w*q**2+np.array([0,0,-1.])*(ln*q)**2*.6
def card(tex,at,alpha=True,ro=.8,k=(1,1,1),em=0): 
    g=N('card'); t=g.tex(tex,g.n('UVMap',uv_map='uv').outputs[0]); c=g.mix(1.,t.outputs[0],k,'MULTIPLY'); q=g.pbr(c,ro)
    if alpha: g.set(q,'Alpha',g.math('GREATER_THAN',t.outputs[1],at) if at else t.outputs[1])
    if em: g.set(q,'Emission Color',c); q.inputs['Emission Strength'].default_value=em
    return g.m
def skin(tex):
    g=N('skin'); uv=g.n('UVMap',uv_map='uv').outputs[0]; t=g.tex(tex,uv).outputs[0]; nz=g.n('TexVoronoi',i_Scale=900.,i_Vector=g.n('Attribute',attribute_name='rest').outputs[1]).outputs[0]; bp=g.n('Bump',i_Height=g.math('ADD',g.n('RGBToBW',i_Color=t).outputs[0],g.math('MULTIPLY',nz,.05)),i_Strength=.3,i_Distance=.002).outputs[0]; q=g.pbr(t,g.ramp(g.noise(60,4,g.n('Attribute',attribute_name='rest').outputs[1]),.3,.7,.42,.6),bp,Subsurface_Weight=.35,Coat_Weight=.08,Coat_Roughness=.35); q.inputs['Subsurface Radius'].default_value=(1,.32,.16); q.inputs['Subsurface Scale'].default_value=.009; return g.m
def cloth(tex,col,scale,ro=.85,fold=1.):
    g=N('cloth'); re=g.n('Attribute',attribute_name='rest').outputs[1]; t=g.tex(tex,re,box=.25,scale=scale).outputs[0]; bw=g.n('Gamma',i_Color=t,i_Gamma=CG if min(col)>.6 else 1.).outputs[0]; c=g.mix(1.,bw,col,'MULTIPLY'); w=g.tex('tx/rough_linen_nor_gl.jpg',re,True,.25,5.).outputs[0]; h=g.tex('tx/rough_linen_disp.jpg',re,True,.25,5.).outputs[0]; mp=g.n('Mapping',i_Vector=re); mp.inputs['Scale'].default_value=(1,1,.35); fo=g.noise(11,3,mp.outputs[0],.5,1.2); nz=g.noise(3.5,5,re); c=g.mix(g.ramp(nz,.4,.75,0,.3),c,g.mix(1.,c,(.6,.56,.5),'MULTIPLY')); b=g.n('Bump',i_Height=fo,i_Strength=.55*fold,i_Distance=.02).outputs[0]; b=g.n('Bump',i_Height=h,i_Strength=.25,i_Distance=.0015,i_Normal=b).outputs[0]; g.pbr(c,ro,b,Sheen_Weight=.3,Sheen_Roughness=.5); return g.m
def suit(tex,nor,col,ro):
    g=N('suit'); uv=g.n('UVMap',uv_map='uv').outputs[0]; c=g.mix(1.,g.tex(tex,uv).outputs[0],col,'MULTIPLY'); n=g.n('NormalMap',uv_map='uv',i_Strength=1.6,i_Color=g.tex(nor,uv,True).outputs[0]).outputs[0] if nor else None; re=g.n('Attribute',attribute_name='rest').outputs[1]; n=g.n('Bump',i_Height=g.tex('tx/rough_linen_disp.jpg',re,True,.25,6.).outputs[0],i_Strength=.2,i_Distance=.001,**({'i_Normal':n} if n else {})).outputs[0]; g.pbr(c,ro,n,Sheen_Weight=.15); return g.m
def bring(dp,skip=lambda e,m:False,hair=1.,signs=.0):
    """everything from the game's scene, with film materials"""
    n=dp.n; tex=lambda i:f'{n}_t/{i}.png'; mats={}; grp={}
    for e in dp.h['m']:
        m=dp.h['mat'][e['mat']]
        if skip(e,m): continue
        grp.setdefault('surf' if m['surf'] else e['mat'],[]).append(e)
    hm=None
    for k,es in grp.items():
        Ps,Ns,Is,Cs,Us,Ls,Rs=[[] for _ in range(7)]; o=0
        for e in es:
            P,Nn,I,C,U,Lr,R=dp.get(e); Ps.append(P);Ns.append(Nn);Is.append(I+o);Cs.append(C);Us.append(U if U is not None else np.zeros((len(P),2)));Ls.append(Lr if Lr is not None else np.zeros(len(P)));Rs.append(R);o+=len(P)
        P,Nn,I,C,U,Lr,R=map(np.concatenate,(Ps,Ns,Is,Cs,Us,Ls,Rs))
        if k=='surf': uv,li=boxuv(P,I,Lr); us=np.unique(li); mesh('built',Y(P),I,[layer(LN[x]) for x in us],np.searchsorted(us,li),Y(Nn),C,{'box':uv}); continue
        m=dp.h['mat'][k]; pt=es[0]['part']; col=m['col']
        if pt.startswith('hair:') or (m['at'] and 'Physical' in m['t']):
            if hair:
                hm=hm or hairmat()
                for e in es:
                    P1,_,I1,_,U1,_,_=dp.get(e); B=Y(P1); ph=B.max(0)-B.min(0); q=int((9000 if pt else 4000)*hair); strands('hair',comb(B,I1,U1,q,.055,seed=len(P1)),.00042/hair**.5*1.1,hm)
            mat=card(tex(m['map']),.35,k=(.02,.016,.014),ro=.5)
        elif pt=='skin': mat=skin(tex(m['map']))
        elif pt=='eye': g=N('eye'); g.pbr(g.tex(tex(m['map']),g.n('UVMap',uv_map='uv').outputs[0]).outputs[0],.25,Coat_Weight=1.,Coat_Roughness=.03); mat=g.m
        elif pt=='brow': mat=card(tex(m['map']),0,k=(.03,.02,.015))
        elif pt=='chest': g=N('chest'); g.pbr(col,.55,Subsurface_Weight=.3,Subsurface_Scale=.01); mat=g.m
        elif pt.startswith('cl:'): mat=suit(tex(m['map']),tex(m['nor']) if m['nor']>=0 else None,col,m['ro'])
        elif 'Physical' in m['t'] and m['map']>=0: mat=cloth(tex(m['map']),col,CS.get(k,4.))
        elif 'Basic' in m['t']:
            g=N('lit'); c=g.mix(1.,g.tex(tex(m['map']),g.n('UVMap',uv_map='uv').outputs[0]).outputs[0],col,'MULTIPLY') if m['map']>=0 else g.n('RGB').outputs[0]
            if m['map']<0: g.t.nodes[-1].outputs[0].default_value=(*col,1); 
            if m['vc']: c=g.mix(1.,g.n('Attribute',attribute_name='col').outputs[0],c,'MULTIPLY')
            e_=g.n('Emission',i_Color=c,i_Strength=1.); g.t.links.new(e_.outputs[0],g.out.inputs[0]); mat=g.m
        else: mat=sign(tex(m['map'])) if m['map']>=0 and not m['at'] else card(tex(m['map']),m['at'],k=col)
        fl=U*[1,1]; mesh(pt or 'part',Y(P),I,[mat],None,Y(Nn),C,{'uv':fl[I]},{'rest':Y(R)})
CS={}; CG=2.6
def sign(t):
    g=N('sign'); uv=g.n('UVMap',uv_map='uv').outputs[0]; re=g.n('NewGeometry').outputs['Position']; c=g.tex(t,uv).outputs[0]; mid=g.noise(5,7,re,.7); c=g.mix(g.ramp(mid,.45,.75,0,.5),c,g.mix(1.,c,(.5,.44,.36),'MULTIPLY')); d=g.tex('tx/rough_wood_disp.jpg',re,True,.2,1.3).outputs[0]; g.pbr(c,.75,g.n('Bump',i_Height=d,i_Strength=.4,i_Distance=.01).outputs[0]); return g.m
def shoot(f,smp=64,look='AgX - Medium High Contrast',exp=0.):
    s=bpy.context.scene; s.cycles.samples=smp; s.view_settings.view_transform='AgX'; s.view_settings.look=look; s.view_settings.exposure=exp; s.render.filepath=os.path.abspath(f); s.render.image_settings.file_format='PNG'; s.render.threads_mode='AUTO'; t=time.time(); bpy.ops.render.render(write_still=True); print('render',round(time.time()-t,1),flush=True)
