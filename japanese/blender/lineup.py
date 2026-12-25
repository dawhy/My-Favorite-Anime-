import sys; sys.path.insert(0,'.')
from bl import *
s=reset(); d=Dump('cast'); xs=[]
bring(d,lambda e,m: m['surf'] and e['v']<9 or e['v']==4,hair=.8)
g=N('floor'); g.pbr((.16,.155,.15),.7)
x=np.linspace(-30,30,2); P=[[-30,0,8],[30,0,8]]; n=24
prof=[(8,0),(-2,0)]+[(-2-2*np.sin(t),2-2*np.cos(t)) for t in np.linspace(.1,1.57,n)]+[(-4,20)]
P=np.array([[sx*30,y,z] for z,y in prof for sx in(-1,1)],float); k=len(prof); I=np.array([q for i in range(k-1) for q in([2*i,2*i+1,2*i+3],[2*i,2*i+3,2*i+2])]); mesh('floor',Y(P),I,[g.m])
def area(p,t,sz,pw,c):
    l=D.lights.new('a','AREA'); l.energy=pw; l.size=sz; l.color=c; o=D.objects.new('a',l); s.collection.objects.link(o); a,b=Y(np.array(p,float)),Y(np.array(t,float)); o.location=a; o.rotation_euler=Vector(b-a).to_track_quat('-Z','Y').to_euler()
area([-5,5,6],[0,1,0],3,620,(1,.93,.85)); area([6,3.5,4],[0,1,0],4,200,(.8,.9,1)); area([0,5,-3.5],[0,1.2,0],4,420,(1,1,1))
w=D.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.55,.6,1); w.node_tree.nodes['Background'].inputs[1].default_value=.25
camera({'p':[0,1.25,11.5],'d':[0,-.03,-1],'f':12.5},1600,520); shoot('lineup.png',int(sys.argv[1]))
