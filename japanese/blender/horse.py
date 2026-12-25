from sculpt import *
S=Shape(); c,e=S.cone,S.ell
c((0,1.045,.30),(0,1.03,-.24),.285,.268,'body',.06,.84)
c((0,1.275,.30),(0,1.25,-.12),.085,.085,'body',.12,.62); c((0,1.25,-.12),(0,1.24,-.42),.085,.1,'body',.12,1)
c((0,1.12,-.40),(0,1.10,-.53),.235,.185,'body',.07,.98)
e((.115,1.05,-.49),(.13,.24,.20),'thigh_',.08,1); e((.105,.99,-.61),(.095,.17,.105),'thigh_',.07,1)
e((0,1.0,.48),(.175,.22,.17),'body',.08); e((.075,.955,.575),(.085,.115,.095),'body',.05,1)
c((.12,1.27,.27),(.165,1.0,.54),.07,.088,'body',.07,.8,True); e((.165,.98,.40),(.075,.12,.12),'fore_',.06,1)
c((0,1.20,.40),(0,1.50,.70),.215,.150,'neck',.10,.60); c((0,1.50,.70),(0,1.72,.885),.150,.105,'neck2',.07,.60)
c((0,1.33,.28),(0,1.62,.60),.055,.05,'neck',.1,.5); c((0,1.62,.60),(0,1.80,.83),.05,.045,'neck2',.08,.5)
c((0,1.755,.965),(0,1.60,1.135),.100,.084,'head',.05,.80); c((0,1.60,1.135),(0,1.475,1.265),.084,.058,'head',.05,.80)
e((.040,1.655,.995),(.040,.098,.088),'head',.035,1); c((0,1.60,1.03),(0,1.44,1.215),.055,.036,'head',.045,.85)
e((0,1.462,1.272),(.052,.058,.058),'head',.03); e((.030,1.478,1.292),(.026,.032,.032),'head',.02,1); e((0,1.418,1.238),(.034,.030,.036),'head',.02)
c((.052,1.68,1.075),(.036,1.55,1.20),.012,.008,'head',.035,1,True)
c((.066,1.735,1.045),(.070,1.722,1.09),.021,.014,'head',.03,1,True); S.cut((.084,1.70,1.078),(.084,1.70,1.085),.017,.017,.014,True)
S.cut((.043,1.480,1.322),(.046,1.468,1.318),.0095,.008,.012,True); S.cut((.045,1.448,1.225),(0,1.440,1.292),.0035,.0035,.012,True)
c((.046,1.825,.925),(.054,1.90,.925),.024,.030,'ear_',.03,.8,True); c((.054,1.90,.925),(.050,1.985,.945),.030,.005,'ear_',.015,.8,True); S.cut((.060,1.87,.958),(.054,1.95,.965),.015,.007,.012,True)
c((.155,.98,.44),(.150,.76,.435),.098,.066,'fore_',.06,.8,True); c((.150,.78,.45),(.145,.52,.445),.062,.040,'fore_',.04,.95,True)
e((.145,.485,.448),(.043,.058,.045),'can_',.03,1); c((.145,.455,.445),(.145,.21,.436),.031,.029,'can_',.03,.95,True); c((.145,.46,.418),(.145,.21,.405),.016,.018,'can_',.03,1,True)
e((.145,.188,.428),(.036,.042,.043),'can_',.025,1); c((.145,.17,.435),(.145,.095,.475),.031,.037,'hoof_',.025,1,True)
c((.13,1.06,-.45),(.160,.86,-.36),.165,.108,'thigh_',.08,.72,True); c((.160,.86,-.37),(.150,.57,-.605),.108,.044,'gask_',.05,.72,True); c((.150,.78,-.55),(.150,.575,-.665),.034,.022,'gask_',.05,.8,True)
e((.150,.545,-.625),(.040,.062,.052),'hcan_',.03,1); e((.150,.585,-.668),(.022,.030,.024),'hcan_',.025,1); c((.148,.51,-.622),(.145,.21,-.588),.036,.031,'hcan_',.03,.95,True); c((.148,.52,-.655),(.145,.21,-.618),.017,.018,'hcan_',.03,1,True)
e((.145,.188,-.592),(.037,.043,.044),'hcan_',.025,1); c((.145,.17,-.585),(.145,.095,-.548),.032,.037,'hhoof_',.025,1,True)
for z,b in((.482,'hoof_'),(-.540,'hhoof_')): c((.145,.088,z),(.145,.030,z+.012),.040,.056,b,.012,.94,True)
c((0,1.235,-.62),(0,1.12,-.735),.05,.034,'tail',.06)
bones=['body','neck','neck2','head']; rest=dict(body=(0,1.1,0),neck=(0,1.22,.36),neck2=(0,1.50,.70),head=(0,1.77,.92),tail=(0,1.23,-.65),tail2=(0,.98,-.76),tail3=(0,.72,-.79)); par=dict(body=None,neck='body',neck2='neck',head='neck2',tail='body',tail2='tail',tail3='tail2')
J=dict(ear=((.048,1.84,.925),'head'),fore=((.15,1.02,.45),'body'),can=((.145,.49,.446),'fore'),hoof=((.145,.188,.43),'can'),thigh=((.13,1.08,-.45),'body'),gask=((.160,.85,-.36),'thigh'),hcan=((.150,.548,-.63),'gask'),hhoof=((.145,.188,-.592),'hcan'))
for k in ('L','R'):
    for n,(p,q) in J.items(): b=n+'_'+k; bones.append(b); rest[b]=(p[0]*(1 if k=='L' else -1),p[1],p[2]); par[b]=q if q in('body','head') else q+'_'+k
bones+=['tail','tail2','tail3']
lo,hi=(-.36,-.03,-.86),(.36,2.03,1.40); H=float(sys.argv[2]) if len(sys.argv)>2 else .0085; O=Out(bones,rest,par)
v,N,f,a,o,w=skin(S,bones,lo,hi,H,17000,.022)
v[:,1]=np.maximum(v[:,1],0)
x,y,z=v.T; col=np.tile(V(112,62,34),(len(v),1)); col=mix(col,V(70,36,20),ss(1.15,1.42,y)*(z<.45)*.8); col=mix(col,V(142,88,52),ss(1.0,.80,y)*(abs(z)<.5)*.7); col*=(1+noise(v,9,1)*.05+noise(v,38,2)*.025)[:,None]
blk=V(24,19,18); leg=ss(.72,.50,y+noise(v,14,3)*.03); col=mix(col,blk,leg); hd=(v-V(0,1.77,.94))@(V(0,-.35,.36)/np.linalg.norm([.35,.36])); inh=(y>1.36)&(z>.93); col=mix(col,V(38,28,27),ss(.30,.46,hd)*inh); col=mix(col,V(30,22,20),ss(.04,.0,np.hypot(np.hypot(abs(x)-.082,(y-1.70)),z-1.078))*inh*.9)
fr=N@(V(0,.7,.7)); u=hd; blaze=ss(.022,.012,abs(x)+noise(v,40,4)*.003+np.clip(u-.18,0,1)*.03)*ss(.5,.75,fr)*ss(.09,.12,u)*ss(.36,.30,u)*inh; star=ss(.036,.024,np.hypot(x,(u-.135)*.75)+noise(v,50,5)*.004)*ss(.4,.7,fr)*inh; col=mix(col,V(232,226,214),np.maximum(blaze,star))
sock=(x>0)&(z<0); col=mix(col,V(222,214,200),ss(.27,.24,y+noise(v,30,6)*.012)*sock); hf=ss(.093,.086,y); col=mix(col,V(66,57,50),hf); col=mix(col,V(92,80,68),hf*ss(.02,.07,y)*.5); col=mix(col,blk,(y>1.86)*ss(1.93,1.98,y)); col=mix(col,V(64,38,28),((y>1.86)&(N[:,2]>.55)&(z>.93))*.8); col=mix(col,V(26,18,18),((np.hypot(np.hypot(abs(x)-.044,y-1.474),z-1.318)<.016))*1.)
O.add('skin',v,N,f,col,a,o,w)
# eyes
def ball(cc,r,n=14):
    t=np.linspace(0,np.pi,n//2+1);p=np.linspace(0,2*np.pi,n+1);q=np.array([[np.sin(a)*np.cos(b),np.cos(a),np.sin(a)*np.sin(b)] for a in t for b in p]);F=[]
    for i in range(n//2):
        for j in range(n): k=i*(n+1)+j;F+=[[k,k+1,k+n+2],[k,k+n+2,k+n+1]]
    return q*r+V(*cc),q,np.array(F)
P=[];Q=[];F=[]
for m in(1,-1): p,q,ff=ball((m*.0735,1.70,1.078),.0205);F.append(ff+sum(map(len,P)));P.append(p);Q.append(q)
P,Q,F=map(np.concatenate,(P,Q,F));F=orient(P,F,Q);hb=np.zeros((len(P),4),int);hb[:,0]=bones.index('head');hw=np.zeros((len(P),4));hw[:,0]=1;O.add('eye',P,Q,F,np.tile(V(26,13,8),(len(P),1)),np.ones(len(P)),hb,hw)
# mane, forelock, tail
R=np.random.default_rng(5); crest=[V(0,1.835,.90),V(0,1.80,.80),V(0,1.69,.665),V(0,1.56,.52),V(0,1.43,.36),V(0,1.375,.27)]; roots=[]
def along(t): i=min(int(t*(len(crest)-1)),len(crest)-2);k=t*(len(crest)-1)-i;return crest[i]*(1-k)+crest[i+1]*k
for i in range(96):
    t=i/95; q=along(t); sd=1 if R.random()<.8 else -1; T_=along(min(1,t+.03))-along(max(0,t-.03)); roots.append((q+V(sd*.004,.022,0)+R.normal(0,.004,3),(sd*.9,.35,.12),.27*(.8+.4*R.random())*(1-.35*max(0,t-.75)*4),.085,T_,1.5))
for i in range(12): roots.append(((R.normal(0,.014),1.855,.925),(R.normal(0,.10),.25,.9),.24*(.8+.4*R.random()),.05,(1,0,0),2.1))
p,q,u,F,K=cards(S,bones,roots,.03,.007); _,W=field(S,p,bones); o,w=weights(W[:, :],.05); t=K[:,1]; q2=q*V(1,1,1)+V(0,.35,0); q2/=np.linalg.norm(q2,axis=1,keepdims=True); col=np.tile(V(30,23,21),(len(p),1))*(1+.35*(np.random.default_rng(1).random(200)[K[:,0].astype(int)]-.4))[:,None]; O.add('mane',p,q2,F,col,np.clip(.45+.55*t,0,1),o,w,u)
roots=[]
for i in range(44): an=R.uniform(0,2*np.pi); h=R.random(); roots.append((V(0,1.235,-.62)*(1-h)+V(0,1.12,-.735)*h+V(np.cos(an)*.03,.02,np.sin(an)*.02),(np.cos(an)*.30,.1,-1.0+.25*np.sin(an)),(.86-.1*h)*(.75+.35*R.random()),.085,(np.cos(an+1.57)+.2,0,np.sin(an+1.57)),4.2))
p,q,u,F,K=cards(S,bones,roots,.03,None); ix=[bones.index(b) for b in('tail','tail2','tail3')]; o=np.zeros((len(p),4),int); w=np.zeros((len(p),4)); y=p[:,1]
w[:,0]=ss(.92,1.05,y); w[:,2]=ss(.80,.66,y); w[:,1]=1-w[:,0]-w[:,2]; o[:,:3]=ix; n=p-np.c_[np.zeros(len(p)),p[:,1],np.full(len(p),-.74)]; n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6); O.add('tail',p,n,F,np.tile(V(30,23,21),(len(p),1))*(1+.4*(np.random.default_rng(2).random(200)[K[:,0].astype(int)]-.4))[:,None],np.clip(.5+.5*K[:,1],0,1),o,w,u)
# saddle cloth, straps
sub=Shape(); sub.p=[p for p in S.p]
def cloth(P,D): x,y,z=P[...,0],P[...,1],P[...,2]; r=np.maximum(np.maximum(np.abs(z-.0)-.30,.90-y),0*y-1); r=np.maximum(r,np.maximum(np.abs(z)-.30,0)+np.maximum(.98-y,0)-.05); return np.maximum(D-.016,r)
v,N,f,a,o,w=skin(S,bones,lo,hi,H,4200,.02,cloth); keep=lambda v,f,fn:f[(fn(v[f].mean(1))>.002)]
f=keep(v,f,lambda q:field(S,q)); x,y,z=v.T; edge=np.minimum(.30-abs(z),y-.90-0*np.maximum(abs(z)-.25,0)); col=np.tile(V(150,30,26),(len(v),1)); col=mix(col,V(206,164,72),((edge<.034)&(edge>.014))*1.); col*=(1+noise(v,60,7)*.05)[:,None]; o[:]=0; w[:]=0; w[:,0]=1; O.add('cloth',v,N,f,col,a,o,w)
def straps(P,D):
    x,y,z=P[...,0],P[...,1],P[...,2]; r=[]
    r.append(np.maximum(np.maximum(np.abs((y-1.12)*.80-(.52-z)*.42)-.016,.25-z),y-1.32))                  # breast strap
    r.append(np.maximum(np.maximum(np.abs((y-1.02)-(z+.28)*-.18)-.016,z+.26),y-1.25))                     # round the haunches
    r.append(np.maximum(np.abs(z-.02)-.022,y-1.0))                                                           # girth
    A=V(0,-.35,.36)/np.linalg.norm([.35,.36]); t=(P-V(0,1.77,.94))@A; q=(P-V(0,1.77,.94))@V(0,.36,.35)/np.linalg.norm([.35,.36]); hdz=np.maximum(1.40-y,.92-z)
    r.append(np.maximum(np.abs(t-.33)-.010,hdz)); r.append(np.maximum(np.maximum(np.abs(t-.055)-.009,hdz),-q-.02)); r.append(np.maximum(np.maximum(np.abs(q+.028+t*.06)-.009,np.maximum(t-.40,-t-.03)),hdz)); r.append(np.maximum(np.maximum(np.abs(t+.01)-.010,1.52-y),.86-z))
    return np.maximum(D-.008,np.minimum.reduce(r))
v,N,f,a,o,w=skin(S,bones,lo,hi,H*.75,7000,.02,straps); f=keep(v,f,lambda q:field(S,q)); v=v+N*.002; x,y,z=v.T; col=np.tile(V(168,34,28),(len(v),1)); col*=(1+noise(v,90,8)*.06)[:,None]; O.add('strap',v,N,f,col,np.maximum(a,.5),o,w)
# tassels on the straps, saddle, stirrups, bit rings
T_=Shape(); tc=[]
def proj(p):
    p=V(*p)[None]
    for _ in range(12): p=p-grad(lambda q:field(S,q),p)*(field(S,p)-.012)[:,None]
    return p[0]
def tass(p,b,L=.085): p=proj(p); T_.cone(p,p-V(0,.018,0),.012,.013,b,.006); T_.cone(p-V(0,.022,0),p-V(0,L,0),.010,.021,b,.006)
for s in(1,-1):
    for zz in(.34,.42,.50): tass((s*.26,1.12+(.52-zz)*.42/.8-.01,zz),'body')
    for zz in(-.36,-.46,-.56,-.66): tass((s*(.26 if zz>-.6 else .17),1.02+(zz+.28)*-.18-.01,zz),'thigh_'+('L' if s>0 else 'R'))
tass((0,1.12-.012,.68),'body',.12); tass((.075,1.60,.99),'head',.07) ; tass((-.075,1.60,.99),'head',.07)
lo2,hi2=(-.42,.55,-.80),(.42,1.72,1.34)
v,N,f,a,o,w=skin(T_,bones,lo2,hi2,.006,3800,.01); col=np.tile(V(176,36,30),(len(v),1)); O.add('tassel',v,N,f,col,a,o,w)
G=Shape(); arch=lambda z,h,t,r:[G.cone((s*x0,y0,z+dz0),(s*x1,y1,z+dz1),r,r,'body',.02,1) for s in(1,-1) for (x0,y0,dz0),(x1,y1,dz1) in zip(t[:-1],t[1:])]
arch(.185,0,[(0,1.525,.02),(.06,1.515,.015),(.115,1.465,.005),(.155,1.39,-.005),(.185,1.30,-.01)],.021); arch(-.215,0,[(0,1.505,-.03),(.07,1.495,-.025),(.13,1.45,-.012),(.17,1.385,0),(.20,1.30,.01)],.021)
for s in(1,-1):
    G.cone((s*.085,1.405,.17),(s*.085,1.40,-.20),.022,.022,'body',.05,2.2); G.cone((s*.20,1.315,.16),(s*.215,1.31,-.19),.012,.012,'body',.03,1)
G.cone((0,1.43,.15),(0,1.425,-.19),.018,.018,'body',.06,2)
for s in(1,-1):
    G.cone((s*.225,1.31,.03),(s*.30,.84,.05),.007,.007,'body',.01,2); G.cone((s*.30,.84,.05),(s*.305,.795,.10),.012,.018,'body',.02,1.6); G.cone((s*.305,.79,.11),(s*.305,.70,.13),.022,.028,'body',.03,1.7); G.cone((s*.305,.685,.11),(s*.305,.685,-.09),.022,.018,'body',.03,2.0)
v,N,f,a,o,w=skin(G,bones,lo2,hi2,.0075,6500,.01); x,y,z=v.T; col=np.tile(V(24,20,20),(len(v),1)); rim=(y>1.33)&((z>.205)|(z<-.247)); col=mix(col,V(212,168,74),rim*1.); st=y<.86; col=mix(col,V(60,54,50),st*1.); seat=(abs(x)<.12)&(y<1.47)&(abs(z)<.15); col=mix(col,V(92,50,28),seat*1.); O.add('saddle',v,N,f,col,a,o,w)
P=[];Q=[];F=[];OO=[];WW=[]
for s in(1,-1):                                                              # reins: from the bit to the front of the saddle
    ps=[V(s*.058,1.475,1.225),V(s*.085,1.44,1.10),V(s*.125,1.42,.90),V(s*.15,1.45,.66),V(s*.125,1.50,.42),V(s*.03,1.55,.215)]; ps=[ps[i]*(1-t)+ps[i+1]*t for i in range(5) for t in(0,.25,.5,.75)]+[ps[-1]]; ps=np.array(ps)
    for _ in range(3): ps[1:-1]=(ps[:-2]+ps[1:-1]*2+ps[2:])/4
    b=sum(map(len,P)); tb=[]; tn=[]
    for i,p in enumerate(ps):
        t=i/(len(ps)-1)
        for j in range(5): an=j*2*np.pi/5; n=V(np.cos(an),np.sin(an),0); tb.append(p+n*V(.004,.011,0)); tn.append(n); OO.append([bones.index('head'),bones.index('neck2'),bones.index('neck'),0]); k=np.clip(t*3,0,3); ww=np.maximum(0,1-abs(np.arange(4)-k)); WW.append(ww/ww.sum())
        if i:
            for j in range(5): q0=b+(i-1)*5+j;q1=b+(i-1)*5+(j+1)%5; F+=[[q0,q1,q1+5],[q0,q1+5,q0+5]]
    P.append(np.array(tb));Q.append(np.array(tn))
P,Q=np.concatenate(P),np.concatenate(Q);F=orient(P,np.array(F),Q);O.add('rein',P,Q,F,np.tile(V(160,32,28),(len(P),1)),np.ones(len(P)),np.array(OO),np.array(WW))
O.save(sys.argv[1])
