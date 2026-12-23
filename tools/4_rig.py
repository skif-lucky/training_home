# rest joints from the bones, heat weights on a light copy, transfer to the full mesh
import bpy,time,numpy as np,json
from mathutils import Vector
T=time.time()
def P(*a): print('Q',round(time.time()-T,1),*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
for f in ('w/clean.blend','w/body.blend'):
    with bpy.data.libraries.load(f) as (a,b): b.objects=a.objects
S=bpy.context.scene;D=bpy.data.objects
def arr(me):
    c=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',c);return c.reshape(-1,3).astype(float)
def bone(n): return arr(D['B|'+n].data)
def ends(n,k=.06):
    c=bone(n);d=np.linalg.svd(c-c.mean(0),full_matrices=False)[2][0]
    if d[2]>0: d=-d          # from top to bottom
    t=(c-c.mean(0))@d;L=t.max()-t.min()
    return c[t<t.min()+k*L].mean(0),c[t>t.max()-k*L].mean(0)
B={}
def add(n,h,t,p): B[n]=(np.array(h,float),np.array(t,float),p)
c=lambda n:bone(n).mean(0)
hip={};
fr=bone('Femur.r');head=fr[(fr[:,0]>fr[:,0].max()-.035)&(fr[:,2]>.8)].mean(0)
kn_r=fr[fr[:,2]<.465].mean(0);tib=bone('Tibia.r');tal=c('Talus.r')
hu=bone('Humerus.r');hh=hu[(hu[:,2]>1.36)&(hu[:,0]>-.185)].mean(0)
el=hu[hu[:,2]<1.115].mean(0);wr=c('Lunate bone.r')
y0=c('Vertebra L3')
def sagit(v): return [0,v[1],v[2]]
p0=sagit(c('Vertebra L5'));p1=sagit(c('Vertebra L2'));p2=sagit(c('Vertebra T10'));p3=sagit(c('Vertebra T3'));p4=sagit(c('Vertebra C7'));p5=sagit(c('Atlas (C1)'))
add('pelvis',p0,[0,0.02,.80],None);add('spine1',p0,p1,'pelvis');add('spine2',p1,p2,'spine1');add('chest',p2,p4,'spine2');add('neck',p4,p5,'chest');add('head',p5,[0,p5[1],1.72],'neck')
cl=bone('Clavicle.r');ci=cl[cl[:,0]>cl[:,0].max()-.012].mean(0)
F={'thumb':'first','index':'second','middle':'third','ring':'fourth','little':'fifth'}
def mir(v): return np.array(v)*[-1,1,1]
R={}
R['clav']=(ci,hh,'chest');R['arm']=(hh,el,'clav');R['fore']=(el,wr,'arm')
kk=bone('Third metacarpal bone.r');R['hand']=(wr,ends('Third metacarpal bone.r')[1],'fore')
for f,o in F.items():
    segs=[]
    if f=='thumb': segs.append(ends('First metacarpal bone.r'))
    ps=['Proximal','Middle','Distal'] if f!='thumb' else ['Proximal','Distal']
    for q in ps: segs.append(ends(f'{q} phalanx of {o} finger of hand.r'))
    par='hand'
    for i,(a,b) in enumerate(segs):
        if i+1<len(segs): b=(b+segs[i+1][0])/2
        if i: a=R[par][1]
        R[f'{f}{i}']=(a,b,par);par=f'{f}{i}'
R['thigh']=(head,kn_r,'pelvis');an=tal+[0,0,.0];R['shin']=(kn_r,an,'thigh')
ball=np.array([-.112,-.062,.022]);R['foot']=(an,ball,'shin');R['toe']=(ball,[-.108,-.125,.015],'foot')
for n,(h,t,p) in R.items():
    add(n+'.r',h,t,p+'.r' if p in R else p);add(n+'.l',mir(h),mir(t),p+'.l' if p in R else p)
json.dump({k:[v[0].tolist(),v[1].tolist(),v[2]] for k,v in B.items()},open('w/rig.json','w'))
for k,v in B.items():
    if not k.endswith('.l'): P(k,v[0].round(3).tolist(),v[1].round(3).tolist())
ad=bpy.data.armatures.new('rig');ao=D.new('rig',ad);S.collection.objects.link(ao)
bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT')
for n,(h,t,p) in B.items():
    b=ad.edit_bones.new(n);b.head=Vector(h);b.tail=Vector(t)
    if p: b.parent=ad.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
body=D['body'];S.collection.objects.link(body)
m=body.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=.006
lo=D.new('lo',bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get())));S.collection.objects.link(lo)
body.modifiers.clear();P('lo',len(lo.data.vertices))
bpy.ops.object.select_all(action='DESELECT');lo.select_set(True);ao.select_set(True);bpy.context.view_layer.objects.active=ao
bpy.ops.object.parent_set(type='ARMATURE_AUTO');P('heat')
names=[g.name for g in lo.vertex_groups];W=np.zeros((len(lo.data.vertices),len(names)),'f')
for v in lo.data.vertices:
    for g in v.groups: W[v.index,g.group]=g.weight
P('unweighted',(W.sum(1)<.01).sum(),len(W))
np.savez('w/lo.npz',v=arr(lo.data),w=W,names=names,hi=arr(body.data))
