from moc import *
import struct
W=dict(samurai='91_27',master='91_21',ninja='77_31',viking='91_33',musketeer='82_09',spaniard='104_44',knight='91_19',zulu='35_17',mali='104_35',oni='104_03',smith='104_02',doctor='91_22',armourer='91_29',butcher='104_19',ronin='91_28',shadow='77_29',blueoni='104_41',lady1='91_20',neon='91_23',pink='91_30',wine='91_10')
N=32; H={}; blob=b''; 
def smooth(y,k=1):
    for _ in range(k): y=(np.roll(y,1,0)+2*y+np.roll(y,-1,0))/4
    return y
def cq(r):  # close a loop of rotations
    q=r.as_quat(); 
    for i in range(1,len(q)):
        if q[i]@q[i-1]<0: q[i]*=-1
    d=q[-1]-q[0]; q=q-np.linspace(0,1,N+1)[:,None]*d+.5*d; q=q[:N]; q=smooth(q); return q/np.linalg.norm(q,axis=1,keepdims=True)
def row(n):
    o=cycle(n,verbose=False); L=o['L']; cols=[]; hq=cq(o['qHips']); ch=cq(o['qSpine1']); hd=Ro.from_quat(cq(o['qHead'])); e=hd.as_euler('YXZ'); e[:,1]-=e[:,1].mean(); e[:,0]-=np.unwrap(e[:,0]).mean(); hd=Ro.from_euler('YXZ',e).as_quat()
    # take out a steady turn of the whole body
    yaw=np.unwrap(Ro.from_quat(hq).as_euler('YXZ')[:,0]).mean(); U=Ro.from_euler('Y',-yaw); hq=(U*Ro.from_quat(hq)).as_quat(); cy=np.unwrap(Ro.from_quat(ch).as_euler('YXZ')[:,0]).mean(); Uc=Ro.from_euler('Y',-cy); ch=(Uc*Ro.from_quat(ch)).as_quat()
    cols+=[hq,ch,hd]; cols+=[smooth(Uc.apply(o[x])) for x in('uaL','faL','uaR','faR')]
    hipj=(o['P']['LeftUpLeg'][:N,1]+o['P']['RightUpLeg'][:N,1])/2-o['an']; hp=o['hip']; cols.append(np.c_[smooth(hp[:,:1]-hp[:,0].mean()),smooth(hipj[:,None]),smooth(hp[:,2:]-hp[:,2].mean())]); xm=[];info=[]
    jz=((o['P']['LeftUpLeg'][:N,2]+o['P']['RightUpLeg'][:N,2])/2).mean(); print('   joint ahead of pelvis %.3f'%(jz-hp[:,2].mean()))
    xo=(np.median(o['_L'][0][:,0])+np.median(o['_R'][0][:,0]))/2
    for q,sg in(('L',1),('R',-1)):
        A,To,p,an,fl,fL,yw=o['_'+q]; A=A[:N];To=To[:N];p=p[:N]; ty=To[:,1]-np.percentile(To[:,1],12); ay=A[:,1]-np.percentile(A[:,1],12); low=np.argsort(ty+np.maximum(ay,0))[:8]; p0=np.median(p[low]); t=np.radians(-(p-p0)); 
        lift=np.maximum(0,np.minimum(ty,ay+np.maximum(0,-t)*0)); z=np.where(t>0,To[:,2]-fL*np.cos(np.radians(p0)),A[:,2])-hp[:,2].mean(); lift=np.maximum(0,np.minimum(ty,ay)); 
        fw=np.roll(z,-1)-np.roll(z,1); st=(lift<(.045 if L<2 else .05))&(fw<-.3*2*L/N); st=st|(np.roll(st,1)&np.roll(st,-1)); best=(0,0)  # longest run on the ground
        for a in range(N):
            m=0
            while m<N and st[(a+m)%N]: m+=1
            if m>best[0]: best=(m,a)
        m,a=best; i=np.arange(N); g=(i-a)%N; z=np.roll(z,-a); lift=np.roll(lift,-a); t=np.roll(t,-a); x=np.roll(A[:,0]-xo,-a); yy=np.roll(yw[:N],-a); j=np.arange(N)
        # the foot as it really moved: ankle from side to side, up and forward, pitch, turn. The game fits it to the shoe of each body
        tr=np.radians(-(p-p0)); cols.append(np.c_[smooth((A[:,0]-xo)[:,None]),smooth((A[:,1]-an)[:,None]),smooth((A[:,2]-jz)[:,None]),smooth(tr[:,None]),smooth(yw[:N,None])]); info.append((int(a),int(m)))
    M=np.concatenate(cols,1); print(n,'L',round(L,2),'T',o['T'],info); return M,L,o['T'],info
Q=[(0,4),(4,8),(8,12)]
def mix(a,b,w):
    """b's share is w; both start with the left foot furthest ahead, so they are on the same clock"""
    A,B=a[0],b[0].copy(); M=A*(1-w)+B*w
    for i,j in Q:
        s=np.sign((A[:,i:j]*B[:,i:j]).sum(1,keepdims=True)); q=A[:,i:j]*(1-w)+B[:,i:j]*s*w; M[:,i:j]=q/np.linalg.norm(q,axis=1,keepdims=True)
    for i in(12,15,18,21): M[:,i:i+3]/=np.linalg.norm(M[:,i:i+3],axis=1,keepdims=True)
    L=a[1]*(1-w)+b[1]*w; v=a[1]/a[2]*(1-w)+b[1]/b[2]*w; S=[]
    for (a0,m0),(a1,m1) in zip(a[3],b[3]): d=(a1-a0+N//2)%N-N//2; S.append((round(a0+d*w)%N,round(m0*(1-w)+m1*w)))
    return M,L,L/v,S
# everyone has their own real person for the ordinary part of the walk; the acted recording gives the character
# name: (acted, everyday, share of the everyday walk)
MIX=dict(samurai=('91_27','39_01',.7),master=('91_21','07_03',.4),ninja=('77_31','07_06',.85),viking=('104_28','38_01',.5),musketeer=('82_09','08_01',.55),spaniard=('104_44','43_01',.55),knight=('91_29','45_01',.6),zulu=('35_02','35_01',.5),mali=('104_35','07_01',.55),oni=('104_03','02_01',.75),smith=('104_02','45_01',.65),doctor=('91_22','12_01',.5),armourer=('91_29','46_01',.65),butcher=('104_19','10_04',.6),ronin=('91_28','39_02',.75),shadow=('77_29','07_03',.75),blueoni=('104_41','05_01',.7),lady1=('91_20','69_01',.6),lady2=('91_20','46_01',.7),lady3=('91_20','16_31',.7),lady4=('91_20','45_01',.75),neon=('91_23','12_02',.6),pink=('91_30','39_02',.65),wine=('91_10','38_02',.6),
 man1=('43_01',),man2=('07_02',),man3=('10_04',),man4=('06_01',),city1=('08_02',),city2=('39_02',),city3=('12_02',),city4=('35_02',),
 r0=('35_22',),r1=('35_24',),r2=('35_17',),r3=('35_18',),r4=('38_03',),r5=('16_36',),r6=('02_03',))
C={}; get=lambda n:C.setdefault(n,None) or C.__setitem__(n,row(n)) or C[n]
for k,m in MIX.items():
    M,L,T,S=get(m[0]) if len(m)==1 else mix(get(m[0]),get(m[1]),m[2]); H[k]=dict(o=len(blob)//2,L=round(float(L),4),T=round(float(T),3),s=[int(x) for f in S for x in f]); blob+=(np.clip(M/4,-1,1)*32767).round().astype('<i2').tobytes(); print(k,S,'L %.2f T %.2f  %.2f m/s'%(L,T,L*.83/T))
h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4); open('/home/user/kotoba-game/japanese/world/walks.bin','wb').write(struct.pack('<I',len(h))+h+blob); print(len(blob))
