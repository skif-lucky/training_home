# usage: render.py exercise out_prefix size samples view[,view] frame[,frame]
# every frame goes to <out_prefix>-<view>-<frame>.png; size 1 = full size, .3 = quick look
import bpy,sys,numpy as np
from mathutils import Vector,Matrix
EX,out,SZ,SP=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]);views=sys.argv[5].split(',')
bpy.ops.wm.read_factory_settings(use_empty=True)
z=np.load('w/prep.npz');po={k:v for f in __import__('glob').glob(f'w/posed-{EX}-*.npz') for k,v in np.load(f).items()};Q=z['Q'];MAT=bool(po['mat']);VIEWS={'side':(0,14),'angle':(48,24),'front':(90,20)} if MAT else {'side':(0,3),'angle':(48,12),'front':(90,4)};S=bpy.context.scene;D=bpy.data
with D.libraries.load('w/clean.blend') as (a,b): b.objects=['S|Hairs of head']
hair0=D.objects['S|Hairs of head'].data
class N:
    def __init__(s,name):
        s.m=D.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.b=s.t.nodes['Principled BSDF']
    def n(s,k,**p):
        x=s.t.nodes.new(k);[setattr(x,a,b) for a,b in p.items()];return x
    def l(s,a,b): s.t.links.new(a,b)
lin=lambda h,k=1:tuple(k*(((c/255+.055)/1.055)**2.4 if c>10 else c/3294.6) for c in bytes.fromhex(h))
SKIN=lin('fef5e4',.86);HAIR=lin('814000',.5)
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
    mus=rng(kind.outputs['Fac'],.0,.9,1,0)           # 1 on muscle, 0 on skin
    ten=rng(kind.outputs['Fac'],2,3,0,1)
    clo=rng(cl.outputs['Fac'],.42,.58,0,1)
    geo=x.n('ShaderNodeNewGeometry');cav=rng(geo.outputs['Pointiness'],.40,.52,.62,1.03)
    ao=x.n('ShaderNodeAmbientOcclusion',samples=3);ao.inputs['Distance'].default_value=.045;aof=rng(ao.outputs['AO'],.25,.95,.45,1)
    c=math('MULTIPLY',cav,aof)
    def mix(f,a,b):
        m=x.n('ShaderNodeMix',data_type='RGBA');x.l(f,m.inputs[0])
        for i,v in((6,a),(7,b)):
            if isinstance(v,tuple): m.inputs[i].default_value=(*v,1)
            else: x.l(v,m.inputs[i])
        return m.outputs[2]
    col=mix(clo,SKIN,(.018,.018,.019));    sh=x.n('ShaderNodeVectorMath',operation='SCALE');x.l(col,sh.inputs[0]);x.l(c,sh.inputs['Scale']);x.l(sh.outputs[0],x.b.inputs['Base Color'])
    x.l(math('ADD',.46,math('MULTIPLY',clo,.35)),x.b.inputs['Roughness'])
    return x.m
MB=bodymat();MH=simple('hair',HAIR,.6);MH.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.12;MP=simple('plate',.045,.38,0,.25);MG=simple('grip',.35,.3,1)
def link(me,m):
    o=D.objects.new('o',me);S.collection.objects.link(o);me.materials.clear();me.materials.append(m);return o
def body(V):
    me=D.meshes.new('m');me.vertices.add(len(V));me.vertices.foreach_set('co',V.ravel());me.loops.add(Q.size);me.loops.foreach_set('vertex_index',Q.ravel());me.polygons.add(len(Q));me.polygons.foreach_set('loop_start',np.arange(len(Q))*4);me.polygons.foreach_set('loop_total',np.full(len(Q),4));me.update();me.polygons.foreach_set('use_smooth',np.ones(len(Q),bool))
    for k,t in(('fib','FLOAT_VECTOR'),('kind','FLOAT'),('cloth','FLOAT')):
        me.attributes.new(k,t,'POINT').data.foreach_set('vector' if t!='FLOAT' else 'value',z[k].astype('f').ravel())
    return link(me,MB)
def cyl(c,u,h,r,m,bev=.004):
    bpy.ops.mesh.primitive_cylinder_add(vertices=72,radius=r,depth=h);o=bpy.context.object;o.matrix_world=Matrix.Translation(Vector(c))@Vector(u).to_track_quat('Z','Y').to_matrix().to_4x4()
    b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;b.limit_method='ANGLE';o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
    return o
def bell(c,u,held):
    c=np.array(c);u=np.array(u);k=.032 if held else 0;r=[cyl(c,u,.36-2*k,.0135,MG)]      # the pair has a shorter bar
    for s in(-1,1): r+=[cyl(c+u*s*(d-k),u,t,q,MP) for d,t,q in((.108,.030,.082),(.139,.028,.070))]+[cyl(c+u*s*(.162-k),u,.016,.024,MG)]
    return r
S.render.engine='CYCLES';S.cycles.samples=SP;S.cycles.use_adaptive_sampling=True;S.cycles.use_denoising=True;S.cycles.denoiser='OPENIMAGEDENOISE';S.cycles.max_bounces=2
S.view_settings.view_transform='Standard';S.render.film_transparent=True
w=D.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.68,.67,.66,1);w.node_tree.nodes['Background'].inputs[1].default_value=.26
cam=D.cameras.new('c');co=D.objects.new('c',cam);S.collection.objects.link(co);S.camera=co;cam.sensor_fit='VERTICAL';
def area(e,s):
    l=D.lights.new('a','AREA');l.energy=e;l.size=s;o=D.objects.new('a',l);S.collection.objects.link(o);return o
key,fill,rim,rim2=area(88,.8),area(5,3),area(45,1.2),area(24,1.2)
bpy.ops.mesh.primitive_plane_add(size=12);fl=bpy.context.object;fl.is_shadow_catcher=True;S.render.use_persistent_data=True
from PIL import Image
bg=np.array([33,35,39.])
# frame: the whole movement (all frames) fits, the camera does not move
N_=sorted(int(k[1:]) for k in po if k[0]=='v');P_=np.concatenate([po[f'v{i}'][::40] for i in N_[::max(1,len(N_)//6)]+[N_[0],N_[-1]]]+[(b[:3]+np.array(o))[None] for i in N_ for b in po[f'bells{i}'] for o in((.12,.08,.08),(-.12,-.08,-.08),(.12,-.08,.08),(-.12,.08,-.08))]+[])
P_=P_.reshape(-1,3);LO,HI=P_.min(0),P_.max(0)
if MAT:
    c=(LO+HI)/2;bpy.ops.mesh.primitive_cube_add(size=1);m=bpy.context.object;m.scale=(.68,1.86 if HI[1]-LO[1]<1.80 else HI[1]-LO[1]+.10,.012);m.location=(0,c[1],-.006);bpy.ops.object.transform_apply(scale=True)
    b=m.modifiers.new('b','BEVEL');b.width=.005;b.segments=3;m.data.materials.append(simple('mat',(.030,.045,.075),.85));fl.location.z=-.012
def view(v):
    a,e=np.radians(VIEWS[v]);d=np.array((-np.cos(a)*np.cos(e),-np.sin(a)*np.cos(e),np.sin(e)));r=np.cross(-d,(0,0,1));r/=np.linalg.norm(r);up=np.cross(r,-d)
    if EX=='goblet-squat': t=np.array((0,-.03,.875));return d,r,t,.208/2,640,1150
    pts=P_ if not MAT else np.concatenate([P_,[[x*.34,y,0] for x in(-1,1) for y in(np.array([-.5,.5])*(1.86 if HI[1]-LO[1]<1.80 else HI[1]-LO[1]+.10)+(LO[1]+HI[1])/2)]])
    t=(LO+HI)/2;x,y,q=(pts-t)@r,(pts-t)@up,(pts-t)@d;f=9/(9-q);x,y=x*f,y*f
    t=t+r*(x.max()+x.min())/2+up*(y.max()+y.min())/2;w,h=(x.max()-x.min())+.16+.0*len(x),(y.max()-y.min())+.13
    if not MAT: w=max(w+.12,h*.556)                      # same look as the first scheme
    ppm=min(1000/w,1150/h,np.sqrt(760000/(w*h)));W,H=(int(round(k*ppm/2)*2) for k in(w,h));return d,r,t,h/2/9,W,H
def shot(v,i):
    d,r,t,tan,W,H=view(v);W,H=(int(round(k*SZ/2)*2) for k in(W,H));S.render.resolution_x=W;S.render.resolution_y=H;cam.angle_y=2*np.arctan(tan)
    d,r,up=Vector(d),Vector(r),Vector((0,0,1));co.location=Vector(t)+d*9;co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    t=Vector((*((LO+HI)/2)[:2],.875 if not MAT else .45))
    for o,p in((key,d*1.15-r*1.9+up*2.2),(fill,d*2.6+r*2.4+up*.2),(rim,-d*2.0+r*1.7+up*1.5),(rim2,-d*2.0-r*1.9+up*1.0)):
        o.location=t+p;o.rotation_euler=(-p).to_track_quat('-Z','Y').to_euler()
    f=f'{out}-{v}-{i:02d}.png';S.render.filepath=f;bpy.ops.render.render(write_still=True)
    im=np.asarray(Image.open(f)).astype(float);al=im[...,3:]/255
    e=lambda n,k:np.clip(np.minimum(np.arange(n),n-1-np.arange(n))/k,0,1)   # shadows fade out at the edges
    al=al*(e(W,W*(.11 if not MAT else .035))[None,:]*np.clip((H-1-np.arange(H))/(H*.012),0,1)[:,None])[...,None]
    Image.fromarray(np.clip(im[...,:3]*al+bg*(1-al),0,255).astype('uint8')).save(f)
for i in [int(c) for c in sys.argv[6].split(',')]:
    obs=[body(po[f'v{i}'])];h=hair0.copy();M=po[f'head{i}'];h.transform(Matrix([*M.tolist(),[0,0,0,1]]));o=link(h,MH);obs.append(o)
    for p in h.polygons:p.use_smooth=True
    for b in po[f'bells{i}']: obs+=bell(b[:3],b[3:6],b[6])
    for v in views: shot(v,i)
    for o in obs:
        me=o.data;D.objects.remove(o);D.meshes.remove(me)
