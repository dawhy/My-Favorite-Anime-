"""NVIDIA Newton cloth: garment.npz in (V,F,pin,body) -> draped vertices out. z up, metres."""
import sys,time,numpy as np,warp as wp,newton
wp.config.quiet=True
d=np.load(sys.argv[1]); V=d['V'].astype('f'); F=d['F'].astype(int); pin=d['pin']; BV=d['BV'].astype('f'); BF=d['BF'].astype(int); secs=float(sys.argv[3]) if len(sys.argv)>3 else 1.; t0=time.time()
b=newton.ModelBuilder(); newton.solvers.SolverVBD.register_custom_attributes(b) if hasattr(newton.solvers.SolverVBD,'register_custom_attributes') else 0
b.add_cloth_mesh(pos=wp.vec3(0,0,0),rot=wp.quat_identity(),scale=1.,vel=wp.vec3(0,0,0),vertices=[wp.vec3(*map(float,v)) for v in V],indices=F.ravel().tolist(),density=.25,tri_ke=2e3,tri_ka=2e3,tri_kd=1e-1,edge_ke=float(d['bend']),edge_kd=1e-3,particle_radius=.006)
cfg=newton.ModelBuilder.ShapeConfig(ke=2e4,kd=1e-1,mu=.5); b.add_shape_mesh(body=-1,mesh=newton.Mesh(BV,BF.ravel()),cfg=cfg)
for i in np.where(pin>=.99)[0]: b.particle_mass[int(i)]=0.; b.particle_flags[int(i)]=int(b.particle_flags[int(i)])&~int(newton.ParticleFlags.ACTIVE)
b.color(include_bending=True); m=b.finalize(device='cpu'); m.soft_contact_ke=2e4; m.soft_contact_kd=1e-1; m.soft_contact_mu=.5
s=newton.solvers.SolverVBD(m,iterations=8,particle_enable_self_contact=True,particle_self_contact_radius=.004,particle_self_contact_margin=.006,particle_enable_tile_solve=False)
a,c=m.state(),m.state(); ctl=m.control(); cp=newton.CollisionPipeline(m); con=cp.contacts(); dt=1/240; n=int(secs*240)
for k in range(n):
    if k%4==0: cp.collide(a,con)
    a.clear_forces(); s.step(a,c,ctl,con,dt); a,c=c,a
    if k%8==0: a.particle_qd.assign(a.particle_qd.numpy()*.9)
Q=a.particle_q.numpy(); print('newton',len(V),'pts',round(time.time()-t0,1),'s finite',np.isfinite(Q).all(),'moved',np.abs(Q-V).max()); np.save(sys.argv[2],Q)
