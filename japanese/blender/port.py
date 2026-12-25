import who,sys
from who import *
bpy.context.preferences.edit.use_global_undo=False
n=sys.argv[1]; full=len(sys.argv)>2 and sys.argv[2]=='full'; t0=time.time(); s=reset(); s.cycles.max_bounces=5; s.cycles.transmission_bounces=2; s.cycles.glossy_bounces=2
if 'neon' in n: import women as who
d=load(n); H=getattr(who,n)(d); print(n,'built',round(time.time()-t0,1),flush=True)
c=H.c; ang=getattr(who,'ANG',{}).get(n,.45 if n!='master' else -.45); dist=1.9 if n=='neon_pink' else 1.5; look=c+np.array([0,0,-.045]); cam=look+np.array([np.sin(ang)*dist,-np.cos(ang)*dist,.05]); fv=17 if n!='neon_pink' else 19
if full: look=np.array([0,0,.9]); cam=np.array([2.2,-4.6,1.35]); fv=21
L=getattr(who,'LIGHT',{}).get(n) or ((c+[-.9,-1.2,.75],c,.7,26,(1,.93,.86)),(c+[1.5,-.9,.1],c,1.4,7,(.8,.9,1)),[(c+[.9,1.1,.7],c,.6,26,(1,.97,.94))])
if full: L=(([-2.2,-3,3],[0,0,1],1.4,240,(1,.94,.87)),([3,-2,1.5],[0,0,1],2,55,(.8,.9,1)),[([1.8,2.4,2.6],[0,0,1],1.2,180,(1,1,1))])
studio(cam,look,fv,tuple(int(x*float(os.environ.get('RS','1'))) for x in (400,560)) if not full else (330,620),*L,dof=(dist-.09,5.6) if 'neon' in n and not full else None,bg=getattr(who,'BG',{}).get(n,(.10,.10,.105)),amb=.2)
s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','1')); T=int(sys.argv[3]) if len(sys.argv)>3 else 40
f=f"pt/{n}{'_f' if full else ''}.png"; s.cycles.samples=T; s.cycles.adaptive_threshold=.05; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.render.filepath=os.path.abspath(f); bpy.ops.render.render(write_still=True); print(n,'done',round(time.time()-t0,1))
