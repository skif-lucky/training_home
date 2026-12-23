import bpy
bpy.ops.wm.open_mainfile(filepath='x/z/Z-Anatomy/Startup.blend',load_ui=False,use_scripts=False)
C=bpy.data.collections
def rec(c):
    for o in c.objects: yield o
    for k in c.children: yield from rec(k)
out=set();dg=bpy.context.evaluated_depsgraph_get()
for n,t in [('4: Muscular system','M'),('9: Regions of human body','S'),('1: Skeletal system','B')]:
    for o in list(rec(C[n])):
        if o.type!='MESH' or len(o.data.polygons)<=5: continue
        me=o.data.copy();me.transform(o.matrix_world)
        if o.matrix_world.determinant()<0: me.flip_normals()
        mt=o.data.materials[0].name if o.data.materials and o.data.materials[0] else '-'
        me.materials.clear()
        x=bpy.data.objects.new(t+'|'+o.name,me);x['mat']=mt;x['kind']=t;out.add(x)
bpy.data.libraries.write('w/clean.blend',out,fake_user=True);print('OBJ',len(out))
