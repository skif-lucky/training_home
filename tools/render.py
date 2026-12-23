# usage: final.py out_prefix width samples view[,view] [pose]
import bpy,sys,numpy as np
from mathutils import Vector,Matrix
out,WD,SP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);views=sys.argv[4].split(',')
VIEWS={'side':(0,3),'angle':(48,12),'front':(90,4)}
bpy.ops.wm.read_factory_settings(use_empty=True)
z=np.load('w/prep.npz');po=np.load('w/posed.npz');Q=z['Q'];S=bpy.context.scene;D=bpy.data
with D.libraries.load('w/clean.blend') as (a,b): b.objects=['S|Hairs of head']
hair0=D.objects['S|Hairs of head'].data
class N:
    def __init__(s,name):
        s.m=D.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.b=s.t.nodes['Principled BSDF']
    def n(s,k,**p):
        x=s.t.nodes.new(k);[setattr(x,a,b) for a,b in p.items()];return x
    def l(s,a,b): s.t.links.new(a,b)
lin=lambda h,k=1:tuple(k*(((c/255+.055)/1.055)**2.4 if c>10 else c/3294.6) for c in bytes.fromhex(h))
SKIN=lin('fef5e4',.86);HAIR=lin('814000',.75)
def simple(n,c,r,metal=0,coat=0):
    x=N(n);x.b.inputs['Base Color'].default_value=(*(c if isinstance(c,tuple) else (c,c,c*1.04)),1);x.b.inputs['Roughness'].default_value=r;x.b.inputs['Metallic'].default_value=metal;x.b.inputs['Coat Weight'].default_value=coat;return x.m
def bodymat():
    x=N('body');A=lambda n:x.n('ShaderNodeAttribute',attribute_name=n)
    fib,kind,cl=A('fib'),A('kind'),A('cloth')
    def noise(scale,vec,det=2):
        mp=x.n('ShaderNodeMapping');mp.inputs['Scale'].default_value=vec;x.l(fib.outputs['Vector'],mp.inputs['Vector'])
        no=x.n('ShaderNodeTexNoise');no.inputs['Scale'].default_value=scale;no.inputs['Detail'].default_value=det;x.l(mp.outputs[0],no.inputs['Vector']);return no.outputs[0]
    def math(op,a,b):
        m=x.n('ShaderNodeMath',operation=op)
        for i,v in enumerate((a,b)):
            if isinstance(v,(int,float)): m.inputs[i].default_value=v
            else: x.l(v,m.inputs[i])
        return m.outputs[0]
    def rng(v,a,b,c,d):
        m=x.n('ShaderNodeMapRange');x.l(v,m.inputs[0])
        for i,q in enumerate((a,b,c,d)): m.inputs[i+1].default_value=q
        return m.outputs[0]
    f=math('ADD',math('MULTIPLY',noise(1,(9,190,190)),.65),math('MULTIPLY',noise(1,(16,420,420)),.35))
    mus=rng(kind.outputs['Fac'],.0,.9,1,0)           # 1 on muscle, 0 on skin
    ten=rng(kind.outputs['Fac'],2,3,0,1)
    clo=rng(cl.outputs['Fac'],.42,.58,0,1)
    geo=x.n('ShaderNodeNewGeometry');cav=rng(geo.outputs['Pointiness'],.40,.53,.45,1.06)
    ao=x.n('ShaderNodeAmbientOcclusion',samples=8);ao.inputs['Distance'].default_value=.045;aof=rng(ao.outputs['AO'],.25,.95,.45,1)
    st=rng(f,.36,.64,.90,1.05);stm=math('ADD',math('MULTIPLY',st,mus),math('SUBTRACT',1,mus))
    c=math('MULTIPLY',stm,math('MULTIPLY',cav,aof))
    def mix(f,a,b):
        m=x.n('ShaderNodeMix',data_type='RGBA');x.l(f,m.inputs[0])
        for i,v in((6,a),(7,b)):
            if isinstance(v,tuple): m.inputs[i].default_value=(*v,1)
            else: x.l(v,m.inputs[i])
        return m.outputs[2]
    he=A('zone').outputs['Fac'];tone=mix(rng(he,.50,.88,0,1),(.95,.50,.02),(.80,.022,.012))     # yellow -> red
    al=math('MULTIPLY',rng(he,.06,.55,0,.97),math('SUBTRACT',1,math('MULTIPLY',clo,.22)))
    col=mix(al,mix(clo,SKIN,(.018,.018,.019)),tone);x.l(math('SUBTRACT',.45,math('MULTIPLY',clo,.33)),x.b.inputs['Specular IOR Level'])
    sh=x.n('ShaderNodeVectorMath',operation='SCALE');x.l(col,sh.inputs[0]);x.l(c,sh.inputs['Scale']);x.l(sh.outputs[0],x.b.inputs['Base Color'])
    x.l(math('ADD',.46,math('MULTIPLY',clo,.35)),x.b.inputs['Roughness'])
    bp=x.n('ShaderNodeBump');bp.inputs['Distance'].default_value=.0035;x.l(math('MULTIPLY',math('MULTIPLY',mus,math('SUBTRACT',1,clo)),.22),bp.inputs['Strength']);x.l(f,bp.inputs['Height']);x.l(bp.outputs[0],x.b.inputs['Normal'])
    return x.m
MB=bodymat();MH=simple('hair',HAIR,.6);MH.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.12;MP=simple('plate',.045,.38,0,.25);MG=simple('grip',.35,.3,1)
def link(me,m):
    o=D.objects.new('o',me);S.collection.objects.link(o);me.materials.clear();me.materials.append(m);return o
def body(V):
    me=D.meshes.new('m');me.vertices.add(len(V));me.vertices.foreach_set('co',V.ravel());me.loops.add(Q.size);me.loops.foreach_set('vertex_index',Q.ravel());me.polygons.add(len(Q));me.polygons.foreach_set('loop_start',np.arange(len(Q))*4);me.polygons.foreach_set('loop_total',np.full(len(Q),4));me.update();me.polygons.foreach_set('use_smooth',np.ones(len(Q),bool))
    for k,t in(('fib','FLOAT_VECTOR'),('kind','FLOAT'),('cloth','FLOAT'),('zone','FLOAT')):
        me.attributes.new(k,t,'POINT').data.foreach_set('vector' if t!='FLOAT' else 'value',(po if k=='zone' else z)[k].astype('f').ravel())
    return link(me,MB)
def cyl(c,u,h,r,m,bev=.004):
    bpy.ops.mesh.primitive_cylinder_add(vertices=72,radius=r,depth=h);o=bpy.context.object;o.matrix_world=Matrix.Translation(Vector(c))@Vector(u).to_track_quat('Z','Y').to_matrix().to_4x4()
    b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;b.limit_method='ANGLE';o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
    return o
def bell(c,u):
    c=np.array(c);u=np.array(u);r=[cyl(c,u,.36,.0135,MG)]
    for s in(-1,1): r+=[cyl(c+u*s*d,u,t,q,MP) for d,t,q in((.108,.030,.082),(.139,.028,.070))]+[cyl(c+u*s*.162,u,.016,.024,MG)]
    return r
S.render.engine='CYCLES';S.cycles.samples=SP;S.cycles.use_adaptive_sampling=True;S.cycles.use_denoising=True;S.cycles.denoiser='OPENIMAGEDENOISE';S.cycles.max_bounces=4
S.view_settings.view_transform='Standard';S.render.film_transparent=True
H=round(WD*575/320);S.render.resolution_x=WD;S.render.resolution_y=H
w=D.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.68,.67,.66,1);w.node_tree.nodes['Background'].inputs[1].default_value=.26
cam=D.cameras.new('c');co=D.objects.new('c',cam);S.collection.objects.link(co);S.camera=co;cam.sensor_fit='VERTICAL';cam.angle_y=2*np.arctan(.208/2)
def area(e,s):
    l=D.lights.new('a','AREA');l.energy=e;l.size=s;o=D.objects.new('a',l);S.collection.objects.link(o);return o
key,fill,rim,rim2=area(96,.9),area(5,3),area(45,1.2),area(24,1.2)
bpy.ops.mesh.primitive_plane_add(size=12);fl=bpy.context.object;fl.is_shadow_catcher=True
from PIL import Image
bg=np.array([33,35,39.])
def shot(v,i):
    a,e=np.radians(VIEWS[v]);d=Vector((-np.cos(a)*np.cos(e),-np.sin(a)*np.cos(e),np.sin(e)));t=Vector((0,-.03,.875))
    co.location=t+d*9;co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();r=(-d).cross(Vector((0,0,1))).normalized();up=Vector((0,0,1))
    for o,p in((key,d*1.15-r*1.9+up*2.2),(fill,d*2.6+r*2.4+up*.2),(rim,-d*2.0+r*1.7+up*1.5),(rim2,-d*2.0-r*1.9+up*1.0)):
        o.location=t+p;o.rotation_euler=(-p).to_track_quat('-Z','Y').to_euler()
    f=out+f'_{v}{i}.png';S.render.filepath=f;bpy.ops.render.render(write_still=True)
    im=np.asarray(Image.open(f)).astype(float);al=im[...,3:]/255
    r=lambda n,k:np.clip(np.minimum(np.arange(n),n-1-np.arange(n))/k,0,1)   # shadows fade out at the edges
    al=al*(r(WD,WD*.11)[None,:]*np.clip((H-1-np.arange(H))/(H*.012),0,1)[:,None])[...,None]
    return im[...,:3]*al+bg*(1-al)
res={v:[] for v in views}
for i in [int(c) for c in(sys.argv[5] if len(sys.argv)>5 else '01')]:
    obs=[body(po[f'v{i}'])];h=hair0.copy();M=po[f'head{i}'];h.transform(Matrix([*M.tolist(),[0,0,0,1]]));o=link(h,MH);obs.append(o)
    for p in h.polygons:p.use_smooth=True
    for b in po[f'bells{i}']: obs+=bell(b[:3],b[3:])
    for v in views: res[v].append(shot(v,i))
    for o in obs: D.objects.remove(o)
for v in views: Image.fromarray(np.clip(np.concatenate(res[v],1),0,255).astype('uint8')).save(f'{out}-{v}.png')
