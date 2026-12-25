"""One walking stride of a skirt, coat or sleeve through NeDO -> a small looping offset table for the game."""
import sys,json,struct,numpy as np,time; from nedo_run import sim
import os; W=os.environ['KOTOBA_WORLD'].rstrip('/')+'/c/'
def body(k):
    b=open(W+k+'.bin','rb').read(); n=struct.unpack('>I',b[:4])[0]
    try: h=json.loads(b[4:4+n])
    except Exception: n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n])
    o0=4+n; r={}
    for q,p in h['p'].items():
        c=p['n']; o=o0+p['o']; P=np.frombuffer(b,'<i2',c*4,o).reshape(-1,4)[:,:3]/32767*p['s']+np.array(p['c']); o+=c*8+c*4+c*4; si=np.frombuffer(b,'u1',c*4,o).reshape(-1,4); o+=c*4; sw=np.frombuffer(b,'u1',c*4,o).reshape(-1,4)/255.; o+=c*4; r[q]=(P,si,sw/sw.sum(1,keepdims=True),np.frombuffer(b,'<u2',p['i'],o).reshape(-1,3).astype(int))
    return h['b'],r
def skinM(si,sw,B): return np.einsum('vk,vkij->vij',sw,B[si])
def run(k,parts,CY=1.08):
    bn,R=body(k); w=json.load(open('walk.json'))[k]; mats=np.array(w['w']).reshape(48,16,4,4).transpose(0,1,3,2); rest=np.array(w['rest']).reshape(16,4,4).transpose(0,2,1); J=np.array(bn)
    def B(t):   # bones at time t, eased in from standing
        a=min(1,max(0,t/.35)); a=a*a*(3-2*a); f=(t/CY%1)*48; i=int(f); g=f-i; return rest*(1-a)+a*(mats[i%48]*(1-g)+mats[(i+1)%48]*g)
    # smooth tapered legs and hips as the thing the cloth hangs on
    V=[];F=[];I=[];S=[]
    def tube(path,rad,bi,sg=18):
        o=sum(len(v) for v in V); n=len(path); a=np.linspace(0,2*np.pi,sg,endpoint=False)
        V.append(np.concatenate([p+np.stack([np.cos(a)*r,0*a,np.sin(a)*r],1) for p,r in zip(path,rad)]+[path[:1],path[-1:]])); 
        for q,ww in bi: I.extend([q]*sg); S.extend([ww]*sg)
        I.extend([bi[0][0],bi[-1][0]]); S.extend([bi[0][1],bi[-1][1]])
        for i in range(n-1):
            for m in range(sg): A,b_,c,d=[o+x for x in(i*sg+m,i*sg+(m+1)%sg,(i+1)*sg+m,(i+1)*sg+(m+1)%sg)]; F.extend([(A,b_,c),(b_,d,c)])
        for m in range(sg): F.append((o+n*sg,o+(m+1)%sg,o+m)); F.append((o+n*sg+1,o+(n-1)*sg+m,o+(n-1)*sg+(m+1)%sg))
    legp=[R[q] for q in('legs','boots','greave','limbs') if q in R]
    for h in(10,13):
        a,b,c=J[h],J[h+1],J[h+2]; path=[];rad=[];bi=[]
        for u in np.linspace(.03,1.96,20):
            p=a+(b-a)*u if u<1 else b+(c-b)*(u-1); path.append(p); base=np.interp(u,[0,1,1.4,2],[.082,.058,.056,.042]); 
            q=np.concatenate([x[0] for x in legp]); d=q-p; m=(abs(d[:,1])<.025)&(np.hypot(d[:,0],d[:,2])<.13); rad.append(max(base,min(.105,np.percentile(np.hypot(d[m,0],d[m,2]),75) if m.sum()>5 else 0))); s=np.clip((u-1)/.24+.5,0,1); bi.append(((h,h+1,0,0),(1-s,s,0,0)))
        tube(np.array(path),rad,bi)
    P0=J[0]; tube(np.array([P0+[0,y,-.01] for y in(-.06,-.03,.0,.05,.10)]),[.06,.10,.118,.115,.105],[((0,0,0,0),(1,0,0,0))]*5,28)
    BV=np.concatenate(V); BF=np.array(F); BI=np.array(I); BS=np.array(S,float); n_=np.cross(BV[BF[:,1]]-BV[BF[:,0]],BV[BF[:,2]]-BV[BF[:,0]]); BF=BF[:,::-1] if (n_*(BV[BF].mean(1)-np.array([0,0,0]))).sum()<0 and 0 else BF
    c0=BV[:18*20].mean(0); 
    if (n_[:38]*(BV[BF[:38]].mean(1)-np.r_[J[10][0],0,J[10][2]]*[1,0,1]-[0,0,0])[:, :]*[1,0,1]).sum()<0: BF=BF[:,::-1].copy()
    ap=lambda M,p:np.einsum('vij,vj->vi',M[:,:3,:3],p)+M[:,:3,3]
    bodyAt=lambda t:ap(skinM(BI,BS,B(t)),BV)
    out={}
    for q in parts:
        P,si,sw,F_=R[q]; key=np.round(P/2e-4).astype(int); u,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); X=P[ix]; f=inv[F_]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; g=np.unique(np.sort(f,1),axis=0,return_index=True)[1]; f=f[g]
        used=np.zeros(len(X),bool); used[f.ravel()]=True
        if not used.all(): m=np.cumsum(used)-1; X=X[used]; f=m[f]; inv2=np.where(used[inv],m[inv],-1); ix=ix[used]
        else: inv2=inv
        top=X[:,1].max(); hgt=top-X[:,1].min(); pin=X[:,1]>top-max(.035,.10*hgt); si_,sw_=si[ix],sw[ix]; pins=lambda t:ap(skinM(si_,sw_,B(t)),X)[pin]
        # push the resting cloth clear of the legs first
        T_=CY*2; st=10; t0=time.time(); o=sim(X,f,pin,bodyAt,BF,pins,T_,st,iters=6); dt=T_/len(o); ts=(np.arange(len(o))+1)*dt
        NF=16; per=len(o)//2; off=[]
        for i in range(NF):
            def at(t):
                x=np.interp(t,ts,np.arange(len(ts))); a=int(x); b=min(a+1,len(ts)-1); return o[a]*(1-x+a)+o[b]*(x-a)
            t=CY+CY*i/NF; M=skinM(si_,sw_,B(t)); D=np.linalg.solve(M[:,:3,:3],(at(t)-M[:,:3,3])[...,None])[...,0]-X
            if i==0: t2=T_; M2=skinM(si_,sw_,B(t2)); gap=(np.linalg.solve(M2[:,:3,:3],(at(t2)-M2[:,:3,3])[...,None])[...,0]-X)-D
            off.append(D)
        off=np.array([d-gap*(i/NF-.5) for i,d in enumerate(off)]); D=off[:,inv2]; D[:,inv2<0]=0
        s=np.abs(D).max(); out[q]=(D,s); print(k,q,len(X),'pts; offset max',round(float(s),3),'mean',round(float(np.abs(D).mean()),4),'loop gap',round(float(np.abs(gap).max()),3),round(time.time()-t0),'s',flush=True)
    hd={};bl=b''
    for q,(D,s) in out.items(): hd[q]=dict(o=len(bl),n=D.shape[1],f=len(D),s=float(s)); bl+=np.round(D/s*127).astype('i1').tobytes()
    j=json.dumps(hd).encode(); open(W+k+'.mov','wb').write(struct.pack('>I',len(j))+j+bl)
if __name__=='__main__': run(sys.argv[1],sys.argv[2:])
