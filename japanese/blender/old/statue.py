from char import *
import pickle
v=person('asian','female','young','average','average')*S; v[:,1]-=joint(v,'neck')[1]; P=bl(v); f=[[i for i,_ in q] for g,q in F if g=='body' and min(P[i][2] for i,_ in q)>-.52 and max(abs(P[i][0]) for i,_ in q)<.36]
bpy.ops.wm.read_factory_settings(use_empty=True); used=sorted({i for q in f for i in q}); mp={a:k for k,a in enumerate(used)}; o=mesh('s',P[used],[[mp[i] for i in q] for q in f]); hc=bl(joint(v,'head')); top=P[used][:,2].max(); print(hc,top)
# close the eyes softly by filling them, long ear lobes, robe, crown
def sph(c,r,s,rot=(0,0,0)): bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=18,radius=r,location=c,rotation=rot); b=bpy.context.object; b.scale=s; return b
def cyl(c,r,h,r2=None,n=28): bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=h,location=c); return bpy.context.object
for s in 'lr':
    h=P[list(GV['helper-%s-eye'%s])]; c=(h.max(0)+h.min(0))/2; sph(c+np.array([0,-.0015,0]),(h.max(0)-h.min(0))[2]/2,(1.02,1.02,1.0))
    k=1 if s=='l' else -1; sph((k*.078,hc[1]-.005,hc[2]+.0),.016,(.6,.9,2.6))
cy=hc[1]+.005; cz=top-.055
cyl((0,cy,cz+.0),.098,.05); cyl((0,cy,cz+.05),.09,.07,.1); cyl((0,cy,cz+.115),.072,.08,.078); sph((0,cy,cz+.18),.055,(1,1,1.1))
for i in range(11):
    a=i/11*2*np.pi; x,y=np.sin(a),-np.cos(a); sph((x*.1,cy+y*.1,cz+.075),.02,(1.1,1.1,1.9)); sph((x*.1,cy+y*.1,cz+.02),.011,(1,1,1)); sph((x*.077,cy+y*.077,cz+.145),.016,(1.1,1.1,1.8))
sph((0,cy-.105,cz+.07),.028,(1,.6,1.7))
# draped robe: rolled folds from the shoulders down
for r in range(7):
    pts=[]; 
    for t in np.linspace(-1,1,40):
        x=t*(.2+.02*r); z=-.0-.045*r-(1-abs(t)**1.6)*(.06+.045*r); y=-.075-.055*(1-t*t)-.012*r*(1-t*t); pts.append((x,y+.02,z+.0))
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.014; sp=cu.splines.new('POLY'); sp.points.add(39)
    for q,p in zip(sp.points,pts): q.co=(*p,1)
    ob=bpy.data.objects.new('c',cu); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.ops.object.convert(target='MESH')
for k in(1,-1): sph((k*.24,.02,-.2),.15,(1,1,1.9)); 
sph((0,.06,-.35),.26,(1.25,.85,1.1))
bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active=o; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); bpy.ops.object.join(); o=bpy.context.object
r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.0055; s=o.modifiers.new('s','SMOOTH'); s.iterations=2; s.factor=.5; o.modifiers.new('t','TRIANGULATE')
dg=bpy.context.evaluated_depsgraph_get(); m=o.evaluated_get(dg).to_mesh(); n=len(m.polygons); hiP=np.array([x.co[:] for x in m.vertices]); hiN=np.array([x.vector[:] for x in m.vertex_normals]); d=o.modifiers.new('d','DECIMATE'); d.ratio=16000/n; o.modifiers.new('t2','TRIANGULATE'); dg=bpy.context.evaluated_depsgraph_get(); m=o.evaluated_get(dg).to_mesh()
p=np.array([x.co[:] for x in m.vertices]); I=np.array([list(q.vertices) for q in m.polygons]); from scipy.spatial import cKDTree; N=hiN[cKDTree(hiP).query(p)[1]]
bv=BVHTree.FromPolygons([tuple(x) for x in p],I.tolist()); D=np.random.default_rng(2).normal(size=(36,3)); D/=np.linalg.norm(D,axis=1,keepdims=True); ao=[]
for x,q in zip(p,N):
    a=b=0
    for e in D:
        k=e@q
        if k<0:e=-e;k=-k
        b+=k; h=bv.ray_cast(Vector(x+q*.003),Vector(e),.25); a+=k*(1 if h[0] is None else h[3]/.25)
    ao.append(a/b)
print(n,len(I)); pickle.dump(dict(p=p,n=N,i=I.ravel(),ao=np.array(ao),uv=np.zeros((len(p),2)),w=np.eye(16)[np.zeros(len(p),int)],mat='stone'),open('cast/statue.pkl','wb'))
