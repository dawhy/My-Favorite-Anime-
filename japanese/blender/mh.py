import numpy as np,json,glob
B='mh/makehuman/data/'
V=[];VT=[];F=[];g=None
for l in open(B+'3dobjs/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v': V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
    elif p[0]=='g': g=p[1]
    elif p[0]=='f': F.append((g,[tuple(int(x or 0)-1 for x in q.split('/')[:2]) for q in p[1:]]))
V=np.array(V);VT=np.array(VT)
def tgt(name):
    d=np.zeros_like(V)
    for l in open(f'{B}targets/{name}.target'):
        if l[0]=='#' or not l.strip(): continue
        p=l.split(); d[int(p[0])]=[float(x) for x in p[1:4]]
    return d
GV={}
for g,f in F: GV.setdefault(g,set()).update(v for v,_ in f)
def person(race,sex,age,muscle='average',weight='average',extra=()):
    v=V+tgt(f'macrodetails/{race}-{sex}-{age}')+tgt(f'macrodetails/universal-{sex}-{age}-{muscle}muscle-{weight}weight')
    for n,w in extra: v=v+w*tgt(n)
    e='expression/units/asian/'; v=v-.11*tgt(e+'mouth-open')+.10*tgt(e+'mouth-compression')
    if sex=='female': v=v+.35*(tgt(e+'eye-left-opened-up')+tgt(e+'eye-right-opened-up'))+.15*tgt(e+'mouth-corner-puller')
    return v
def joint(v,n): return v[list(GV['joint-'+n])].mean(0)
def fit(name,v):
    d=json.load(open('x_HumanGenWeb/data/proxies/'+name+'.json')); f=np.array(d['fit'])
    i=f[:,:3].astype(int); w=f[:,3:6]; s=np.array([abs(v[d['scale'][a][0]][k]-v[d['scale'][a][1]][k])/d['scale'][a][2] for k,a in enumerate('xyz')])
    p=(v[i]*w[...,None]).sum(1)+f[:,6:9]*s
    return p[np.array(d['map'])],np.array(d['uv']).reshape(-1,2),np.array(d['quads']).reshape(-1,4)
