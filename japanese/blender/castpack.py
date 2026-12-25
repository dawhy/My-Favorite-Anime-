import sys,pickle,json,struct,os,numpy as np
from PIL import Image
N='samurai master man lady manb neon pink wine ninja viking musket spain knight zulu mali oni citym cityj cityf'.split(); import os; J=os.environ['KOTOBA_WORLD'].rstrip('/')+'/'; X='x_HumanGenWeb/data/'
B0=lambda n,b:np.array([b['chest'][0],-b['chest'][2],b['head'][1]-.055])
head={};blob=b'';hairs=set();cl=set()
os.makedirs(J+'c',exist_ok=True)
for n in (sys.argv[1:] or N):
    if not os.path.exists(f'cast/{n}.pkl'): print('no',n); continue
    blob=b''; extra=[]; parts,bones,_=pickle.load(open(f'cast/{n}.pkl','rb')); H={'b':[[round(x,4) for x in bones[k]] for k in 'hips spine chest head armL foreL handL armR foreR handR thighL shinL footL thighR shinR footR'.split()],'p':{}}
    nk=np.array(bones['neck']) if 'neck' in bones else None
    for k in [q for q in parts if parts[q]['mat']=='main' and n in('samurai','master','man','lady','manb')]:   # bare skin in the opening between the collars
        d=parts[k]; t=d['i'].reshape(-1,3); m=d['p'][t].mean(1); nz=B0(n,bones); f=(m[:,1]<nz[1]-.0)&(m[:,2]>nz[2]-.15)&(abs(m[:,0])<.068*(1-np.clip((nz[2]-.0-m[:,2])/.15,0,1))+.002)
        if f.sum(): e=dict(d); e['i']=t[f].ravel(); e['mat']='chest'; parts_new=(k+'_v',e); d['i']=t[~f].ravel(); 0
    parts.update(extra)
    for k,d in parts.items():
        if not len(d['i']): continue
        used=np.unique(d['i']); mp=np.full(len(d['p']),-1); mp[used]=np.arange(len(used)); I=mp[d['i']]; p=d['p'][used]; p=np.stack([p[:,0],p[:,2],-p[:,1]],1); q=d['n'][used]; q=np.stack([q[:,0],q[:,2],-q[:,1]],1); uv=d['uv'][used]; w=d['w'][used]; ao=np.maximum(np.asarray(d['ao'])[used],.34 if d['mat'] in('main','lower') else 0); nv=len(p)
        c=(p.max(0)+p.min(0))/2; s=float(np.abs(p-c).max()); u0=uv.min(0); us=np.maximum(uv.max(0)-u0,1e-6); o=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,o,1); ww/=np.maximum(ww.sum(1,keepdims=True),1e-6); wi=np.round(ww*255).astype(int); wi[:,0]+=255-wi.sum(1)
        a=np.c_[((p-c)/s*32767).round(),np.zeros(nv)].astype('<i2').tobytes()+np.c_[(q*127).round(),(ao*127).round()].astype('i1').tobytes()+((uv-u0)/us*65535).round().astype('<u2').tobytes()+o.astype('u1').tobytes()+wi.astype('u1').tobytes(); i=I.astype('<u2'); i=np.r_[i,np.zeros(len(i)%2,'<u2')]
        H['p'][k]=dict(o=len(blob),n=nv,i=len(I),c=[round(float(x),4) for x in c],s=round(s,5),u=[round(float(x),4) for x in (*u0,*us)],m=d['mat']); blob+=a+i.astype('<u2').tobytes(); 
        if d['mat'].startswith('hair:'): hairs.add(d['mat'][5:])
        if d['mat'].startswith('cl:'): cl.add(d['mat'][3:])
    h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4); open(J+f'c/{n}.bin','wb').write(struct.pack('<I',len(h))+h+blob)
blob=b''
if os.path.exists('cast/statue.pkl'):   # made by old/statue.py; world/c/statue.bin is already in the repo
    d=pickle.load(open('cast/statue.pkl','rb')); p=np.stack([d['p'][:,0],d['p'][:,2],-d['p'][:,1]],1); q=np.stack([d['n'][:,0],d['n'][:,2],-d['n'][:,1]],1); nv=len(p); c=(p.max(0)+p.min(0))/2; s=float(np.abs(p-c).max()); i=d['i'].astype('<u2'); i=np.r_[i,np.zeros(len(i)%2,'<u2')]; head=dict(b=[],p=dict(s=dict(o=len(blob),n=nv,i=len(d['i']),c=[float(x) for x in c],s=s,u=[0,0,1,1],m='stone'))); blob+=np.c_[((p-c)/s*32767).round(),np.zeros(nv)].astype('<i2').tobytes()+np.c_[(q*127).round(),(d['ao']*127).round()].astype('i1').tobytes()+np.zeros((nv,2),'<u2').tobytes()+np.zeros((nv,8),'u1').tobytes()+i.tobytes()
    h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4); open(J+'c/statue.bin','wb').write(struct.pack('<I',len(h))+h+blob)
os.makedirs(J+'t',exist_ok=True); sz=0
for s in 'young_asian_male old_asian_male middleage_asian_male young_asian_female young_caucasian_male young_caucasian_male2 middleage_caucasian_male young_caucasian_female young_african_male middleage_african_male'.split(): Image.open(X+f'skins/{s}.jpg').convert('RGB').save(J+f't/{s}.webp',quality=80)
for x in hairs:
    a=np.asarray(Image.open(X+f'proxies/hair/{x}.webp').convert('RGBA').resize((768,768),Image.LANCZOS)).astype(float); A=a[...,3:]/255; L=a[...,:3].mean(-1,keepdims=True); m=(L*A).sum()/A.sum(); sd=np.sqrt((((L-m)**2)*A).sum()/A.sum()); L=np.where(A>.02,np.clip((L-m)/sd*38+140,12,255),140); Image.fromarray(np.dstack([L[...,0]]*3+[a[...,3]]).astype(np.uint8)).save(J+f't/{x}.webp',quality=82)
for x in cl:
    Image.open(X+f'proxies/clothes/{x}.webp').convert('RGB').resize((768,768),Image.LANCZOS).save(J+f't/{x}.webp',quality=82); f=X+f'proxies/clothes/{x}_normal.webp'
    if os.path.exists(f): Image.open(f).convert('RGB').resize((768,768),Image.LANCZOS).save(J+f't/{x}_n.webp',quality=82)
for x in('eyebrow001','eyebrow006'): Image.open(X+f'proxies/eyebrows/{x}.webp').convert('RGBA').resize((512,512),Image.LANCZOS).save(J+f't/{x}.webp',quality=85)
print(hairs,cl,os.popen(f'du -ch {J}c | tail -1').read()); os.system(f'du -sh {J}t')
