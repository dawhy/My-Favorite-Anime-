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
for k,n in W.items():
    o=cycle(n,verbose=False); L=o['L']; cols=[]; hq=cq(o['qHips']); ch=cq(o['qSpine1']); hd=Ro.from_quat(cq(o['qHead'])); e=hd.as_euler('YXZ'); e[:,1]-=e[:,1].mean(); e[:,0]-=np.unwrap(e[:,0]).mean(); hd=Ro.from_euler('YXZ',e).as_quat()
    # take out a steady turn of the whole body
    yaw=np.unwrap(Ro.from_quat(hq).as_euler('YXZ')[:,0]).mean(); U=Ro.from_euler('Y',-yaw); hq=(U*Ro.from_quat(hq)).as_quat(); cy=np.unwrap(Ro.from_quat(ch).as_euler('YXZ')[:,0]).mean(); Uc=Ro.from_euler('Y',-cy); ch=(Uc*Ro.from_quat(ch)).as_quat()
    cols+=[hq,ch,hd]; cols+=[smooth(Uc.apply(o[x])) for x in('uaL','faL','uaR','faR')]
    hipj=(o['P']['LeftUpLeg'][:N,1]+o['P']['RightUpLeg'][:N,1])/2-o['an']; hp=o['hip']; cols.append(np.c_[smooth(hp[:,:1]-hp[:,0].mean()),smooth(hipj[:,None]),smooth(hp[:,2:]-hp[:,2].mean())]); xm=[];info=[]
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
        c=np.mean(z[:m]+L*j[:m]/N); z2=z.copy(); z2[:m]=c-L*j[:m]/N; s=(j[m:]-m+1)/(N-m+1); e0=z2[m-1]-z[m-1]; e1=z2[0]-z[0]; z2[m:]=z[m:]+e0*(1-s)+e1*s; l2=lift.copy(); l2[:m]=0; l0=lift[m-1];l1=lift[0]; l2[m:]=np.maximum(0,lift[m:]-l0*(1-s)-l1*s); sw=np.sin(np.pi*s)**2; l2[m:]=np.maximum(l2[m:],sw*.02)
        x2=x.copy(); x2[:m]=np.median(x[:m]); x2[m:]=x[m:]+(x2[0]-x[m-1])*(1-s)+(x2[0]-x[0])*s; yv=yy.copy(); yv[:m]=np.median(yy[:m]); yv[m:]=yy[m:]+(yv[0]-yy[m-1])*(1-s)+(yv[0]-yy[0])*s
        t=np.clip(smooth(t[:,None])[:,0],-.45,1.05); mid=slice(int(m*.25),int(m*.55)); t[mid]*=.15; t=smooth(t[:,None])[:,0]; u=lambda v:np.roll(v,a); cols.append(np.c_[u(x2),u(l2),u(z2),u(t),u(yv)]); info.append((m,round(float(l2.max()),3),round(float(x2[0]),3)))
    M=np.concatenate(cols,1); H[k]=dict(o=len(blob)//2,L=round(L,4),T=o['T']); blob+=(np.clip(M/4,-1,1)*32767).round().astype('<i2').tobytes(); print(k,n,'L',round(L,2),'T',o['T'],info,'hip',round(float(hipj.mean()),3),M.shape)
h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4); open('/home/user/kotoba-game/japanese/world/walks.bin','wb').write(struct.pack('<I',len(h))+h+blob); print(len(blob))
