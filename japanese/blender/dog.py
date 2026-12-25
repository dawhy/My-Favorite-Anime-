from sculpt import *
S=Shape(); c,e=S.cone,S.ell
c((0,.425,.15),(0,.44,-.17),.135,.112,'body',.05,.88); e((0,.385,.20),(.105,.135,.12),'body',.05); c((0,.45,-.18),(0,.45,-.235),.112,.09,'body',.05)
c((0,.50,.19),(0,.62,.30),.122,.098,'neck',.07,.92); c((0,.44,.27),(0,.56,.35),.075,.07,'neck',.07)
e((0,.70,.352),(.094,.082,.092),'head',.05); e((.047,.668,.372),(.055,.052,.058),'head',.04,1); c((0,.668,.43),(0,.655,.506),.046,.031,'head',.03,.95); c((0,.640,.42),(0,.632,.488),.030,.021,'head',.018,1)
e((.036,.722,.412),(.021,.014,.018),'head',.02,1); S.cut((.044,.708,.436),(.044,.708,.440),.0085,.0085,.010,True)
c((.058,.755,.33),(.068,.795,.335),.031,.023,'ear_',.03,.75,True); c((.068,.795,.335),(.076,.845,.350),.023,.005,'ear_',.012,.75,True); S.cut((.066,.775,.362),(.073,.822,.362),.014,.007,.010,True)
c((.078,.43,.16),(.080,.30,.150),.072,.043,'fore_',.05,.8,True); c((.080,.30,.150),(.075,.145,.168),.042,.030,'fore_',.03,1,True); c((.075,.14,.168),(.075,.055,.178),.030,.028,'can_',.02,1,True)
c((.075,.42,-.185),(.085,.29,-.135),.098,.062,'thigh_',.05,.72,True); c((.085,.29,-.14),(.078,.165,-.262),.060,.028,'gask_',.04,.8,True); c((.078,.165,-.268),(.075,.055,-.250),.027,.026,'hcan_',.025,1,True)
for z,b in((.190,'can_'),(-.236,'hcan_')):
    e((.075,.032,z+.004),(.034,.028,.042),b,.02,1)
    for i in(-1.5,-.5,.5,1.5): e((.075+i*.0165,.022,z+.036-abs(i)*.006),(.0098,.018,.020),b,.008,1)
tl=[(0,.525,-.285),(0,.60,-.345),(.006,.675,-.335),(.016,.71,-.265),(.028,.685,-.195),(.036,.63,-.185)]; tr=[.040,.050,.054,.052,.046,.026]; tb=['tail','tail','tail2','tail2','tail3']
for i in range(5): c(tl[i],tl[i+1],tr[i],tr[i+1],tb[i],.04)
bones=['body','neck','head']; rest=dict(body=(0,.44,0),neck=(0,.50,.17),head=(0,.65,.31),tail=(0,.515,-.27),tail2=(0,.61,-.345),tail3=(.02,.70,-.235)); par=dict(body=None,neck='body',head='neck',tail='body',tail2='tail',tail3='tail2')
J=dict(ear=((.058,.762,.332),'head'),fore=((.078,.42,.155),'body'),can=((.075,.142,.168),'fore'),thigh=((.075,.42,-.185),'body'),gask=((.085,.285,-.138),'thigh'),hcan=((.078,.165,-.266),'gask'))
for k in('L','R'):
    for n,(p,q) in J.items(): b=n+'_'+k; bones.append(b); rest[b]=(p[0]*(1 if k=='L' else -1),p[1],p[2]); par[b]=q if q in('body','head') else q+'_'+k
bones+=['tail','tail2','tail3']; O=Out(bones,rest,par); lo,hi=(-.20,-.015,-.44),(.20,.88,.58)
v,N,f,a,o,w=skin(S,bones,lo,hi,.0042,7600,.014); v[:,1]=np.maximum(v[:,1],0); x,y,z=v.T
red,cr=V(186,112,54),V(240,226,202); nz=noise(v,30,1)*.012+noise(v,80,2)*.005; col=np.tile(red,(len(v),1)); col=mix(col,V(120,66,34),ss(.50,.58,y+nz)*(z<.2)*(abs(x)<.09)*.55)
u=N[:,1]; col=mix(col,cr,ss(-.05,-.45,u+nz*8)*(y>.12)); col=mix(col,cr,ss(.17,.24,z+nz)*ss(.60,.54,y+nz)*ss(.2,.6,N[:,2]+.1)); col=mix(col,cr,ss(.24,.13,y+nz*1.5)); hd=(z>.34)&(y>.58)
col=mix(col,cr,ss(.42,.46,z+nz-.35*np.clip(y-.69,0,1))*ss(.708,.688,y+nz*.6)*hd); col=mix(col,cr,ss(.690,.665,y+nz)*hd*ss(.03,.055,abs(x)+(z>.40)*.03)); col=mix(col,cr,ss(.014,.008,np.hypot(np.hypot(abs(x)-.031,(y-.742)),(z-.418)*.5))*hd)
tb_=np.isin(o[:,0],[bones.index(b) for b in('tail','tail2','tail3')]); inner=ss(.055,.030,np.hypot(y-.625,z+.265)); col=mix(col,cr,inner*tb_); nose=ss(.017,.010,np.hypot(np.hypot(x,(y-.676)*1.15),z-.532))*.6; mouth=ss(.007,.001,abs(y-.638-.012*ss(.02,.045,abs(x))))*ss(.455,.47,z)*.55; eyr=ss(.0155,.011,np.hypot(np.hypot(abs(x)-.044,y-.708),(z-.436)*.6)); pads=(y<.006)
dk=np.maximum.reduce([nose,mouth*.85,eyr*.95,pads*1.]); col=mix(col,V(26,20,20),dk); inear=((y>.768)&(N[:,2]>.5)&(z>.335)&(abs(x)>.04)); col=mix(col,V(214,176,150),inear*.8)
col*=(1+noise(v,60,3)*.04)[:,None]; fur=.030+0*x; fur=np.where(tb_,.046,fur); fur=mix(fur[:,None],V(.040),ss(.10,.0,abs(np.hypot(y-.54,z-.24)))*1.)[:,0]; fur=np.where(hd,.011,fur); fur*=np.clip(.25+ss(.10,.34,y)*.75,0,1); fur=np.where(hd&(z>.44),.004,fur); fur=np.where((y>.765)&(z>.2),.006,fur); fur*=1-dk
uv=np.c_[fur/.05,np.zeros(len(v))]; O.add('skin',v,N,f,col,a,o,w,uv)
exec(open('horse.py').read().split('# eyes\n')[1].split('P=[];Q=[];F=[]\n')[0])
P=[];Q=[];F=[]
for m in(1,-1): p,q,ff=ball((m*.0425,.708,.4335),.0105);F.append(ff+sum(map(len,P)));P.append(p);Q.append(q)
p,q,ff=ball((0,.675,.531),.0165); p=(p-V(0,.675,.531))*V(1.12,.82,.72)+V(0,.675,.531); F.append(ff+sum(map(len,P)));P.append(p);Q.append(q)
P,Q,F=map(np.concatenate,(P,Q,F));F=orient(P,F,Q);hb=np.zeros((len(P),4),int);hb[:,0]=bones.index('head');hw=np.zeros((len(P),4));hw[:,0]=1;O.add('eye',P,Q,F,np.where(P[:,2:]>.5,V(16,13,13),V(34,17,9)),np.ones(len(P)),hb,hw)
nk=V(0,.44,.52)/np.linalg.norm([.44,.52])
def collar(P,D): t=(P-V(0,.565,.255))@(V(0,.74,.67)); return np.maximum(np.maximum(D-.017,np.abs(t)-.013),.40-P[...,1])
v,N,f,a,o,w=skin(S,bones,lo,hi,.0045,1500,.014,collar); f=f[field(S,v[f].mean(1))>.004]; O.add('collar',v,N,f,np.tile(V(172,34,28),(len(v),1)),np.maximum(a,.6),o,w)
O.save(sys.argv[1])
