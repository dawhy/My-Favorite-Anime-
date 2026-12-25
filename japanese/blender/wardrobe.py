"""What everyone wears on top of their clothes. One function for each character; the building blocks are in gear.py."""
from gear import *
O={}
def hexs(*a): return a
def lames(k,ch,t0,t1,n,a0,a1,off,mat,lace=None,flare=.012,step=.004,w='mean',nl=7,over=.25,thick=.004):
    """rows of plates, each one hanging over the next, tied with cords"""
    h=(t1-t0)/n
    for i in range(n):
        a=t0+h*i; k.shell(ch,a,a+h*(1+over),a0,a1,off+step*(n-i if step<0 else i*.35),mat,thick,.0016,nv=2,flare=flare,w=w)
        if lace:
            z1=1.02 if i<n-1 else .8; m=nl if abs(a1-a0)<6 else 22
            for j in range(m): z=lerp(a0,a1,(j+.5)/m); r=.045/(1 if ch=='torso' else .45)*(1 if ch in('torso','dome') else 1.1); k.shell(ch,a+h*.42,a+h*z1,z-r*.5,z+r*.5,off+step*i*.35+thick+flare*.45,lace,.0025,0,2,2,flare*.55,w)
def sode(k,q,mat,lace,n=5,t0=-.22,t1=.72,wd=1.05,off=.03,trim=None):
    lames(k,'arm'+q,t0,t1,n,-wd,wd,off,mat,lace,.014,.006,'arm'+q,5)
    P=k.chart('arm'+q)(np.full(9,t0+.0),np.linspace(-wd,wd,9),off+.006); k.tube(P,.007,trim or lace,'arm'+q)
def kote(k,q,cloth,mat,trim=None,t0=.12,t1=.92,plates=5):
    if cloth: k.shell('fore'+q,t0-.1,t1+.06,0,2*PI,.007,cloth,.003,.001,nu=16,nv=5,w='fore'+q)
    for i in range(plates): z=(i-(plates-1)/2)*.42; k.shell('fore'+q,t0,t1,z-.16,z+.16,.007 if not cloth else .012,mat,.004,.0016,4,3,0,'fore'+q,bulge=.003)
    for t in(t0+.1,t1-.12): k.tube(k.chart('fore'+q)(np.full(14,t),np.linspace(0,2*PI,14,endpoint=False),.02),.0035,trim or 'plain:1a1614','fore'+q,closed=True)
def suneate(k,q,cloth,mat,trim,t0=.12,t1=.86):
    if cloth: k.shell('shin'+q,t0-.05,t1+.05,0,2*PI,.008,cloth,.003,.001,nu=18,nv=5,w='shin'+q)
    for i in range(5): z=(i-2)*.36; k.shell('shin'+q,t0-(.06 if i==2 else 0),t1,z-.15,z+.15,.006,mat,.004,.0016,4,4,0,'skin',bulge=.003)
    for t in(t0+.12,t1-.14): k.tube(k.chart('shin'+q)(np.full(14,t),np.linspace(0,2*PI,14,endpoint=False),.0125),.0035,trim,'skin',closed=True)
def sash(k,y,h,mat,off=.012,knot=0,ends=.35,cord=None,tilt=0,az=0):
    k.shell('torso',y+h/2,y-h/2,0,2*PI,off,mat,.006,.002,nu=44,nv=4,w='torso',shape=(lambda u,v:(tilt*np.sin(u*2*PI)+.006*np.sin(v*18+u*9),0*u)),bulge=.004)
    if cord: k.tube(k.chart('torso')(y+tilt*np.sin(np.linspace(0,2*PI,30,endpoint=False)),np.linspace(0,2*PI,30,endpoint=False),off+.014),.005,cord,'torso',closed=True)
    if knot:
        p=k.chart('torso')(y,az,off+.02); k.ball(p,.028,mat,'torso',(1.25,1,.8)); o=unit((p-V(0,y,k.cz(y)))*[1,0,1]); s_=np.cross(V(0,1,0),o)
        for e,L in((-1,ends),(1,ends*.82)): drape(k,p+o*.006,s_*e*.3+o*.12,L,.05,mat)
def drape(k,p,d,L,wd,mat,w=None,n=9,seed=0,bone='hips'):
    """a loose end of cloth hanging down"""
    r=np.random.default_rng(int(abs(p[0])*1e4)+seed); d=A(d,float); R=[];o=unit(V(p[0],0,p[2]-k.cz(p[1])+1e-6)); sd=np.cross(V(0,1,0),o)
    for i in range(n): t=i/(n-1); c=p+d*L*(1-(1-t)**2)*.5+V(0,-L*t,0)+o*(.01*math.sin(t*7+seed)); hw=wd*(.45+.55*smooth(0,.4,t))/2; R.append([c-sd*hw+o*.004,c-sd*hw*.3-o*.004,c+sd*hw*.35+o*.006,c+sd*hw-o*.002])
    Q,F=k.grid(A(R)); Q2,F2=k.mods(Q,F,.004,.001); y0=p[1]; k.add(mat,Q2,F2,bone if w is None else w,np.stack([Q2[:,0],np.clip((y0-Q2[:,1])/max(L,.3)*.6,0,1)],1))
def mon(k,y,a,r,mat,off=.014,ch='torso',w='torso',petals=5):
    p=k.chart(ch)(y,a,off); c=V(0,y,k.cz(y)); n=unit((p-c)*[1,0,1]); rt=np.cross(V(0,1,0),n)
    for i in range(petals): z=i/petals*2*PI; k.plate([(r*.52*math.cos(z)+r*.44*math.cos(q),r*.52*math.sin(z)+r*.44*math.sin(q)) for q in np.linspace(0,2*PI,14,endpoint=False)],.002,mat,p,rt,(0,1,0),w,.0006)
    k.plate([(r*.2*math.cos(q),r*.2*math.sin(q)) for q in np.linspace(0,2*PI,12,endpoint=False)],.004,mat,p,rt,(0,1,0),w,.0008)
def buckle(k,y,a,r,mat,off=.03,sq=False,jewel=None):
    p=k.chart('torso')(y,a,off); n=unit((p-V(0,y,k.cz(y)))*[1,0,1]); rt=np.cross(V(0,1,0),n); m=4 if sq else 24; o=PI/4 if sq else 0; k.plate([(r*1.15*math.cos(q+o)*(1.25 if sq else 1),r*math.sin(q+o)) for q in np.linspace(0,2*PI,m,endpoint=False)],.008,mat,p,rt,(0,1,0),'torso',.0025); k.tube([p+n*.009+r*.72*(math.cos(q)*rt+math.sin(q)*V(0,1,0)) for q in np.linspace(0,2*PI,14,endpoint=False)],.0028,mat,'torso',closed=True); k.ball(p+n*.008,r*.4,jewel or mat,'torso',(1,1,.6),10)
def beads(k,P,r,mats,w='skin',n=None):
    P=A(P,float); ln=np.linalg.norm(np.diff(spline(P,60),axis=0),axis=1).sum(); n=n or int(ln/(r*2.05)); Q=spline(P,200); s_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; T=np.linspace(0,s_[-1],n); Q=np.stack([np.interp(T,s_,Q[:,i]) for i in range(3)],1); W_=k.weights(Q,w)
    for i,p in enumerate(Q): k.ball(p,r,mats[i%len(mats)] if isinstance(mats,(list,tuple)) else mats,W_[i:i+1].repeat(1+1+8*4,0) if False else np.repeat(W_[i:i+1],2+8*4,0),n=8)
def neckring(k,y,off,r,mat,w='skin',drop=.09,n=26,**kw):
    """points of a loop lying round the neck and down on the chest"""
    z=np.linspace(0,2*PI,n,endpoint=False); f=(np.cos(z)*.5+.5); e=lerp(1.12,y,f**2.6); return k.chart('dome')(e,z,off)
def strap(k,pts,wd,mat,off=.012,w='skin',thick=.004,ch='torso',studs=None):
    """a belt across the body: pts are (height, angle)"""
    at=k.chart(ch); P=spline(A(pts),40); T=unit(np.gradient(at(P[:,0],P[:,1],off),axis=0)); c=at(P[:,0],P[:,1],off); o=unit((c-np.stack([0*P[:,0],P[:,0],k.cz(P[:,0])],1))*[1,.0,1]); s_=np.cross(T,o); R=np.stack([c+s_*wd*z for z in(-.5,0,.5)],1); Q,F=k.grid(R); F=k.orient(Q,F,V(0,P[:,0].mean(),k.cz(P[:,0].mean()))); Q,F=k.mods(Q,F,thick,.0015); k.add(mat,Q,F,w)
    if studs: [k.ball(c[i]+o[i]*(thick+.001),.006,studs,w,(1,1,1),6) for i in range(2,39,4)]
    return c,o
def cross_back(k,mat,wd=.035,off=.014,studs=None,side=1):
    """over one shoulder, down to the other hip, front and back in one belt; follows chest from above"""
    B=k.B; at=k.chart('dome'); tt=k.chart('torso'); ys=(B[4][1]+.045)/k.sf; h=(B[0][1]+.03)/k.sf; f=[]
    front=[(lerp(ys-.07,h,t),lerp(.62,-1.15,t)*side) for t in np.linspace(0,1,9)]; back=[(lerp(h,ys-.07,t),(2*PI-lerp(1.15,-.62,t)*1.0 if False else -lerp(1.15,3.9,t)*1.0)*side) for t in np.linspace(.12,1,9)]
    P=[tt(y,a,off) for y,a in front]+[tt(y,a,off) for y,a in back]; e=side; top=[at(1.02,e*(2.2),off+.004),at(1.12,e*1.5,off+.006),at(1.02,e*.95,off+.004)]; P=spline(A(P+top),110,True); T=unit(np.roll(P,-1,0)-np.roll(P,1,0)); c=np.stack([0*P[:,0],np.minimum(P[:,1],k.B[4][1]-.1),k.cz(P[:,1])],1); o=unit(P-c); s_=unit(np.cross(T,o)); R=np.stack([P-s_*wd/2,P+o*.002,P+s_*wd/2],1); m=len(P); Q=R.reshape(-1,3); F=[((i%m)*3+j,(i%m)*3+j+1,((i+1)%m)*3+j+1,((i+1)%m)*3+j) for i in range(m) for j in(0,1)]; F=k.orient(Q,F,V(0,B[2][1]+.05,k.cz(B[2][1]))); Q,F=k.mods(Q,F,.004,.0015); k.add(mat,Q,F,'skin')
    if studs: [k.ball(P[i]+o[i]*.006,.006,studs,'skin',n=6) for i in range(0,110,6)]
    return P,o
def pouch(k,y,a,mat,sc=1,off=.02,clasp='gold:c9a24a'):
    p=k.chart('torso')(y,a,off); n=unit((p-V(0,y,k.cz(y)))*[1,0,1]); rt=np.cross(V(0,1,0),n); r=[(-.045,-.055),(.045,-.055),(.05,.0),(.044,.04),(-.044,.04),(-.05,0)]; k.plate(A(r)*sc,.04*sc,mat,p,rt,(0,1,0),'torso',.009); k.plate(A([(-.047,.042),(-.047,.005),(0,-.022),(.047,.005),(.047,.042)])*sc,.046*sc,mat,p,rt,(0,1,0),'torso',.004); k.ball(p+n*.048*sc+V(0,-.012*sc,0),.007*sc,clasp,'torso',n=8)
def kasa(k,r,h,mat,y=.1,rim=None,tilt=0,sag=0,c=None,w='head'):
    """a woven straw hat"""
    pr=[(y+h*(1-t)**(1.15 if not sag else 1.6),.004+r*t,.004+r*t) for t in np.linspace(0,1,10)]; k.lathe(pr,mat,c,w,44,thick=.006); R=k.lathe([(y-.004,r,r),(y+.004,r+.004,r+.004),(y+.008,r,r)],rim or mat,c,w,44)
def cords(k,mat,r=.004):
    h=k.h; at=k.chart('head')
    for e in(-1,1): k.tube([h+V(e*.1,.09,.0),h+V(e*.092,.0,.015),h+V(e*.075,-.06,.03),h+V(e*.03,-.112,.055),h+V(0,-.122,.062)],r,mat,'head',5)
    k.tassel(h+V(0,-.128,.064),.045,mat,'head')
def menpo(k,mat,trim,teeth=True):
    y=k.h[1]; k.shell('head',y+.0,y-.112,-1.75,1.75,.007,mat,.004,.0015,34,8,0,'head',shape=lambda u,v:((1-v)*(-.022*np.exp(-((u-.5)*9)**2*3)+.012*np.exp(-((u-.5)*22)**2)),0*u),bulge=.004)
    for e in(-1,1): k.tube(k.chart('head')(y+A([-.03,-.045,-.04,-.02]),e*A([.12,.35,.62,.9]),.014),.0035,trim,'head')
    if teeth: [k.shell('head',y-.066,y-.082,z-.025,z+.025,.014,'bone:efe6d0',.003,.001,2,1,0,'head') for z in np.linspace(-.3,.3,9)]
def hood(k,mat,open_=.62,off=.03,tail=True):
    at=k.chart('head')
# ---------------------------------------------------------------- Japan
def samurai():
    k=Kit('samurai','samurai',('belt','kn1','kn2')); B=k.B; R='lacquer:7a1518'; G='gold:c89b3c'; I='silk:1c2a4a'
    k.grow(['robe'],.014,'brocade:1d2c50',[((.175,0,0),(1,.0,0)),((-.175,0,0),(-1,0,0)),((0,.90,0),(0,-1,0))],trim=G,tr=.0045,where=lambda c:abs(math.atan2(c[0],c[2]-k.cz(c[1])))>.2+.25*(c[1]<1.2) or c[1]>1.42)
    k.shell('torso',.95,.60,.42,2*PI-.42,.022,'brocade:1d2c50',.006,.002,40,6,.05,'torso'); k.tube(k.chart('torso')(np.full(30,.60),np.linspace(.42,2*PI-.42,30),.076),.005,G,'torso')
    mon(k,1.27,PI,.06,G,.024); sash(k,.985,.075,'silk:8c1c20',.03,1,.42,G,az=-.35)
    for q in 'L': sode(k,q,R,'silk:e8dcc0',5,trim=G)
    kote(k,'R',None,R,G) if 0 else None
    k.rope(neckring(k,.35,.03,.01,None),.0075,'silk:8c1c20',n=100,closed=True,turns=26)
    y=k.h[1]; at=k.chart('head'); k.shell('head',y+.088,y+.062,-3.14,3.14,.012,'silk:8c1c20',.003,.001,40,2,0,'head'); k.save()
def ronin():
    k=Kit('ronin','ninja',('belt','tails','hood','mask')); S='lacquer:23262c'; C='silk:9a2a22'; G='gold:9a7a3a'; D='iron:3a3d44'; k.cape('rag:6a221c',1.6,.92,.085,.72,1.25,.14,seed=4,clear=.06)
    k.shell('dome',.62,.02,0,2*PI,.014,S,.005,.002,48,4,0,'torso'); lames(k,'torso',1.30,.93,5,0,2*PI,.018,S,C,.008,.002)
    for i in range(7): z=(i+.5)/7*2*PI; lames(k,'torso',.92,.60,4,z-.36,z+.36,.03,S,C,.02,.022,'mean',4)
    for q in 'LR': sode(k,q,S,C,6,-.3,.85,1.15,.036,G); kote(k,q,'asa:3a2a2a',D,C); suneate(k,q,'plain:2a2522',D,C,.1,.9); lames(k,'thigh'+q,.35,.98,3,-1.2,1.2,.03,D,C,.012,.004,'thigh'+q,5); k.shell('shin'+q,-.13,.09,-1.1,1.1,.014,S,.006,.002,12,3,0,'shin'+q,bulge=.009)
    sash(k,.925,.05,'silk:5a1a18',.036,1,.4,az=.2); h=k.h
    k.lathe([(.055,.112,.135),(.09,.114,.137),(.13,.107,.128),(.17,.083,.1),(.2,.045,.055),(.208,.004,.005)],S,seg=48,thick=.005)
    for i in range(16): z=(i+.5)/16*2*PI; k.tube([h+V(math.sin(z)*x,y,math.cos(z)*d) for y,x,d in((.07,.118,.141),(.13,.112,.133),(.17,.088,.105),(.202,.045,.055),(.212,.01,.012))],.0025,G if i%4==0 else D,'head',4)
    for i in range(4): t=i/4; k.lathe([(.06-i*.034,.116+i*.02,.138+i*.017),(.02-i*.034,.138+i*.021,.158+i*.018)],S,seg=36,a0=.95,a1=2*PI-.95,thick=.004); k.lathe([(.024-i*.034,.1415+i*.021,.1615+i*.018),(.018-i*.034,.1425+i*.021,.1625+i*.018)],C,seg=36,a0=.95,a1=2*PI-.95,thick=.003)
    k.lathe([(.066,.115,.138),(.058,.127,.172),(.052,.13,.19)],S,seg=26,a0=-.95,a1=.95,thick=.004); k.lathe([(.054,.1305,.191),(.05,.1315,.1925)],G,seg=26,a0=-.95,a1=.95,thick=.004)
    for e in(-1,1): k.plate([(0,0),(.012,.02),(.05,.075),(.062,.15),(.05,.21),(.044,.15),(.03,.085),(-.004,.03)] if e>0 else [(-x,y) for x,y in[(0,0),(.012,.02),(.05,.075),(.062,.15),(.05,.21),(.044,.15),(.03,.085),(-.004,.03)]],.004,'gold:d0a544',h+V(e*.012,.09,.142),(1,0,0),(0,1,-.12),'head',.0012)
    k.ball(h+V(0,.1,.145),.02,'gold:d0a544','head',(1,1,.5),12); menpo(k,'lacquer:4a1214','bone:cfc6b0'); [k.lathe([(-.085-i*.03,.075+i*.012,.088+i*.012,.0),(-.12-i*.03,.088+i*.013,.104+i*.013,.0)],S,seg=36,thick=.004,w={'chest':.6,'head':.4}) for i in range(3)]; k.lathe([(-.06,.07,.08,-.0),(-.16,.085,.09,-.005)],'plain:1c1816',seg=26,w={'chest':.6,'head':.4}); cords(k,C,.0045)
    k.save()
def master():
    k=Kit('master','master'); G='gold:b8903c'; N='plain:27324a'
    k.grow(['robe'],.014,'asa:2c3a58',[((0,.93,0),(0,-1,0))],where=lambda c:abs(math.atan2(c[0],c[2]-k.cz(c[1])))>.24 or c[1]>1.42 or abs(c[0])>.2)
    k.shell('torso',.97,.55,.34,2*PI-.34,.02,'asa:2c3a58',.006,.002,44,7,.045,'torso')
    for e in(-1,1): k.shell('torso',1.29,.55,e*.20,e*.34,.034,'silk:d8cfb8',.006,.002,3,14,.03,'torso')
    mon(k,1.28,PI,.045,'silk:e6dec8',.022,petals=6); [mon(k,1.24,e*.62,.022,'silk:e6dec8',.024,petals=6) for e in(-1,1)]
    p=k.chart('torso')(.98,0,.045); k.tube([k.chart('torso')(.985,-.27,.045),p+V(0,-.02,.012),k.chart('torso')(.985,.27,.045)],.005,'silk:efe6d0','torso'); k.tassel(p+V(-.012,-.035,.02),.07,'silk:efe6d0','torso'); k.tassel(p+V(.014,-.04,.02),.07,'silk:efe6d0','torso')
    beads(k,np.r_[neckring(k,-.05,.034,0,0),neckring(k,-.05,.034,0,0)[:1]],.0125,['wood:5a2f1a']*8+['jade:4f8a68'])
    kasa(k,.21,.12,'straw:c3a765',0,'wood:6a4a28',c=k.chart('torso')(1.2,PI,.06),w='chest') if False else None
    c=k.chart('torso')(1.2,PI,.05); P=[(0,.20),(.0,.2)]; R=[]
    for i,t in enumerate(np.linspace(0,1,9)): R.append([c+V(math.sin(a)*.215*t,math.cos(a)*.215*t,-.09*(1-t)) for a in np.linspace(0,2*PI,40,endpoint=False)])
    Q,F=k.grid(A(R),True); F=k.orient(Q,F,c+V(0,0,.3)); Q,F=k.mods(Q,F,.006,.002); k.add('straw:c3a765',Q,F,'chest'); k.tube(A(R[-1])[::2],.005,'wood:6a4a28','chest',closed=True); k.save()
def _lady(kind,main,trim,obi,flower,shawl=None,bow=True):
    k=Kit(kind,'lady'); y0=k.b.p['belt']['p'][:,1]; yc=(y0.min()+y0.max())/2/k.sf; hh=y0.max()-y0.min(); h=k.h
    sash(k,yc,hh*1.35,obi,.012,0); k.tube(k.chart('torso')(np.full(30,yc),np.linspace(0,2*PI,30,endpoint=False),.026),.006,trim,'torso',closed=True); k.shell('torso',yc+hh*.98,yc+hh*.6,0,2*PI,.01,trim,.005,.0015,40,2,0,'torso'); buckle(k,yc,0,.014,'gold:d6ae55',.03,jewel='jade:b8323c')
    if bow:
        c=k.chart('torso')(yc+.02,PI,.016)
        for e in(-1,1): Q=[]; [Q.append([c+V(e*x,yy*(1 if x>.02 else .5),-.012-.05*math.sin(min(1,x/.15)*PI)*(1-abs(yy)/.13)) for x in(0,.05,.1,.15,.17)]) for yy in(-.085,-.04,0,.04,.085)]; Q,F=k.grid(A(Q)); F=k.orient(Q,F,c+V(0,0,.2)); Q,F=k.mods(Q,F,.014,.005,1); k.add(obi,Q,F,'torso'); drape(k,c+V(e*.035,-.02,-.02),(e*.12,0,.02),.42,.11,obi)
        k.ball(c+V(0,0,-.035),.04,obi,'torso',(.9,1.15,.8),12); k.tube([c+V(-.03,.045,-.05),c+V(0,.05,-.085),c+V(.03,.045,-.05)],.006,trim,'torso')
    # long sleeves, hanging from the elbows
    for q,e in(('L',1),('R',-1)):
        el=k.B[IX['fore'+q]]; R=[]
        for t in np.linspace(0,1,6): c=el+V(e*.012,-.01,-.055+.17*t); R.append([c+V(e*x,yy,0) for x,yy in((.034,.03),(.042,-.10),(.03,-.34),(0,-.355),(-.022,-.34),(-.03,-.10),(-.03,.03))])
        Q,F=k.grid(A(R)); F=k.orient(Q,F,A(R).reshape(-1,3).mean(0)); Q,F=k.mods(Q,F,.004,.001,1); k.add(main,Q,F,'arm'+q)
        wr=k.B[IX['hand'+q]]; k.tube([el+(wr-el)*t for t in(-.12,.15,.45,.75,.93)],lambda t:.047-.006*t,main,'fore'+q,14,14); k.tube([el+(wr-el)*t for t in(.88,.92,.955)],lambda t:.0425,trim,'fore'+q,14,6)
    hc=h+V(0,.12,-.075)
    for i,(x,y,z,c) in enumerate(flower): 
        p=h+V(x,y,z); o=unit(V(x,y-.03,z)); rt=unit(np.cross(V(0,1,0),o)); up=np.cross(o,rt)
        for j in range(5): a=j/5*2*PI+i; q=p+(math.cos(a)*rt+math.sin(a)*up)*.013; k.ball(q,.0125,c,'head',(1,1,1),6)
        k.ball(p+o*.009,.007,'gold:e0b850','head',n=6)
    for i in range(5): p=h+V(-.088,.075-.004*i,-.0+.011*i-.02); [k.ball(p+V(-.004*j*.3,-.014*j,0),.0055,'silk:f2c8d0' if (i+j)%2 else 'silk:ffffff','head',n=6) for j in range(6)]
    k.tube([hc+V(-.09,-.02,.0),hc+V(.1,.035,-.01)],.0028,'gold:d6ae55','head',6); k.ball(hc+V(.102,.036,-.01),.011,'jade:b8323c','head')
    if shawl:
        k.mantle(.95,.12,.55,2*PI-.55,.016,shawl,.007,0,front=0); 
    return k
def lady1(): _lady('lady1','bloom:9a3148','silk:e9d9a8','brocade:c9a04c',[(.08,.10,.02,'silk:e8a3b4'),(.092,.075,-.012,'silk:f4e6e6'),(.07,.125,-.004,'silk:c8455c')]).save()
def lady2(): _lady('lady2','bloom:3a5c8c','silk:c9483c','brocade:8a2c34',[(.08,.10,.02,'silk:9ec4e8'),(.092,.075,-.012,'silk:f2f4f8')],'silk:e4e9f0').save()
def lady3():
    k=_lady('lady3','stripe:5a4a80','silk:e9c46a','brocade:2c5a4c',[(.082,.09,.01,'silk:b79ae0')],None,False); h=k.h; k.shell('torso',1.0,.92,-.0,2*PI,.02,'brocade:2c5a4c',.01,.003,40,2,0,'torso')
    c=h+V(.0,.0,.0); k.save()
def lady4(): _lady('lady4','asa:3f6a4c','silk:e8d2a0','brocade:a0562c',[(.08,.10,.02,'silk:f0b45a'),(.09,.072,-.012,'silk:e06a3a')],'fur:8a6a4a').save()
def _man(kind,coat,trim,back=None,hat=None,scarf=None,open_=.26):
    k=Kit(kind,'man'); k.grow(['robe'],.013,coat,[((0,.95,0),(0,-1,0))],where=lambda c:abs(math.atan2(c[0],c[2]-k.cz(c[1])))>open_ or c[1]>1.42 or abs(c[0])>.2); k.shell('torso',.99,.62,open_+.08,2*PI-open_-.08,.02,coat,.006,.002,44,6,.035,'torso')
    for e in(-1,1): k.shell('torso',1.29,.62,e*(open_-.03),e*(open_+.1),.032,trim,.006,.002,3,13,.02,'torso')
    if back: mon(k,1.26,PI,.075,back,.022,petals=4)
    if hat=='kasa': kasa(k,.25,.13,'straw:c9ad6a',.075,'wood:7a5a30'); cords(k,'plain:3a2a20',.003)
    if hat=='band': y=k.h[1]; 
    if scarf: scarf_(k,scarf)
    return k
def scarf_(k,mat,y=None,r=.026,tails=0,w='chest',R=(.088,.088)):
    c=k.neck; n=40
    for j,(dy,s_) in enumerate(((-.012,1.12),(.02,.98))): z=np.linspace(0,2*PI,14,endpoint=False); k.tube([c+V(math.sin(a)*R[0]*s_,dy+.012*math.sin(a*2+j*2)-.02*math.cos(a)*(1-j),math.cos(a)*R[1]*s_+.006) for a in z],lambda t:r*(1+.13*math.sin(t*40+j)),mat,w,9,56,True,1.0)
    for i in range(tails): drape(k,c+V(.05-.06*i,-.0,-.1),(.25-.5*i,.15,-.5),.62-.1*i,.10,mat+'~',bone='chest',seed=i)
def man1(): _man('man1','stripe:2c4460','plain:1a2230','silk:d8d2c2','kasa').save()
def man2():
    k=_man('man2','check:8a6a34','plain:3a2c18',None,None,'plain:4a5a3c'); c=k.chart('torso')(1.2,PI,.03)
    k.plate([(-.15,-.24),(.15,-.24),(.16,.18),(.12,.22),(-.12,.22),(-.16,.18)],.16,'wood:7a5430',c,(-1,0,0),(0,1,0),'chest',.01); [k.plate([(-.17,y),(.17,y),(.17,y+.03),(-.17,y+.03)],.172,'leather:3a2415',c,(-1,0,0),(0,1,0),'chest',.003) for y in(-.17,.1)]
    k.rope([c+V(-.17,.25,-.08),c+V(0,.26,-.08),c+V(.17,.25,-.08)],.022,'plain:9a3a2c','chest',turns=5); [cross_back_half(k,e) for e in(-1,1)]; k.save()
def cross_back_half(k,e,mat='leather:3a2415',wd=.03):
    at=k.chart('dome'); P=spline(A([at(.0,e*2.55,.02),at(.55,e*2.35,.02),at(1.0,e*1.75,.022),at(.75,e*.8,.02),at(.2,e*.62,.018),at(-.35,e*.75,.018),at(-.55,e*1.2,.018)]),44); c=V(0,1.15,k.cz(1.15)); T=unit(np.gradient(P,axis=0)); o=unit(P-c); s_=unit(np.cross(T,o)); Q,F=k.grid(np.stack([P-s_*wd/2,P+o*.002,P+s_*wd/2],1)); F=k.orient(Q,F,c); Q,F=k.mods(Q,F,.005,.0015); k.add(mat,Q,F,'skin')
def man3(): k=_man('man3','brocade:3a2a4a','gold:a88438','gold:b8923c'); buckle(k,.985,0,.02,'gold:c9a24a',.045); k.save()
def man4(): k=_man('man4','asa:6a3a2c','plain:2a1814',None,'kasa','plain:b8a888'); k.save()
def smith():
    k=Kit('smith','man'); L='leather:4a2a18'; k.shell('torso',1.33,.94,-.78,.78,.02,L,.007,.0025,16,8,0,'torso',shape=lambda u,v:(0*u,(1-v)*(.5-u)*.55)); k.tube(k.chart('torso')(np.full(12,1.33),np.linspace(-.5,.5,12),.026),.005,'leather:2a170d','torso')
    [cross_back_half(k,e,'leather:2a170d') for e in(-1,1)]; sash(k,.965,.05,'leather:2a170d',.03); buckle(k,.965,.0,.022,'iron:8a8d92',.04,True)
    for a,m in((-1.1,'iron:777b82'),(-1.45,'iron:8a8d92')): p=k.chart('torso')(.95,a,.045); k.tube([p,p+V(0,-.2,0)],.009,'wood:6a4526','hips',8); k.plate([(-.045,-.018),(.045,-.018),(.045,.018),(-.045,.018)],.035,m,p+V(0,.015,0),(0,0,1),(0,1,0),'hips',.005)
    pouch(k,.9,1.2,L,1.1,.035,'iron:9a9da2')
    for q in 'LR': k.shell('fore'+q,.25,1.0,0,2*PI,.01,L,.005,.0015,18,5,.006,'fore'+q); [k.tube(k.chart('fore'+q)(np.full(14,t),np.linspace(0,2*PI,14,endpoint=False),.017),.004,'leather:2a170d','fore'+q,closed=True) for t in(.32,.6,.9)]
    y=k.h[1]; k.save()
def armourer():
    k=Kit('armourer','manb'); R='lacquer:8a2420'; C='silk:e6d9b8'; sode(k,'L',R,C,5,trim='gold:c89b3c'); 
    P,o=cross_back(k,'leather:33200f',.04,.016,'gold:c9a24a',-1); sash(k,.96,.055,'leather:33200f',.03); buckle(k,.96,0,.024,'gold:c9a24a',.04); pouch(k,.9,-1.1,'leather:5a3418',1,.036); lames(k,'torso',.9,.66,3,1.0,1.75,.04,R,C,.018,.018,'mean',4); scarf_(k,'plain:c9b27a',r=.02); k.save()
def butcher():
    k=Kit('butcher','man'); k.shell('torso',1.30,.94,-.7,.7,.02,'plain:b8b0a0',.006,.002,16,8,0,'torso',shape=lambda u,v:(0*u,(1-v)*(.5-u)*.5)); [cross_back_half(k,e,'plain:8a2a24',.026) for e in(-1,1)]; sash(k,.965,.06,'plain:8a2a24',.028,1,.3,az=.5)
    p=k.chart('torso')(.93,-1.25,.05); k.plate([(-.05,-.16),(.05,-.16),(.055,.05),(-.055,.05)],.022,'leather:4a2a18',p,(0,0,1),(0,1,0),'hips',.004); k.plate([(-.012,.04),(.012,.04),(.014,.15),(-.014,.15)],.02,'wood:4a2f1a',p,(0,0,1),(0,1,0),'hips',.005); [k.ball(p+V(-.024,y,0),.004,'gold:c9a24a','hips',n=6) for y in(.07,.1,.13)]
    scarf_(k,'check:3a5a8a',r=.02); k.rope(k.chart('head')(np.full(24,k.h[1]+.115),np.linspace(0,2*PI,24,endpoint=False),.017),.016,'plain:e8e2d4','head',closed=True,turns=9); k.ball(k.h+V(.05,.13,.105),.022,'plain:e8e2d4','head'); k.save()
def doctor():
    k=Kit('doctor','master'); C='brocade:2f5a48'; k.grow(['robe'],.014,C,[((0,.95,0),(0,-1,0)),((.185,0,0),(1,0,0)),((-.185,0,0),(-1,0,0))],trim='gold:b8953c',tr=.004,where=lambda c:abs(math.atan2(c[0],c[2]-k.cz(c[1])))>.3 or c[1]>1.42); k.shell('torso',.98,.5,.42,2*PI-.42,.022,C,.006,.002,40,7,.05,'torso'); k.tube(k.chart('torso')(np.full(30,.5),np.linspace(.42,2*PI-.42,30),.076),.005,'gold:b8953c','torso')
    P,o=cross_back(k,'leather:5a3a20',.03,.026,None,1); p=k.chart('torso')(.80,-1.45,.05); k.plate([(-.1,-.1),(.1,-.1),(.1,.1),(-.1,.1)],.1,'wood:6a3a1e',p,(0,0,1),(0,1,0),'hips',.006); [k.plate([(-.09,y),(.09,y),(.09,y+.05),(-.09,y+.05)],.106,'wood:8a5228',p,(0,0,1),(0,1,0),'hips',.004) for y in(-.088,-.028,.034)]; [k.ball(p+V(-.11,y,0),.007,'gold:c9a24a','hips',n=8) for y in(-.063,-.003,.059)]
    h=k.h; e=k.b.p['eyel']['p'].mean(0); f=k.b.p['eyer']['p'].mean(0)
    for c in(e,f): k.tube([c+V(math.cos(a)*.0215,math.sin(a)*.0195-.002,.021) for a in np.linspace(0,2*PI,18,endpoint=False)],.0016,'gold:c9a24a','head',6,40,True)
    a,b=(e,f) if e[0]>0 else (f,e); k.tube([a+V(-.021,.002,.021),V(0,a[1]+.006,a[2]+.027),b+V(.021,.002,.021)],.0015,'gold:c9a24a','head',6); [k.tube([c+V(s_*.021,.004,.021),c+V(s_*.043,.006,-.02),c+V(s_*.047,.0,-.075)],.0014,'gold:c9a24a','head',6) for c,s_ in((a,1),(b,-1))]
    beads(k,np.r_[neckring(k,-.0,.03,0,0),neckring(k,0,.03,0,0)[:1]],.0095,['jade:5f9a78']*6+['gold:c9a24a']); [gourd(k,.88,1.25)]; k.save()
def gourd(k,y,a):
    p=k.chart('torso')(y,a,.05); k.lathe([(.045,.006,.006),(.04,.012,.012),(.03,.02,.02),(.012,.026,.026),(-.004,.018,.018),(-.02,.03,.03),(-.045,.038,.038),(-.068,.028,.028),(-.076,.002,.002)],'wood:b0702c',p,'hips',18); k.tube([p+V(0,.06,-.01),p+V(0,-.004,.02)],.004,'silk:b02a24','hips'); k.tassel(p+V(.0,-.0,.034),.05,'silk:b02a24','hips')
def ninja(kind='ninja',C='plain:1b1d26',S='silk:7a1a1c',P='iron:4a4e58',drop=()):
    k=Kit(kind,'ninja',('belt','tails')); L='leather:241c18'; ch=k.chart('torso')
    k.shell('torso',1.32,1.03,-.95,.95,.012,'mail:7a7e88',.003,0,22,8,0,'torso'); k.grow(['top'],.016,C,[((.2,0,0),(1,0,0)),((-.2,0,0),(-1,0,0)),((0,1.02,0),(0,-1,0))],trim=S,tr=.004,where=lambda c:abs(math.atan2(c[0],c[2]-k.cz(c[1])))>.18+max(0,(c[1]-1.12))*1.6 or c[2]<0)
    for i in range(4): z=(i+.5)/4*2*PI; k.shell('torso',.96,.66,z-.6,z+.6,.024,C,.005,.002,12,6,.03,'mean',shape=lambda u,v:(-.03*np.cos((u-.5)*PI)*v,0*u))
    sash(k,.975,.085,S,.026,1,.5,az=1.3); [cross_back(k,L,.03,.024,None,e) for e in(1,-1)]
    scarf_(k,S,r=.03,tails=2,R=(.094,.1))
    for q in 'LR': kote(k,q,None,P,L,.08,.95); k.shell('arm'+q,-.12,.32,-1.1,1.1,.018,P,.005,.002,12,4,.012,'arm'+q,bulge=.006); suneate(k,q,None,P,L); k.shell('shin'+q,-.14,.09,-1.1,1.1,.01,P,.005,.002,12,3,0,'shin'+q,bulge=.008)
    for a in(.35,.62): pouch(k,.92,a,L,.62,.04,'iron:8a8d92')
    for i in range(3): p=ch(1.13-i*.05,-.28-i*.14,.035); k.plate([(0,.03),(.007,.0),(.004,-.004),(.004,-.03),(-.004,-.03),(-.004,-.004),(-.007,0)],.004,'iron:9a9ea8',p,(1,0,.3),(.25,1,0),'torso',.001)
    y=k.h[1]; k.shell('head',y+.095,y+.055,-1.0,1.0,.02,P,.005,.002,18,3,0,'head'); k.shell('head',y+.09,y+.06,-3.14,3.14,.014,S,.003,.001,40,2,0,'head'); mon3(k,y+.075,P)
    p=k.h+V(0,.075,-.13); [drape(k,p,(.3*e,0,-.3),.3,.035,S+'~',bone='head',seed=3+e) for e in(-1,1)]; backsword(k,L,S)
    return k
def mon3(k,y,mat):
    p=k.chart('head')(y,0,.026); [k.ball(p+V(math.sin(a)*.012,math.cos(a)*.009,0),.0045,'gold:c9a24a','head',n=6) for a in(0,2.1,4.2)]
def backsword(k,mat,wrap,s_=1,off=.045):
    c=k.chart('torso')(1.2,PI,off); d=unit(V(-.62*s_,1,-.06)); k.tube([c-d*.42,c+d*.18],.017,mat,'chest',10); k.tube([c+d*.2,c+d*.42],.0145,wrap,'chest',10); k.plate([(-.036,-.036),(.036,-.036),(.036,.036),(-.036,.036)],.007,'gold:9a7a3a',c+d*.19,np.cross(d,V(0,0,1)),V(0,0,1),'chest',.002); [k.tube([c+d*(.22+i*.032)+V(0,0,-.016),c+d*(.235+i*.032)+V(0,0,-.016)],.005,'bone:d8d0be','chest',4) for i in range(6)]; k.ball(c+d*.425,.017,'gold:9a7a3a','chest')
def shadow():
    k=ninja('shadow','plain:2c1c48','silk:c03a5a','iron:3a3448'); menpo(k,'lacquer:181420','gold:c9a24a',True); h=k.h
    for e in(-1,1): k.tube([h+V(e*.05,.1,.108),h+V(e*.075,.145,.12),h+V(e*.085,.19,.105)],lambda t:.013*(1-t)+.002,'gold:c9a24a','head',8)
    backsword(k,'leather:241c18','silk:c03a5a',-1,.06); k.save()
def ninja_(): ninja().save()
def _oni(kind,hair,fur,metal,bead,paper=True):
    k=Kit(kind,'oni'); h=k.h; at=k.chart('torso'); y=k.b.p['belt']['p'][:,1].mean()/k.sf; r=np.full(30,y); z=np.linspace(0,2*PI,30,endpoint=False)
    k.rope(at(r-.012*np.cos(z),z,.035),.034,'straw:d6c49a','torso',closed=True,turns=18)
    if paper:
        for a in(-1.0,-.35,.35,1.0,2.4,3.9): p=at(y-.03,a,.07); o=unit((p-V(0,y,k.cz(y)))*[1,0,1]); rt=np.cross(V(0,1,0),o); [k.plate([(-.026,-.055),(.026,-.055),(.026,.0),(-.026,.0)],.002,'silk:f6f2e6',p+rt*(.02*(j%2*2-1))+V(0,-.045*j,0)+o*.012*j,rt,V(0,1,0)-o*.2,'hips',.0004) for j in range(4)]
    beads(k,np.r_[neckring(k,-.12,.035,0,0),neckring(k,-.12,.035,0,0)[:1]],.034,bead)
    for q in 'LR':
        k.shell('fore'+q,.2,.95,0,2*PI,.012,metal,.009,.003,22,3,.004,'fore'+q); [k.shell('fore'+q,t,t+.07,0,2*PI,.02,'gold:c99a3a',.006,.002,22,1,0,'fore'+q) for t in(.2,.88)]
        for a in(-.9,0,.9):
            for t in(.42,.68): p=k.chart('fore'+q)(t,a,.02); c=k.mid('fore'+q); o=unit(p-lerp(k.B[IX['fore'+q]],k.B[IX['hand'+q]],t)); k.tube([p,p+o*.045],lambda t:.012*(1-t)+.001,'iron:c0c4ca','fore'+q,8,4)
        k.shell('shin'+q,.62,.9,0,2*PI,.012,metal,.009,.003,22,2,0,'shin'+q); k.shell('shin'+q,.72,.80,0,2*PI,.02,'gold:c99a3a',.006,.002,22,1,0,'shin'+q)
    return k
def oni():
    k=_oni('oni',0,0,'lacquer:1c1a1e',['bone:e6dcc0','bone:e6dcc0','wood:4a1a14'])
    for q in 'LR': k.shell('arm'+q,-.35,.12,-1.35,1.35,.03,'lacquer:1c1a1e',.009,.003,16,5,.02,'arm'+q,bulge=.02); lames(k,'arm'+q,.05,.5,3,-1.2,1.2,.036,'lacquer:7a1a14','gold:c99a3a',.014,.008,'arm'+q,5); [k.tube([p,p+unit(p-k.B[IX['arm'+q]]+V(0,.05,0))*.09],lambda t:.02*(1-t)+.001,'bone:e6dcc0','arm'+q,9,5) for p in k.chart('arm'+q)(A([-.18,-.12,-.12]),A([0,-.7,.7]),.05)]
    k.save()
def blueoni():
    k=_oni('blueoni',0,0,'iron:5a5e66',['bone:d8d0b8'],False); k.mantle(.95,-.15,-.5,3.7,.02,'fur:c8ccd2',.035,.25,flare=.03,nv=8); at=k.chart('torso')
    P,o=cross_back(k,'leather:2e2018',.06,.026,'iron:9a9ea6',-1)
    for q in 'LR':
        p=k.chart('fore'+q)(.95,PI*.0,.03); d=V(0,-1,0)
        for i in range(5): c=p+d*(.03+i*.045); u=V(1,0,0) if i%2 else V(0,0,1); k.tube([c+(math.cos(a)*u*.017+math.sin(a)*d*.03) for a in np.linspace(0,2*PI,12,endpoint=False)],.006,'iron:8a8e96','fore'+q,6,20,True)
    k.save()
# ---------------------------------------------------------------- far countries
def viking():
    k=Kit('viking','viking',('belt','fur','brac')); G='gold:b58a3c'; L='leather:3c2414'; at=k.chart('torso'); k.cape('wool:7a2420',1.4,1.0,.05,.75,1.3,.06,seed=2,trim='brocade:c9a24a',clear=.035)
    k.shell('torso',1.27,.98,0,2*PI,.014,L,.004,.001,40,4,0,'torso')
    for r_ in range(6):
        y=1.27-r_*.05
        for i in range(26): a=(i+.5*(r_%2))/26*2*PI; k.shell('torso',y,y-.062,a-.115,a+.115,.02+.003*(r_%2),'iron:7c828a' if (i+r_)%7 else 'gold:9a7a3a',.003,.001,2,2,.004,'torso')
    sash(k,.965,.06,L,.03); buckle(k,.965,0,.034,G,.042,jewel='jade:8a2a20'); pouch(k,.88,-.75,'leather:5a3820',.9,.04,G); [k.tube([at(.95,a,.045),at(.95,a,.05)+V(0,-.17,0)],.008,'leather:2a180c','hips') for a in(.5,.75)]; [k.tassel(at(.95,a,.05)+V(0,-.16,0),.05,G,'hips') for a in(.5,.75)]
    k.mantle(1.02,.38,.42,2*PI-.42,.03,'fur:6a5238',.04,.18,flare=.035,nv=7)
    fur(k,'fur:7a6246',.38,1.0,.5,2*PI-.5,.06,150)
    for e in(-1,1): p=k.chart('dome')(.42,e*.42,.085); d=k.neck; k.ball(p,.026,G,'chest',(1,1,.5),12); k.tube([p+V(math.cos(a)*.03,math.sin(a)*.03,.004) for a in np.linspace(0,2*PI,14,endpoint=False)],.005,G,'chest',closed=True)
    p,q=[k.chart('dome')(.42,e*.42,.09) for e in(-1,1)]; k.rope([p,(p+q)/2+V(0,-.035,.012),q],.006,G,'chest',turns=12)
    for q_ in 'LR': k.shell('fore'+q_,.15,.95,0,2*PI,.01,L,.006,.002,20,4,0,'fore'+q_); [k.shell('fore'+q_,t,t+.09,0,2*PI,.017,G,.005,.0015,20,1,0,'fore'+q_) for t in(.18,.5,.82)]; k.rope(k.chart('arm'+q_)(np.full(16,.62),np.linspace(0,2*PI,16,endpoint=False),.016),.009,G,'arm'+q_,closed=True,turns=9); boots(k,q_,'leather:4a2e1a','fur:6a5238',L)
    h=k.h; S='iron:8d949c'; k.lathe([(.075,.107,.136,.008),(.11,.107,.135,.008),(.145,.098,.122,.006),(.18,.075,.094,.004),(.205,.04,.05,.002),(.214,.003,.003,.002)],S,seg=48,thick=.005); k.lathe([(.072,.113,.142,.008),(.1,.113,.142,.008)],G,seg=48,thick=.005,bevel=.002)
    for ax in(0,1): k.tube([h+(V(0,y,z) if ax else V(z,y,.006)) for y,z in((.09,-.137 if ax else -.111),(.145,-.12 if ax else -.102),(.19,-.084 if ax else -.07),(.219,0),(.19,.092 if ax else .07),(.145,.132 if ax else .102),(.09,.15 if ax else .111))],.0075,G,'head',6,30,flat=.7)
    k.plate([(-.012,.045),(.012,.045),(.015,-.03),(.01,-.042),(-.01,-.042),(-.015,-.03)],.007,G,h+V(0,.05,.143),(1,0,0),(0,1,.05),'head',.002)
    for e in(-1,1): # spectacle guard
        c=h+V(e*.036,.052,.133); k.tube([c+V(math.cos(a)*.036,math.sin(a)*.027-.002,.004-.014*(1+math.cos(a)*e)) for a in np.linspace(0,2*PI,16,endpoint=False)],.0075,S,'head',6,32,True,.6)
    k.lathe([(.075,.112,.14,.008),(-.01,.116,.135,-.004),(-.09,.13,.14,-.012)],'mail:8a9098',seg=30,a0=1.2,a1=2*PI-1.2,thick=.004); k.save()
def fur(k,mat,e0,e1,a0,a1,off,n,seed=5,L=.075,ch='dome',w='skin',r=.013):
    """locks of fur lying over a pelt"""
    g=np.random.default_rng(seed); at=k.chart(ch); E=lerp(e0-.08,e1,g.random(n)**1.0); Z=lerp(a0,a1,g.random(n))
    for e,a in zip(E,Z): p=at(e,a,off); q=at(e-.35*(.6+.5*g.random()),a+g.normal()*.08,off+.012+.01*g.random()); d=unit(q-p); l=L*(.7+.6*g.random()); o=unit(p-k.neck+V(0,.12,0)); k.tube([p-o*.012,p+d*l*.5+o*.01,p+d*l],lambda t:r*(1-t)**.7+.0008,mat,w,5,4)
def boots(k,q,mat,cuff,strap,t0=.12,t1=1.0,off=.014):
    k.shell('shin'+q,t0,t1,0,2*PI,off,mat,.005,.0015,22,7,0,'shin'+q); at=k.chart('shin'+q)
    if cuff: k.shell('shin'+q,t0-.05,t0+.13,0,2*PI,off+.01,cuff,.016 if 'fur' in cuff else .006,.004,22,3,.01,'shin'+q)
    if strap: [k.tube([at(t+.012*math.sin(a*2),a,off+.008) for i,a in enumerate(np.linspace(0,2*PI,12,endpoint=False))],.0055,strap,'shin'+q,5,24,True) for t in(.35,.58,.8)]
def musketeer():
    k=Kit('musketeer','musket',('belt',)); G='gold:d2a84a'; Bl='velvet:20408c'; at=k.chart('torso'); dm=k.chart('dome'); k.cape(Bl,1.4,.74,.045,.78,1.25,0,trim=G,seed=3,clear=.03)
    k.shell('dome',1.12,.62,.12,2*PI-.12,.018,'lace:f6f1e4',.005,.0015,60,5,.012,'chest',shape=lambda u,v:(-.045*abs(np.sin(u*2*PI*7))*v,0*u))
    P,o=cross_back(k,'leather:6a4224',.075,.022,None,1); [k.tube(P[::4]+s_*unit(np.cross(unit(np.roll(P,-1,0)-np.roll(P,1,0)),o))[::4]*.036+o[::4]*.008,.004,G,'skin',5,110,True) for s_ in(-1,1)]; [k.ball(P[i]+o[i]*.008,.011,G,'skin',(1,1,.7),8) for i in range(0,110,7)]
    k.shell('torso',.985,.945,0,2*PI,.022,'leather:3a2212',.006,.002,40,2,0,'torso'); buckle(k,.965,0,.026,G,.034,True); [k.tube(at(A([1.36,1.25,1.1,1.0]),A([a*.8,a,a,a]),.012),.004,G,'torso') for a in(-.5,.5)]; [k.ball(at(1.32-.05*i,0,.014),.0065,G,'torso',n=8) for i in range(7)]
    for q in 'LR':
        k.shell('fore'+q,.55,1.08,0,2*PI,.014,'lace:f6f1e4',.005,.0015,24,4,.026,'fore'+q,shape=lambda u,v:(.03*abs(np.sin(u*2*PI*6))*v,0*u)); k.shell('fore'+q,.5,.6,0,2*PI,.02,G,.004,.0015,20,1,0,'fore'+q)
        k.shell('arm'+q,-.18,.1,-1.5,1.5,.02,Bl,.008,.003,16,4,.016,'arm'+q,bulge=.01); k.tube(k.chart('arm'+q)(np.full(12,.1),np.linspace(-1.5,1.5,12),.04),.005,G,'arm'+q)
        k.shell('shin'+q,.02,.24,0,2*PI,.05,'leather:4a2c18',.007,.002,26,4,-.03,'shin'+q); k.shell('shin'+q,.3,1.02,0,2*PI,.012,'leather:4a2c18',.005,.0015,22,6,0,'shin'+q); k.shell('shin'+q,.02,.05,0,2*PI,.053,G,.005,.0015,26,1,0,'shin'+q)
    h=k.h; H='velvet:15182a'; wob=lambda a,i:(1,(.05*np.maximum(0,np.sin(a))**2-.012*np.cos(a))*(i>=1)*(i/4)); k.lathe([(.093,.105,.132),(.088,.14,.17),(.086,.17,.2),(.09,.2,.232),(.096,.22,.25)],H,seg=56,wob=wob,thick=.005); k.lathe([(.088,.103,.13),(.15,.098,.122),(.19,.09,.112),(.205,.06,.075),(.206,.002,.002)],H,seg=48); k.lathe([(.096,.108,.135),(.122,.105,.131)],'gold:d2a84a',seg=48,thick=.004)
    feather(k,h+V(.1,.12,.03),[V(.12,.19,-.0),V(.13,.25,-.09),V(.1,.24,-.19),V(.06,.17,-.27)],'silk:f4efe2',.055); feather(k,h+V(.1,.12,.02),[V(.125,.17,-.03),V(.14,.2,-.11),V(.13,.17,-.2)],'silk:b02a30',.042); k.ball(h+V(.106,.118,.03),.017,G,'head',(.6,1,1),10); k.save()
def feather(k,p,Q,mat,wd):
    P=spline(A([p]+[k.h+q for q in Q]),26); k.tube(P,lambda t:.003*(1-t)+.0006,mat,'head',4); T=unit(np.gradient(P,axis=0)); g=np.random.default_rng(3)
    for i in range(2,26):
        t=i/25; w=wd*math.sin(PI*min(1,t*.9+.12))**.6
        for e in(-1,1): s_=unit(np.cross(T[i],V(0,0,1) if abs(T[i][2])<.9 else V(1,0,0)))*e; d=unit(s_+T[i]*.7+V(0,-.25,0)); q=P[i]; n=np.cross(d,T[i]); n=unit(n); Qd=A([q-T[i]*.008,q+T[i]*.008,q+d*w*.6+T[i]*.007+V(0,-.004,0),q+d*w+V(0,-.012-.01*g.random(),0),q+d*w*.6-T[i]*.007]); k.add(mat,Qd,[(0,1,2,3,4)],'head')
def spaniard():
    k=Kit('spaniard','spain',('tasset','belt','collar')); S='steel:c2c8d0'; G='gold:c99a3c'; R='silk:9a1c1c'; h=k.h; at=k.chart('torso'); c=k.neck
    for j in range(2): # ruff
        n=132; z=np.linspace(0,2*PI,n,endpoint=False); R_=[[c+V(math.sin(a)*r,.012+j*.018+.013*math.sin(a*22+j*PI)*u+(.012*u if 1 else 0)-.02*math.cos(a)*u,math.cos(a)*r+.006) for a in z] for u,r in((0,.07),(.6,.105),(1,.135))]; Q,F=k.grid(A(R_),True); k.add('lace:f8f4ea',Q,F,'chest')
    k.shell('torso',1.0,.93,0,2*PI,.016,S,.006,.002,48,3,.03,'torso')
    [k.tube(at(np.full(30,y),np.linspace(0,2*PI,30,endpoint=False),o),.0045,G,'torso',closed=True) for y,o in((1.0,.024),(.93,.05))]; [k.shell('torso',1.31,1.01,a-.045,a+.045,.004,G,.002,.0008,3,8,0,'torso') for a in(0,-.55,.55,PI,PI-.55,PI+.55)]
    for a in(-.55,.55): lames(k,'torso',.93,.72,4,a-.42,a+.42,.05,S,None,.012,.012,'mean'); [k.tube(at(np.full(8,.93-.0525*i-.04),np.linspace(a-.4,a+.4,8),.068+.0045*i),.003,G,'mean') for i in range(4)]
    for q in 'LR':
        lames(k,'arm'+q,-.32,.38,4,-1.4,1.4,.026,S,None,.01,.006,'arm'+q); [k.tube(k.chart('arm'+q)(np.full(10,-.32+.175*(i+1)+.04),np.linspace(-1.4,1.4,10),.044+.002*i),.0035,G,'arm'+q) for i in range(4)]; k.shell('fore'+q,.62,1.05,0,2*PI,.012,'lace:f8f4ea',.005,.0015,24,3,.02,'fore'+q,shape=lambda u,v:(.03*abs(np.sin(u*2*PI*6))*v,0*u))
        k.shell('shin'+q,.05,1.0,0,2*PI,.01,'leather:5a3820',.005,.0015,22,7,0,'shin'+q); k.shell('shin'+q,-.02,.16,0,2*PI,.03,'leather:6a4428',.006,.002,24,3,-.012,'shin'+q)
    strap2=cross_back(k,R,.07,.03,None,-1); wob=lambda a,i:(1,(.075*np.cos(a)**2*np.sign(1)-.02)*(i/3)); k.lathe([(.082,.108,.137,.004),(.076,.13,.165,.004),(.072,.148,.19,.004),(.076,.155,.205,.004)],S,seg=56,wob=wob,thick=.004); k.lathe([(.08,.108,.137,.004),(.12,.107,.135,.004),(.16,.092,.115,.003),(.195,.06,.078),(.215,.02,.03),(.218,.002,.002)],S,seg=48); k.lathe([(.084,.1115,.1405,.004),(.1,.1115,.1405,.004)],G,seg=48,thick=.003)
    k.plate([(-.12,.12),(-.115,.17),(-.07,.235),(0,.262),(.07,.235),(.12,.17),(.128,.12),(.1,.15),(.05,.19),(0,.2),(-.05,.19),(-.1,.15)],.008,G,h+V(-.004,0,.0),(0,0,1),(0,1,0),'head',.002); feather(k,h+V(-.07,.11,-.08),[V(-.1,.2,-.12),V(-.1,.27,-.19),V(-.08,.24,-.28),V(-.05,.14,-.33)],'silk:b01c20',.06); k.save()
def knight():
    k=Kit('knight','knight',('belt','pauld','vamb','greave','coif')); S='steel:b8bec8'; G='gold:c9a044'; h=k.h; at=k.chart('torso')
    k.cape('velvet:7a1518',1.5,1.05,.05,.75,1.35,0,trim=G,seed=5)
    k.lathe([(-.15,.108,.118,.0),(-.1,.114,.133,.004),(.0,.122,.146,.006),(.075,.122,.144,.006),(.085,.119,.14,.006),(.15,.1,.116,.002),(.19,.066,.076),(.205,.004,.004)],S,seg=52,thick=.004)
    k.lathe([(.047,.1225,.1475,.006),(.033,.1225,.1475,.006)],G,seg=26,a0=-1.25,a1=1.25,thick=.006); k.plate([(-.013,-.13),(.013,-.13),(.013,.075),(-.013,.075)],.012,G,h+V(0,.025,.1445),(1,0,0),(0,1,0.05),'head',.002)
    for e in(-1,1): k.lathe([(.026,.1226,.1476,.006),(.014,.1226,.1476,.006)],'dark:050506',seg=10,a0=min(e*.16,e*.8),a1=max(e*.16,e*.8),thick=.002); [k.ball(h+V(e*(.03+.017*(i%3)),-.045-.022*(i//3),.139-.011*(i%3)),.0042,'dark:050506','head',n=6) for i in range(9)]
    k.lathe([(.078,.126,.148,.006),(.09,.124,.146,.006)],G,seg=52,thick=.003); k.rope([h+V(math.sin(a)*.112,.135,math.cos(a)*.132+.004) for a in np.linspace(0,2*PI,20,endpoint=False)],.017,'silk:8c1a1e','head',closed=True,turns=9)
    pl=[(-.0,.0),(-.03,.05),(-.02,.12),(-.055,.17),(-.02,.165),(-.01,.215),(.012,.17),(.045,.185),(.025,.12),(.03,.05)]; k.plate(pl,.012,G,h+V(0,.19,0),(1,0,0),(0,1,0),'head',.003)
    k.shell('torso',1.0,.955,0,2*PI,.02,'leather:3a2010',.006,.002,44,2,0,'torso'); buckle(k,.977,0,.03,G,.032); [mon(k,.977,a,.018,G,.03,petals=4) for a in(.5,1,1.5,-.5,-1,-1.5)]
    k.shell('dome',1.05,.7,0,2*PI,.02,S,.006,.002,48,4,.012,'chest'); k.tube(k.chart('dome')(np.full(30,.7),np.linspace(0,2*PI,30,endpoint=False),.04),.005,G,'chest',closed=True)
    for q in 'LR':
        k.shell('arm'+q,-.42,.02,-1.5,1.5,.03,S,.006,.002,18,6,.006,'arm'+q,bulge=.022); lames(k,'arm'+q,.0,.42,3,-1.35,1.35,.03,S,None,.01,.004,'arm'+q); k.tube(k.chart('arm'+q)(np.full(12,.02),np.linspace(-1.5,1.5,12),.043),.005,G,'arm'+q); k.shell('fore'+q,-.12,.12,-1.2,1.2,.022,S,.006,.002,12,3,0,'fore'+q,bulge=.016); k.shell('fore'+q,.25,.95,0,2*PI,.012,S,.004,.0015,22,4,.014,'fore'+q); k.shell('fore'+q,.9,.97,0,2*PI,.027,G,.004,.0015,22,1,0,'fore'+q)
        k.shell('shin'+q,.1,.98,0,2*PI,.014,S,.005,.0015,24,6,0,'shin'+q); k.shell('shin'+q,.1,.95,-.05,.05,.021,G,.002,.0008,2,6,0,'shin'+q)
    k.save()
def zulu():
    k=Kit('zulu','zulu'); L='leopard:c98f48'; at=k.chart('torso'); h=k.h
    k.mantle(.98,-.02,.0,2*PI,.012,L,.009,.28,flare=.012,nv=9,front=.05); 
    B4=['bead:c8342c','bead:f2ece0','bead:1f4f9a','bead:f2ece0','bead:e0a72c']; 
    for j in range(3): P=neckring(k,.62-.17*j,.032,0,0); beads(k,np.r_[P,P[:1]],.0085,[B4[(j*2)%5]]*4+[B4[(j*2+1)%5]]*2)
    y=k.b.p['belt']['p'][:,1].mean()/k.sf if 'belt' in k.b.p else .97; sash(k,y,.055,'leather:4a2a16',.018); 
    for a in np.linspace(0,2*PI,34,endpoint=False): p=at(y-.02,a,.03); o=unit((p-V(0,y,k.cz(y)))*[1,0,1]); L_=.30+.06*math.sin(a*5); m=['fur:6a4426','fur:b98a4c','fur:e4d8c0','fur:2e1f16'][int(a*7)%4]; k.tube([p,p+o*.03+V(0,-L_*.5,0),p+o*.045+V(0,-L_,0)],lambda t:.02*(1-.55*t),m,'mean',7,7)
    k.shell('torso',y-.02,y-.36,-.42,.42,.045,L,.008,.002,10,6,.03,'mean',shape=lambda u,v:(-.03*np.cos((u-.5)*PI*3)*v,-(u-.5)*.3*v))
    for q in 'LR': k.shell('arm'+q,.4,.5,0,2*PI,.01,'gold:b8863a',.006,.002,20,1,0,'arm'+q); [k.shell('fore'+q,t,t+.05,0,2*PI,.01,'gold:b8863a',.005,.002,20,1,0,'fore'+q) for t in(.72,.8,.88)]
    k.lathe([(.085,.098,.121),(.093,.104,.127),(.115,.105,.128),(.123,.099,.122)],L,seg=40,thick=.006,bevel=.002); feather(k,h+V(-.03,.1,.125),[V(-.05,.22,.12),V(-.06,.33,.06),V(-.05,.4,-.04)],'silk:2a5fb0',.035); feather(k,h+V(.03,.1,.125),[V(.045,.2,.12),V(.06,.28,.07),V(.06,.34,-.02)],'silk:f2eee4',.032); k.ball(h+V(0,.105,.13),.02,'gold:c9a044','head',(1,1,.5),10)
    for e in(-1,1): fringe=[k.tube([h+V(e*.1,.09,.02-.02*i),h+V(e*.106,.03,.022-.02*i),h+V(e*.1,-.06-.01*i,.024-.02*i)],lambda t:.012*(1-.6*t),L,'head',6) for i in range(3)]
    k.save()
def mali():
    k=Kit('mali','mali',('belt',)); G='gold:d0a040'; Q1='quilt:b8452c'; at=k.chart('torso'); h=k.h; C='cotton:efe6d2'
    k.shell('torso',1.34,.98,0,2*PI,.016,Q1,.01,.003,44,8,0,'torso'); k.shell('torso',.97,.56,.2,2*PI-.2,.024,Q1,.01,.003,44,7,.035,'mean' if 0 else 'torso'); [k.tube(at(np.full(30,y),np.linspace(a,2*PI-a,30),o),.006,G,'torso') for y,a,o in((.56,.2,.07),(1.33,0,.03))]
    [k.shell('torso',.97,.56,e*.2,e*.32,.036,'plain:e8c878',.004,.001,2,7,.035,'torso') for e in(-1,1)]
    k.shell('dome',1.1,.62,0,2*PI,.02,G,.006,.002,50,5,.008,'chest',shape=lambda u,v:(-.05*abs(np.sin(u*2*PI*5))*v,0*u)); P=neckring(k,.35,.034,0,0); beads(k,np.r_[P,P[:1]],.013,['jade:2f7a5a','gold:d0a040','bead:b8322a'])
    sash(k,.965,.07,'silk:e9dcb8',.034,1,.45,G,az=.4); [amulet(k,1.2-.03*i,a) for i,a in((0,-.42),(1,0),(0,.42))]
    for q in 'LR': k.shell('fore'+q,.35,1.0,0,2*PI,.014,Q1,.008,.002,20,4,0,'fore'+q); [k.shell('fore'+q,t,t+.07,0,2*PI,.024,G,.005,.0015,20,1,0,'fore'+q) for t in(.35,.92)]
    # turban: many folds wound round the head, one end across the chest
    for i in range(9): t=i/8; yy=.05+.115*t; r=1.0-.36*max(0,t-.45)**1.0; z=np.linspace(0,2*PI,22,endpoint=False); tl=.026*math.sin(i*2.1); k.tube([h+V(math.sin(a)*(.098*r+.016),yy+tl*math.sin(a+i)+.012*math.cos(a),math.cos(a)*(.12*r+.016)) for a in z],.0235,C,'head',9,54,True,.8)
    k.ball(h+V(0,.165,0),.085,C,'head',(1,.55,1.15),14); buckle_=k.ball(h+V(0,.105,.158),.021,G,'head',(1,1.25,.5),12); k.ball(h+V(0,.105,.166),.011,'jade:b8322a','head',n=10)
    z=np.linspace(0,2*PI,16,endpoint=False); scarf_(k,C,r=.028,R=(.098,.1)); k.save()
def amulet(k,y,a):
    p=k.chart('torso')(y,a,.04); n=unit((p-V(0,y,k.cz(y)))*[1,0,1]); rt=np.cross(V(0,1,0),n); k.plate([(-.026,-.03),(.026,-.03),(.026,.03),(-.026,.03)],.012,'leather:6a2a18',p,rt,(0,1,0),'torso',.003); k.plate([(-.017,-.02),(.017,-.02),(.017,.02),(-.017,.02)],.015,'gold:d0a040',p,rt,(0,1,0),'torso',.002)
# ---------------------------------------------------------------- neon city
def _limbs(k,q,M_,glow,t0=.1):
    k.shell('fore'+q,t0,.92,-1.9,1.9,.007,M_,.005,.0018,14,4,0,'fore'+q,bulge=.004); k.shell('fore'+q,t0+.1,.82,-.05,.05,.0145,glow,.002,.0005,2,3,0,'fore'+q)
    k.shell('shin'+q,-.12,.08,-1.3,1.3,.007,M_,.005,.002,14,3,0,'shin'+q,bulge=.008); k.shell('shin'+q,.12,.8,-1.75,1.75,.005,M_,.005,.0018,14,5,0,'shin'+q,bulge=.004); [k.shell('shin'+q,.2,.74,a-.035,a+.035,.0125,glow,.002,.0005,2,4,0,'shin'+q) for a in(-.55,.55)]
def pink():
    k=Kit('pink','pink'); M_='carbon:22222c'; g='glow:ff2f8a'; J='foil:c83a8a'; at=k.chart('torso'); dm=k.chart('dome')
    k.shell('torso',1.26,1.04,.55,2*PI-.55,.022,J,.008,.003,36,6,.02,'torso'); k.shell('dome',.95,.05,.62,2*PI-.62,.022,J,.008,.003,40,8,.006,'skin'); k.shell('torso',1.05,1.01,.55,2*PI-.55,.044,M_,.008,.003,36,2,-.008,'torso')
    [k.tube(np.r_[dm(A([.8,.5,.2]),np.full(3,e*.6),.034),at(A([1.18,1.05]),np.full(2,e*.55),.042)],.005,g,'skin') for e in(-1,1)]; k.shell('dome',1.18,.92,.5,2*PI-.5,.018,M_,.008,.003,34,4,-.02,'chest')
    for q in 'LR': k.shell('arm'+q,.05,1.0,0,2*PI,.016,J,.006,.002,20,6,.004,'arm'+q); k.shell('arm'+q,.92,1.0,0,2*PI,.024,M_,.005,.002,20,1,0,'arm'+q); k.shell('arm'+q,.4,.5,0,2*PI,.024,g,.002,.0005,20,1,0,'arm'+q); _limbs(k,q,M_,g)
    k.shell('arm'+'R',-.3,.3,-1.3,1.3,.03,M_,.007,.002,14,4,.01,'armR',bulge=.02); k.shell('armR',.2,.25,-1.2,1.2,.052,g,.002,.0005,12,1,0,'armR'); y=k.b.p['belt']['p'][:,1].mean()/k.sf; sash(k,y,.045,M_,.016); buckle(k,y,0,.02,g,.028,True); [pouch(k,y-.045,a,M_,.7,.026,g) for a in(1.1,-1.1,1.6)]; strap(k,[(y-.02,.9),(y-.09,.3),(y-.1,-.3),(y-.02,-.9)],.02,M_,.03); visor(k,g,M_,False); k.save()
def visor(k,glow,frame,down=True):
    y=k.h[1]+(.03 if down else .105); k.shell('head',y+.02,y-.018,-1.25,1.25,.012 if down else .02,glow,.003,.001,26,3,0,'head'); k.shell('head',y+.026,y+.018,-1.7,1.7,.014 if down else .022,frame,.006,.002,30,1,0,'head'); k.shell('head',y-.016,y-.023,-1.7,1.7,.014 if down else .022,frame,.006,.002,30,1,0,'head'); [k.shell('head',y+.03,y-.03,e*1.25,e*1.75,.016 if down else .026,frame,.01,.003,6,3,0,'head') for e in(-1,1)]
def wine():
    k=Kit('wine','wine'); M_='carbon:2a2030'; g='glow:ff4a5a'; C='leather:4a1428'; at=k.chart('torso'); y=k.b.p['belt']['p'][:,1].mean()/k.sf if 'belt' in k.b.p else .95
    k.shell('torso',y+.02,y-.62,.55,2*PI-.55,.02,C,.006,.002,44,12,.10,'mean' if 0 else {'hips':1},shape=lambda u,v:(0*u,(u-.5)*-.35*v)); [k.tube(at(np.linspace(y+.0,y-.62,14),e*(.55+.17*np.linspace(0,1,14)),.03+.1*np.linspace(0,1,14)),.004,g,'hips') for e in(-1,1)]
    k.shell('torso',1.3,y,.42,2*PI-.42,.016,C,.006,.002,40,9,0,'torso'); k.shell('dome',.98,.1,.42,2*PI-.42,.018,C,.006,.002,40,7,0,'skin')
    c=k.neck; z=np.linspace(.35,2*PI-.35,30); R_=[[c+V(math.sin(a)*r,-.05+t*.13-.03*math.cos(a)*(1-t),math.cos(a)*r+.004) for a in z] for t,r in((0,.105),(.4,.088),(1,.1))]; Q,F=k.grid(A(R_)); F=k.orient(Q,F,c); Q,F=k.mods(Q,F,.006,.002); k.add(C,Q,F,'chest'); k.tube(A(R_[-1])[::2],.004,g,'chest')
    sash(k,y,.06,M_,.026); buckle(k,y,0,.022,'gold:c9a044',.036,True,g)
    for q in 'LR': lames(k,'arm'+q,-.28,.34,3,-1.25,1.25,.028,M_,None,.01,.006,'arm'+q); k.tube(k.chart('arm'+q)(np.full(10,.36),np.linspace(-1.25,1.25,10),.045),.004,g,'arm'+q); k.shell('arm'+q,.2,1.02,0,2*PI,.012,C,.005,.0015,20,6,.004,'arm'+q); _limbs(k,q,M_,g)
    k.save()
def neon():
    k=Kit('neon','neon'); M_='carbon:1c2230'; g='glow:18e0ff'; g2='glow:ff2f8a'; at=k.chart('torso'); y=(k.B[0][1]+.04)/k.sf
    k.shell('torso',1.27,1.05,-.75,.75,.018,M_,.008,.003,18,5,0,'torso',bulge=.006); k.shell('torso',1.27,1.0,PI-.8,PI+.8,.018,M_,.01,.003,18,5,0,'torso',bulge=.01); [k.shell('torso',1.24-.05*i,1.225-.05*i,-.35+.05*i,.35-.05*i,.032,g if i%2==0 else g2,.002,.0005,10,1,0,'torso') for i in range(4)]
    [k.shell('torso',1.22-.055*i,1.2-.055*i,PI-.4,PI+.4,.04,g,.002,.0005,10,1,0,'torso') for i in range(4)]; [cross_back_half(k,e,'carbon:1c2230',.035) for e in(-1,1)]; sash(k,y,.055,M_,.02); buckle(k,y,0,.022,g,.03,True); [pouch(k,y-.05,a,M_,.75,.03,g) for a in(.9,-.9,1.4,-1.4)]
    for q in 'LR': k.shell('arm'+q,-.3,.32,-1.3,1.3,.03,M_,.007,.002,14,4,.01,'arm'+q,bulge=.02); k.shell('arm'+q,.0,.06,-1.2,1.2,.054,g if q=='L' else g2,.002,.0005,12,1,0,'arm'+q); _limbs(k,q,M_,g)
    visor(k,g,M_,True); k.save()
ALL='samurai master ronin ninja_ shadow oni blueoni viking musketeer spaniard knight zulu mali smith doctor armourer butcher lady1 lady2 lady3 lady4 man1 man2 man3 man4 pink wine neon'.split()
