# weights, muscle ids, fibre coordinates, shorts, delta-mush data for the full mesh
import bpy,json,time,re,numpy as np,scipy.sparse as sp
from scipy.spatial import cKDTree
T=time.time()
def P(*a): print('Q',round(time.time()-T,1),*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
for f in ('w/clean.blend','w/body.blend'):
    with bpy.data.libraries.load(f) as (a,b): b.objects=a.objects
D=bpy.data.objects
def arr(me):
    c=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',c);return c.reshape(-1,3).astype(float)
me=D['body'].data;V=arr(me);me.calc_loop_triangles()
F=np.empty(len(me.loop_triangles)*3,'i');me.loop_triangles.foreach_get('vertices',F);F=F.reshape(-1,3)
Q=np.empty(len(me.loops),'i');me.loops.foreach_get('vertex_index',Q);Q=Q.reshape(-1,4) if len(Q)==4*len(me.polygons) else None
P(len(V),'quads',Q is not None)
E=np.empty(len(me.edges)*2,'i');me.edges.foreach_get('vertices',E);E=E.reshape(-1,2)
n=len(V);A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(n,n)).tocsr()
L=sp.diags(1/np.maximum(A.sum(1).A1,1))@A
z=np.load('w/lo.npz');names=list(z['names']);rig=json.load(open('w/rig.json'))
d,i=cKDTree(z['v']).query(V,k=6,workers=-1);w=1/(d+1e-3)**2;w/=w.sum(1)[:,None]
W=np.einsum('ij,ijk->ik',w,z['w'][i]);W/=W.sum(1)[:,None]
body=np.abs(V[:,0])<.215
for k in range(12):W=np.where((V[:,2]>.87)[:,None],L@W,W)
# thighs belong to their own side only
for s,sg in(('.r',-1),('.l',1)):
    for b in('thigh','shin','foot','toe'):
        j=names.index(b+s);W[:,j]*=np.clip((V[:,0]*sg+.012)/.024,0,1)
W/=W.sum(1)[:,None]
# buttocks and lower back belong to the pelvis: a bent hip must not pull them out
back=np.clip((V[:,1]+.01)/.05,0,1);top=.915+.0*back;bot=.80-.05*back
u=np.clip((top-V[:,2])/(top-bot),0,1);cap=u*u*(3-2*u)
for k in range(60):cap=L@cap
hj=[names.index('thigh.r'),names.index('thigh.l')];pj=names.index('pelvis');near=V[:,2]>.70
hs=W[:,hj].sum(1);f=np.where(near&(np.abs(V[:,0])<.215),np.minimum(1,cap/np.maximum(hs,1e-6)),1);lost=hs*(1-f);W[:,hj]*=f[:,None];W[:,pj]+=lost
# the side of the body must not follow the raised arm: below the armpit the arms are separate pieces of the mesh
from scipy.sparse.csgraph import connected_components
cut=(V[:,2]<1.20)&(V[:,2]>.95);ii=np.flatnonzero(cut);cc,lab=connected_components(A[ii][:,ii],directed=False)
x0=np.array([np.abs(V[ii[lab==q],0]).min() for q in range(cc)]);torso=np.zeros(n,bool);torso[ii]=x0[lab]<.05
P('pieces',cc,np.bincount(lab).tolist()[:6],torso.sum())
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
ax_=np.abs(V[:,0]);keep=np.where(V[:,2]<1.20,1.-torso,np.maximum(ss(ax_,.160,.185),ss(ax_,.04,.178)*ss(V[:,2],1.14,1.31)))      # the chest and the back follow the shoulder softly
for k in range(200):keep=L@keep
aj=[j for j,b in enumerate(names) if b[:-2] in('arm','fore','hand')];cj=names.index('chest')
lost=(W[:,aj]*(1-keep)[:,None]).sum(1);W[:,aj]*=keep[:,None];W[:,cj]+=lost
# forearm twist
for s in('.r','.l'):
    h,t=np.array(rig['fore'+s][0]),np.array(rig['fore'+s][1]);u=np.clip(((V-h)@(t-h))/((t-h)@(t-h)),0,1);u=np.clip((u-.1)/.85,0,1)
    j=names.index('fore'+s);names.append('twist'+s);W=np.c_[W,W[:,j]*u];W[:,j]*=1-u
P('weights')
# muscle ids
mus=json.load(open('w/mus.json'));pts=[];pid=[]
fan={'ectoralis major':('arm',.18),'atissimus':('arm',.25),'cromial part of delt':('arm',.55),'lavicular part of delt':('arm',.55),'spinal part of delt':('arm',.55),'rapezius':None}
ax=[];org=[]
for k,m in enumerate(mus):
    a=arr(D[m].data);pts.append(a);pid.append(np.full(len(a),k));c=a.mean(0);u,s,vt=np.linalg.svd(a-c,full_matrices=False);ax.append(vt);org.append(c)
pts=np.concatenate(pts);pid=np.concatenate(pid);d,i=cKDTree(pts).query(V,workers=-1);mid=pid[i];skin=d>.009
fib=np.zeros((n,3));ax=np.array(ax);org=np.array(org)
loc=np.einsum('nij,nj->ni',ax[mid],V-org[mid]);fib[:]=loc
tend=np.array([D[m]['mat'] in('Tendon','Ligament') or m[0]=='B' for m in mus])
for k,m in enumerate(mus):
    for key,v in fan.items():
        if key in m and v:
            s=m[-2:];h,t=np.array(rig['arm'+s][0]),np.array(rig['arm'+s][1]);c=h+(t-h)*v[1];j=mid==k;q=V[j]-c;r=np.linalg.norm(q,axis=1)
            nr=ax[k][2];e1=ax[k][0];e2=np.cross(nr,e1);fib[j]=np.c_[r,np.arctan2(q@e2,q@e1)*.13,q@nr*.3]
fib+=mid[:,None]*np.array([.37,.61,.83])
kind=np.where(skin,1.,0.);kind=np.where(~skin&tend[mid],.5,kind)
handfoot=(V[:,2]>1.5)|((np.abs(V[:,0])>.2)&(V[:,2]<.85))|(V[:,2]<.07);kind=np.where(handfoot,1.,0.)
for k in range(60):kind=L@kind
P('ids',skin.mean())
# smooth skin and some extra volume (head, hands and feet stay)
def nrm0(X):
    N=np.zeros_like(X);c=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]])
    for q in range(3):
        for r in range(3):N[:,r]+=np.bincount(F[:,q],c[:,r],n)
    return N/np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]
S0=V.copy();g=(1-kind)[:,None]
for k in range(110):S0=L@S0
vol=np.where(V[:,2]>1.44,0,np.where(np.abs(V[:,0])>.165,.0065,np.where(V[:,2]>1.17,.006,np.where(V[:,2]>.6,.002,.004))))*np.clip((V[:,2]-.12)/.12,0,1)*np.clip(np.where(np.abs(V[:,0])>.2,(V[:,2]-.9)/.1,1),0,1)
for k in range(150):vol=L@vol
kn=np.exp(-((V[:,2]-.468)/.030)**2)*np.clip((.03-V[:,1])/.03,0,1);sc=np.exp(-(((V[:,2]-1.405)/.028)**2))*np.clip((V[:,1]-.03)/.03,0,1)
lo=np.clip(kn*1.3+sc*1.2,0,1)[:,None]
for k in range(45):V=V+(L@V-V)*lo
S1=V.copy()
for k in range(16):S1=L@S1          # no fibres or grooves, only the soft shape of the body
V=V+(S0+(S1-S0)*1.45*(1-lo)+nrm0(S0)*vol[:,None]*.45-V)*g
# shorts
hem=.665+.0*V[:,0];zz=V[:,2];x=np.abs(V[:,0])
cloth=(zz>hem)&(zz<.975)&(x<.215)&~((x>.195)&(zz<.9))
arm=W[:,[names.index(b+s) for b in('arm','fore','twist','hand') for s in('.r','.l')]].sum(1)>.3
fing=W[:,[j for j,q in enumerate(names) if re.match('thumb|index|middle|ring|little',q)]].sum(1)>.05
cloth&=~arm&~fing
Vs=V.copy();msk=(zz>.60)&(zz<1.03)&~arm&~fing
for k in range(420):Vs=np.where(msk[:,None],L@Vs,Vs)
bm=bpy.data.meshes.new('t');bm.from_pydata(Vs.tolist(),[],F.tolist())
def nrm(X):
    N=np.zeros_like(X);c=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]])
    for q in range(3):
        for r in range(3):N[:,r]+=np.bincount(F[:,q],c[:,r],n)
    return N/np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]
C=cloth.astype(float)
C=L@(L@C)
N=nrm(Vs);out=((V-Vs)*N).sum(1);k=np.clip(out,-.0,.006)
for q in range(30):k=L@k
tgt=Vs+N*(k*1.2+.009)[:,None]
V2=V+(tgt-V)*C[:,None]
P('cloth',cloth.sum())
np.savez('w/prep.npz',V=V2,F=F,Q=Q,W=W.astype('f'),names=names,mid=mid,fib=fib,kind=kind,cloth=C,E=E)
P('done')
