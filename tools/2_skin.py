import bpy,bmesh,time,numpy as np
T=time.time()
def P(*a): print('Q',round(time.time()-T,1),*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load('w/clean.blend') as (a,b): b.objects=a.objects
S=bpy.context.scene
O=[o for o in bpy.data.objects if o.get('kind')]
def arr(me):
    c=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',c);return c.reshape(-1,3)
# skin shell
skip=('Hairs of','Eyelashes','Pubic hairs','Regions of human','Nail plate','Perionyx','Urogenital region','Anal region')
bm=bmesh.new();n=0
for o in O:
    if o['kind']=='S' and not o.name[2:].startswith(skip): bm.from_mesh(o.data);n+=1
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4)
be=[e for e in bm.edges if e.is_boundary];nm=[e for e in bm.edges if len(e.link_faces)>2]
P('skin',n,len(bm.verts),'boundary',len(be),'nonman',len(nm))
bmesh.ops.holes_fill(bm,edges=be,sides=0)
P('after fill',sum(e.is_boundary for e in bm.edges))
z=[tuple(round(c,3) for c in e.verts[0].co) for e in bm.edges if e.is_boundary][:12];P(z)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
me=bpy.data.meshes.new('skin');bm.to_mesh(me);P('vol',bm.calc_volume());bm.free()
sk=bpy.data.objects.new('skin',me)
# muscles closedness
op=[]
for o in O:
    if o['kind']=='M':
        bm=bmesh.new();bm.from_mesh(o.data);k=sum(e.is_boundary for e in bm.edges);v=bm.calc_volume(signed=True)
        if k or v<=0: op.append((o.name[2:],k,len(bm.edges),round(v*1e6,1)))
        bm.free()
P('open muscles',len(op),[x for x in op if not x[0].endswith('.l')])
bpy.data.libraries.write('w/skin.blend',{sk})
