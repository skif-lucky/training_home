import bpy,time,numpy as np,re
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
T=time.time()
def P(*a): print('Q',round(time.time()-T,1),*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
for f in ('w/clean.blend','w/skin.blend'):
    with bpy.data.libraries.load(f) as (a,b): b.objects=a.objects
S=bpy.context.scene
O=[o for o in bpy.data.objects if o.get('kind')]
def arr(me,k='co'):
    c=np.empty(len(me.vertices)*3,'f');(me.vertices if k=='co' else me.vertex_normals).foreach_get('co' if k=='co' else 'vector',c);return c.reshape(-1,3)
def faces(me):
    me.calc_loop_triangles();t=np.empty(len(me.loop_triangles)*3,'i');me.loop_triangles.foreach_get('vertices',t);return t.reshape(-1,3)
def ss(x,a,b): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
sk=bpy.data.objects['skin'].data
# subdivide skin smooth
o=bpy.data.objects['skin'];S.collection.objects.link(o);m=o.modifiers.new('s','SUBSURF');m.levels=2
sk=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
v=arr(sk);n=arr(sk,'n')
full=np.zeros(len(v))                       # 1 = keep real skin
full=np.maximum(full,ss(v[:,2],1.475,1.53)*(np.abs(v[:,0])<.12)) # head
hand=(np.abs(v[:,0])>.2)&(v[:,2]<.9); full=np.where(hand,np.maximum(full,1-ss(v[:,2],.815,.865)),full)
full=np.where(v[:,2]<.2,np.maximum(full,1-ss(v[:,2],.05,.13)),full)
base=np.where(v[:,2]>1.42,.008,np.where((np.abs(v[:,0])>.175)&(v[:,2]<1.36)&(v[:,2]>.8),.009,np.where(v[:,2]<.45,.009,.012)))
base=np.where((v[:,2]>.93)&(v[:,2]<1.12)&(v[:,1]>.02),.009,base)      # skin sinks a little between the muscles
shrink=base*1.4*(1-full)
sv=v-n*shrink[:,None]
V=[sv];F=[faces(sk)];off=len(sv)
drop=('Fascia','Bursa','Text','Articular capsule','Phonation','Diaphragm')
names=[];tris=[];ids=[]
def use(o):
    nm=o.name[2:]
    if o['kind']=='M':
        if o['mat'] in drop or 'ascia' in nm or 'septum' in nm or nm.endswith('.g') or 'bursa' in nm.lower() or 'retinaculum' in nm or 'superficial transverse' in nm.lower(): return False
        if 'Platysma' in nm or 'remaster' in nm or 'Pubic' in nm: return False
        c=arr(o.data).mean(0); return True
    if o['kind']=='B': return bool(re.match(r'(Patella|Clavicle|Tibia|Fibula|Ulna|Radius|Humerus|Femur|Scapula|.*ternum|Manubrium|Body of sternum|.*ib|Costal|Hip bone)',nm)) and not nm.endswith(('.g','.t','.j'))
    return False
mus=[]
for o in O:
    if use(o):
        a=arr(o.data);f=faces(o.data)
        # signed volume
        p=a[f];vol=np.einsum('ij,ij->i',p[:,0],np.cross(p[:,1],p[:,2])).sum()/6
        if vol<0: f=f[:,::-1]
        zc=a.mean(0)
        if a[:,2].min()>1.49 and o['kind']=='M': continue   # face muscles: use the skin of head
        if o['kind']=='M' and a[:,2].max()<.085: continue
        if o['kind']=='M' and a[:,2].max()<.85 and abs(a[:,0]).min()>.2: continue
        if o['kind']=='M' and o['mat'] not in('Tendon','Ligament'):
            tm=bpy.data.meshes.new('t');tm.from_pydata(a.tolist(),[],f.tolist());nn=arr(tm,'n')
            q=a[f];th=2*abs(vol)/np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1).sum()*2
            big=re.search('eltoid|iceps|rachialis|ectoralis|lute|astus|ectus fem|emi(t|m)|dductor (m|l)|astrocn|oleus|rachiorad|arpi|igitorum|atissimus|rapezius|Teres|nfrasp',nm:=o.name)
            a=a+nn*np.clip(th*.45,.0005,.0035 if big else .001)
            bpy.data.meshes.remove(tm)
        V.append(a);F.append(f+off);off+=len(a);mus.append(o.name)
P(len(mus),off,[m for m in mus if m[0]=='B' and not m.endswith('.l')][:40])
V=np.concatenate(V);F=np.concatenate(F)
me=bpy.data.meshes.new('all');me.from_pydata(V.tolist(),[],F.tolist())
o=bpy.data.objects.new('all',me);S.collection.objects.link(o)
m=o.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=.0021;m.adaptivity=0
bm=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));P('remesh',len(bm.vertices))
# keep the biggest shell
import bmesh
b=bmesh.new();b.from_mesh(bm);b.verts.ensure_lookup_table();seen=np.zeros(len(b.verts),bool);best=[]
for v0 in b.verts:
    if seen[v0.index]: continue
    st=[v0];seen[v0.index]=True;c=[]
    while st:
        q=st.pop();c.append(q.index)
        for e in q.link_edges:
            w=e.other_vert(q)
            if not seen[w.index]: seen[w.index]=True;st.append(w)
    if len(c)>len(best): best=c
kp=np.zeros(len(b.verts),bool);kp[best]=True
bmesh.ops.delete(b,geom=[v for v in b.verts if not kp[v.index]],context='VERTS');b.to_mesh(bm);b.free()
P('main shell',len(bm.vertices))
x=bpy.data.objects.new('body',bm);bpy.data.libraries.write('w/body.blend',{x})
import json;json.dump(mus,open('w/mus.json','w'))
