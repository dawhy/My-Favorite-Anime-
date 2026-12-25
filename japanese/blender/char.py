import sys; sys.path.insert(0,'.')
from mh import *
import bpy,os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
S=.107
wj=json.load(open(B+'rigs/default_weights.mhw'))['weights']; sk=json.load(open(B+'rigs/default.mhskel')); bones=sk['bones']; J=sk['joints']
def rx(a,d):
    a=np.asarray(a,float)/np.linalg.norm(a); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(d)*K+(1-np.cos(d))*K@K
def pose(v,rot,extra=None):
    hd={b:v[J[bones[b]['head']]].mean(0) for b in bones}; G={}
    def g(b):
        if b in G: return G[b]
        p=bones[b]['parent']; R=rot.get(b,np.eye(3))
        if p: Rp,tp=g(p); G[b]=(Rp@R,Rp@(hd[b]-hd[p])+tp)
        else: G[b]=(R,hd[b])
        return G[b]
    out=np.zeros_like(v); tot=np.zeros(len(v))
    for b,l in wj.items():
        if b not in bones: continue
        a=np.array(l); i=a[:,0].astype(int); w=a[:,1]; R,t=g(b); out[i]+=w[:,None]*((v[i]-hd[b])@R.T+t); tot[i]+=w
    ok=tot>0; out[ok]/=tot[ok][:,None]
    # helpers and joints without weights follow the nearest weighted vertex
    from scipy.spatial import cKDTree
    k=cKDTree(v[ok]); idx=np.where(ok)[0]; no=np.where(~ok)[0]; d,j=k.query(v[no]); out[no]=v[no]+(out[idx[j]]-v[idx[j]]); return out
# 15 game bones, from the full skeleton
def group(b):
    s='L' if b.endswith('.L') else 'R' if b.endswith('.R') else ''
    n=b.split('.')[0]
    if n.startswith(('finger','wrist','metacarpal')): return 'hand'+s
    if n.startswith('lowerarm'): return 'fore'+s
    if n.startswith('upperarm'): return 'arm'+s
    if n.startswith(('foot','toe')): return 'foot'+s
    if n.startswith('lowerleg'): return 'shin'+s
    if n.startswith('upperleg'): return 'thigh'+s
    if n.startswith(('neck','head','jaw','eye','tongue','orbi','levator','oculi','oris','risorius','special','temporalis','zygom')): return 'head'
    if n in('spine05','root') or n.startswith('pelvis'): return 'hips'
    if n in('spine04','spine03'): return 'spine'
    return 'chest'
GB=['hips','spine','chest','head','armL','foreL','handL','armR','foreR','handR','thighL','shinL','footL','thighR','shinR','footR']
W16=np.zeros((len(V),16))
for b,l in wj.items():
    a=np.array(l); np.add.at(W16,(a[:,0].astype(int),GB.index(group(b))),a[:,1])
W16/=np.maximum(W16.sum(1,keepdims=True),1e-9)
def rest(v,down=.60):
    r={'upperarm01.L':rx([0,0,1],-down),'upperarm01.R':rx([0,0,1],down),'lowerarm01.L':rx([1,0,0],-.12),'lowerarm01.R':rx([1,0,0],-.12)}
    # relaxed hand: loosely curled fingers, closed a little towards each other, sign found by the distance to the thumb
    p0=pose(v,r); inv={}
    for sd in('.L','.R'):
        l=sd[1].lower(); kn=joint(v,l+'-finger-5-1')-joint(v,l+'-finger-2-1'); bst=None
        for sg in(1,-1):
            t=dict(r)
            for i in range(2,6):
                for jn,s_ in((1,.42),(2,.62),(3,.4)): t[f'finger{i}-{jn}{sd}']=rx(kn,s_*sg*(.75+.12*i))
            q=pose(v,t); e=np.linalg.norm(joint(q,l+'-finger-3-4')-joint(q,l+'-finger-1-4'))
            if bst is None or e<bst[0]: bst=(e,t,sg)
        r=bst[1]; pn=np.cross(kn,joint(v,l+'-finger-3-2')-joint(v,l+'-finger-3-1'))
        for sg in(1,-1):
            t=dict(r)
            for i,a in((2,.13),(4,-.07),(5,-.16)): t[f'finger{i}-1{sd}']=rx(pn,a*sg)@r[f'finger{i}-1{sd}']
            q=pose(v,t); e=np.linalg.norm(joint(q,l+'-finger-2-4')-joint(q,l+'-finger-5-4'))
            if sg==1: e1,t1=e,t
        r=t1 if e1<e else t
    best=None
    for q in np.linspace(-2,2,17):
        t=dict(r)
        for sd,m in(('.L',1),('.R',-1)):
            l=sd[1].lower(); ax=joint(v,l+'-hand')-joint(v,l+'-elbow'); t['lowerarm02'+sd]=rx(ax,q*m*.6); t['wrist'+sd]=rx(ax,q*m*.4)
        p=pose(v,t); a=joint(p,'l-finger-2-1')-joint(p,'l-finger-5-1'); a/=np.linalg.norm(a); sc=a@np.array([.12,.1,1])   # index side of the hand faces forward, palm to the thigh
        if best is None or sc>best[0]: best=(sc,p,q)
    print('twist',best[2]); return best[1]
bl=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)   # y-up to blender z-up
def mesh(name,P,F_,uv=None):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(map(float,x)) for x in P],[],[list(map(int,f)) for f in F_]); 
    if uv is not None:
        l=m.uv_layers.new(name='uv')
        for lp in m.loops: l.data[lp.index].uv=uv[lp.vertex_index]
    o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); m.shade_smooth(); return o
