"""reads the CMU recordings, picks the cleanest walking round in each, writes 32 steps of it"""
import sys,glob,json,numpy as np
from scipy.spatial.transform import Rotation as Ro
from scipy.signal import savgol_filter,find_peaks
D='/tmp/claude-0/s/557247790892/scratchpad/cmu/data/'
def load(n):
    f=open(glob.glob(D+f'*/{n}.bvh')[0]).read().split('MOTION'); J=[];st=[];ch=0
    for l in f[0].split('\n'):
        w=l.split()
        if not w: continue
        if w[0] in('ROOT','JOINT'): J.append(dict(n=w[1],p=st[-1] if st else -1)); cur=len(J)-1
        elif w[0]=='End': J.append(dict(n=J[cur]['n']+'_end',p=cur)); cur=len(J)-1
        elif w[0]=='{': st.append(cur)
        elif w[0]=='}': st.pop(); cur=st[-1] if st else -1
        elif w[0]=='OFFSET': J[cur]['o']=np.array(w[1:4],float)
        elif w[0]=='CHANNELS': J[cur]['c']=(ch,w[2:]); ch+=int(w[1])
    L=f[1].strip().split('\n'); ft=float(L[1].split()[-1]); X=np.array([l.split() for l in L[2:]],float); k=max(1,round(1/60/ft)); X=X[1:][::k]; R=[];P=[]
    for j in J:
        if 'c' in j:
            a,c=j['c']; rc=[(i,x[0]) for i,x in enumerate(c) if 'rot' in x]; r=Ro.from_euler(''.join(x for _,x in rc),X[:,[a+i for i,_ in rc]],degrees=True); t=X[:,a:a+3] if 'Xposition' in c else np.tile(j['o'],(len(X),1))
        else: r=Ro.identity(len(X)); t=np.tile(j['o'],(len(X),1))
        if j['p']<0: R.append(r);P.append(t if 'c' in j else t)
        else: R.append(R[j['p']]*r); P.append(P[j['p']]+R[j['p']].apply(t))
    return {j['n']:P[i] for i,j in enumerate(J)},{j['n']:R[i] for i,j in enumerate(J)}
def cycle(n,want=None,N=32,verbose=True):
    P,R=load(n); hip=P['Hips']; F=len(hip); w=P['LeftUpLeg']-P['RightUpLeg']; hd=np.cross(w,[0,1,0]); hd[:,1]=0; hd=savgol_filter(hd,min(61,F//2*2-1),2,axis=0); hd/=np.linalg.norm(hd,axis=1,keepdims=True)
    s=((P['LeftFoot']-P['RightFoot'])*hd).sum(1); s=savgol_filter(s,9,2); pk,_=find_peaks(s,distance=22,prominence=s.std()*.8); keys=[k for k in P if not k.endswith('_end') and 'Finger' not in k and 'Thumb' not in k]; best=[]
    leg=np.linalg.norm(P['LeftUpLeg']-P['LeftLeg'],axis=1).mean()+np.linalg.norm(P['LeftLeg']-P['LeftFoot'],axis=1).mean()
    for a,b in zip(pk[:-1],pk[1:]):
        d=hip[b]-hip[a]; d[1]=0; L=np.linalg.norm(d)/leg
        if L<.35 or b-a>260: continue
        e=d/np.linalg.norm(d); turn=np.degrees(np.arccos(np.clip(hd[a:b+1]@e,-1,1))).max(); err=np.mean([np.linalg.norm((P[k][b]-hip[b])-(P[k][a]-hip[a])) for k in keys])/leg; ends=.0 if a>25 and b<F-25 else .15; best.append((err*4+turn/60+ends,a,b,L,turn,err))
    if not best: print(n,'none',len(pk)); return None
    sc,a,b,L,turn,err=min(best); e=hip[b]-hip[a]; e[1]=0; e/=np.linalg.norm(e); yaw=Ro.from_matrix(np.stack([np.cross([0,1,0],e),[0,1,0],e])); t=np.linspace(a,b,N+1); idx=np.arange(a,b+1)
    def samp(x): y=np.stack([np.interp(t,np.arange(len(x)),x[:,i]) for i in range(x.shape[1])],1); return y
    def close(y): return (y-np.linspace(0,1,N+1)[:,None]*(y[-1]-y[0])+.5*(y[-1]-y[0]))[:N]
    fl=min(np.percentile(P[q][a:b+1,1],4) for q in('LeftToeBase','RightToeBase')); an=min(np.percentile(P[q][a:b+1,1],6) for q in('LeftFoot','RightFoot'))
    prog=np.linspace(0,1,N+1)[:,None]*(hip[b]-hip[a])*[1,0,1]+hip[a]*[1,0,1]
    rel=lambda k: yaw.apply(samp(P[k])-prog)/leg
    H=rel('Hips'); H[:,1]-=an/leg; o=dict(L=round(float(L),4),T=round((b-a)/60,3))
    hq=close(H); o['hip']=hq
    for q,s_ in(('L','Left'),('R','Right')):
        A=rel(s_+'Foot'); To=rel(s_+'ToeBase'); d=To-A; fl_=np.hypot(d[:,0],d[:,2]).max(); pitch=np.degrees(np.arctan2(d[:,1],np.hypot(d[:,0],d[:,2]))); o['_'+q]=(A,To,pitch,an/leg,fl/leg,fl_,np.arctan2(d[:,0],d[:,2]))
    rot=lambda k:(yaw*Ro.from_quat(samp_q(R[k],t)))
    def qs(k): y=(yaw*Ro.from_quat(slerpq(R[k],t)))*Ro.identity(); return y
    for k in('Hips','Spine','Spine1','Neck1','Head'): o['q'+k]=qs(k)
    for k,(x,y) in dict(uaL=('LeftArm','LeftForeArm'),faL=('LeftForeArm','LeftHand'),uaR=('RightArm','RightForeArm'),faR=('RightForeArm','RightHand')).items(): v=rel(y)-rel(x); v=close(v); o[k]=v/np.linalg.norm(v,axis=1,keepdims=True)
    if verbose: print(n,'L %.2f T %.2f turn %.0f err %.3f hipY %.2f n %d'%(L,o['T'],turn,err,hq[:,1].mean(),len(best)))
    o['P']={k:rel(k) for k in keys}; o['an']=an/leg; return o
def slerpq(r,t):
    q=r.as_quat(); i=np.clip(np.floor(t).astype(int),0,len(q)-2); f=(t-i)[:,None]; a,b=q[i],q[i+1]; b=np.where((a*b).sum(1,keepdims=True)<0,-b,b); q=a*(1-f)+b*f; return q/np.linalg.norm(q,axis=1,keepdims=True)
BO=[('Hips','Spine1'),('Spine1','Neck1'),('Neck1','Head'),('LeftArm','RightArm'),('LeftUpLeg','RightUpLeg'),('LeftArm','LeftForeArm'),('LeftForeArm','LeftHand'),('RightArm','RightForeArm'),('RightForeArm','RightHand'),('LeftUpLeg','LeftLeg'),('LeftLeg','LeftFoot'),('LeftFoot','LeftToeBase'),('RightUpLeg','RightLeg'),('RightLeg','RightFoot'),('RightFoot','RightToeBase')]
if __name__=='__main__':
    from PIL import Image,ImageDraw
    ns=sys.argv[2:]; W,Hh=100,150; im=Image.new('RGB',(W*9,Hh*len(ns)),'white'); d=ImageDraw.Draw(im)
    for r,n in enumerate(ns):
        try:o=cycle(n)
        except Exception as x: print(n,'FAIL',repr(x)[:120]); continue
        if not o: continue
        for c in range(9):
            for a,b in BO:
                f=(lambda p:(W*c+50+p[2]*48,Hh*r+140-(p[1]-o['an'])*62)) if c<7 else (lambda p:(W*c+50-p[0]*48,Hh*r+140-(p[1]-o['an'])*62)); i=c*32//7 if c<7 else (0 if c==7 else 16)
                d.line([f(o['P'][a][i]),f(o['P'][b][i])],fill='red' if 'Right' in a else 'blue' if 'Left' in a else 'black',width=3)
            
        d.text((3,Hh*r+3),n,fill='green')
    im.save(sys.argv[1])
