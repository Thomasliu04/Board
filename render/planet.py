# 看板里的太空画面：带环行星、恒星侧光、星云。输出 space.png
import bpy,math,sys
W=int(sys.argv[1]);S=int(sys.argv[2]);OUT=sys.argv[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.render.engine='CYCLES';c=sc.cycles;c.samples=S;c.use_denoising=True;c.device='CPU'
sc.render.resolution_x=W;sc.render.resolution_y=int(W*.29);sc.render.threads_mode='AUTO'
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
class N:
    def __init__(s,t):s.t=t
    def a(s,k,**p):
        n=s.t.nodes.new('ShaderNode'+k)
        for q,v in p.items():
            if q.startswith('i_'):
                i=q[2:];n.inputs[int(i) if i.isdigit() else i.replace('_',' ')].default_value=v
            else:setattr(n,q,v)
        return n
    def l(s,a,b):s.t.links.new(a,b)
    def ramp(s,src,st):
        n=s.a('ValToRGB');e=n.color_ramp.elements
        while len(e)>1:e.remove(e[0])
        e[0].position=st[0][0];e[0].color=st[0][1]
        for p,co in st[1:]:x=e.new(p);x.color=co
        s.l(src,n.inputs[0]);return n
def mat(nm):
    m=bpy.data.materials.new(nm);m.use_nodes=True;m.node_tree.nodes.clear();return m,N(m.node_tree)
h=lambda r,g,b,a=1:(r,g,b,a)
# world: stars & nebula
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes.clear();n=N(w.node_tree)
tc=n.a('TexCoord')
n1=n.a('TexNoise',i_Scale=5.5,i_Detail=12,i_Roughness=.62,i_Distortion=.9);n.l(tc.outputs['Generated'],n1.inputs['Vector'])
n2=n.a('TexNoise',i_Scale=2.3,i_Detail=6,i_Roughness=.55,i_Distortion=.4);n.l(tc.outputs['Generated'],n2.inputs['Vector'])
r1=n.ramp(n1.outputs[0],[(.40,h(0,0,0)),(.55,h(.004,.016,.04)),(.68,h(.02,.075,.15)),(.82,h(.12,.22,.34))])
r2=n.ramp(n2.outputs[0],[(.40,h(0,0,0)),(.62,h(1,1,1))])
mx=n.a('MixRGB',blend_type='MULTIPLY',i_0=1);n.l(r1.outputs[0],mx.inputs[1]);n.l(r2.outputs[0],mx.inputs[2])
prev=mx
for sc_,th,col in((330,.045,h(5,6,8)),(130,.026,h(16,14,11)),(620,.07,h(1.1,1.3,1.7))):
    v=n.a('TexVoronoi',i_Scale=sc_);n.l(tc.outputs['Generated'],v.inputs['Vector'])
    rr=n.ramp(v.outputs['Distance'],[(0,h(1,1,1)),(th,h(0,0,0))])
    g=n.a('SeparateColor');n.l(v.outputs['Color'],g.inputs[0])
    pw=n.a('Math',operation='POWER',i_1=5);n.l(g.outputs[0],pw.inputs[0])
    m1=n.a('VectorMath',operation='SCALE');n.l(rr.outputs[0],m1.inputs[0]);n.l(pw.outputs[0],m1.inputs['Scale'])
    m2=n.a('MixRGB',blend_type='MULTIPLY',i_0=1);m2.inputs[2].default_value=col;n.l(m1.outputs[0],m2.inputs[1])
    a=n.a('MixRGB',blend_type='ADD',i_0=1);n.l(prev.outputs[0],a.inputs[1]);n.l(m2.outputs[0],a.inputs[2]);prev=a
bg=n.a('Background');n.l(prev.outputs[0],bg.inputs[0]);o=n.a('OutputWorld')
lp=n.a('LightPath');mm=n.a('Math',operation='MULTIPLY',i_1=1);n.l(lp.outputs['Is Camera Ray'],mm.inputs[0]);n.l(mm.outputs[0],bg.inputs[1]);n.l(bg.outputs[0],o.inputs[0])
# planet
bpy.ops.mesh.primitive_uv_sphere_add(radius=10,segments=512,ring_count=256);P=bpy.context.object;bpy.ops.object.shade_smooth()
m,n=mat('p');P.data.materials.append(m);tc=n.a('TexCoord');mp=n.a('Mapping');mp.inputs['Scale'].default_value=(.35,.35,3.1);
cur=n.a('VectorMath',operation='NORMALIZE');n.l(tc.outputs['Object'],cur.inputs[0]);cur=cur.outputs[0]
import random;random.seed(11)
ST=[((-.55,-.80,-.24),.095,3.4),((-.10,-.97,.20),.07,-3.6),((-.78,-.60,.16),.055,3.4)]
for q in range(11):
    lo=random.uniform(-2.7,-1.0);la=random.uniform(-.75,.8);ST.append(((math.cos(la)*math.cos(lo),math.cos(la)*math.sin(lo),math.sin(la)),random.uniform(.018,.042),random.choice((-1,1))*random.uniform(2.4,3.6)))
for ce,ra,am in ST:
    ds=n.a('VectorMath',operation='DISTANCE');n.l(cur,ds.inputs[0]);ds.inputs[1].default_value=ce
    fr=n.a('MapRange',interpolation_type='SMOOTHERSTEP');n.l(ds.outputs['Value'],fr.inputs[0]);fr.inputs[1].default_value=0;fr.inputs[2].default_value=ra*1.7;fr.inputs[3].default_value=am;fr.inputs[4].default_value=0
    vr=n.a('VectorRotate',rotation_type='AXIS_ANGLE');n.l(cur,vr.inputs['Vector']);vr.inputs['Axis'].default_value=ce;n.l(fr.outputs[0],vr.inputs['Angle']);cur=vr.outputs[0]
hf=n.a('VectorMath',operation='MULTIPLY_ADD');hf.inputs[1].default_value=(.5,.5,.5);hf.inputs[2].default_value=(.5,.5,.5);n.l(cur,hf.inputs[0]);GEN=hf.outputs[0]
n.l(GEN,mp.inputs[0])
wn=n.a('TexNoise',i_Scale=2.6,i_Detail=8,i_Roughness=.58);n.l(GEN,wn.inputs['Vector'])
ad=n.a('VectorMath',operation='MULTIPLY_ADD');ad.inputs[1].default_value=(.42,.42,.42);n.l(wn.outputs['Color'],ad.inputs[0]);n.l(mp.outputs[0],ad.inputs[2])
b=n.a('TexNoise',i_Scale=3.4,i_Detail=14,i_Roughness=.6,i_Distortion=.55);n.l(ad.outputs[0],b.inputs['Vector'])
col=n.ramp(b.outputs[0],[(.28,h(.035,.045,.07)),(.40,h(.12,.12,.14)),(.48,h(.42,.27,.15)),(.55,h(.68,.47,.27)),(.63,h(.80,.70,.55)),(.74,h(.24,.13,.07))])
fm=n.a('Mapping');fm.inputs['Scale'].default_value=(1.3,1.3,11);n.l(ad.outputs[0],fm.inputs[0])
fb=n.a('TexNoise',i_Scale=3.2,i_Detail=15,i_Roughness=.68,i_Distortion=1.1);n.l(fm.outputs[0],fb.inputs['Vector'])
fr=n.ramp(fb.outputs[0],[(.30,h(.50,.47,.46)),(.5,h(.96,.95,.94)),(.70,h(1.28,1.22,1.14))])
fx=n.a('MixRGB',blend_type='MULTIPLY',i_0=.85);n.l(col.outputs[0],fx.inputs[1]);n.l(fr.outputs[0],fx.inputs[2]);col=fx
bs=n.a('BsdfPrincipled',i_Roughness=.85);bs.inputs['Specular IOR Level'].default_value=.1
bp=n.a('Bump',i_Strength=.22,i_Distance=.2);n.l(b.outputs[0],bp.inputs['Height']);n.l(bp.outputs[0],bs.inputs['Normal']);n.l(col.outputs[0],bs.inputs['Base Color'])
o=n.a('OutputMaterial');n.l(bs.outputs[0],o.inputs[0])
# atmosphere shell
bpy.ops.mesh.primitive_uv_sphere_add(radius=10.55,segments=512,ring_count=256);A=bpy.context.object;bpy.ops.object.shade_smooth();A.visible_shadow=False
m,n=mat('atm');A.data.materials.append(m)
lw=n.a('LayerWeight',i_Blend=.5);ge=n.a('NewGeometry')
SUN=(-.86,-.12,.34);L=math.sqrt(sum(q*q for q in SUN));SUN=tuple(q/L for q in SUN)
dt=n.a('VectorMath',operation='DOT_PRODUCT');dt.inputs[1].default_value=SUN;n.l(ge.outputs['Normal'],dt.inputs[0])
lit=n.ramp(dt.outputs['Value'],[(0,h(0,0,0)),(.12,h(.05,.06,.1)),(.45,h(.6,.6,.6)),(.9,h(1,1,1))])
rim=n.ramp(lw.outputs['Facing'],[(.25,h(0,0,0)),(.55,h(.10,.10,.10)),(.675,h(.55,.55,.55)),(.70,h(.6,.6,.6)),(.78,h(.17,.17,.17)),(.88,h(.03,.03,.03)),(1,h(0,0,0))])
mu=n.a('MixRGB',blend_type='MULTIPLY',i_0=1);n.l(lit.outputs[0],mu.inputs[1]);n.l(rim.outputs[0],mu.inputs[2])
em=n.a('Emission');em.inputs[0].default_value=(.36,.66,1,1);ms=n.a('Math',operation='MULTIPLY',i_1=1.5);n.l(mu.outputs[0],ms.inputs[0]);n.l(ms.outputs[0],em.inputs[1])
tr=n.a('BsdfTransparent');ash=n.a('AddShader');bf=n.a('MixShader');n.l(ge.outputs['Backfacing'],bf.inputs[0]);n.l(em.outputs[0],bf.inputs[1]);n.l(bf.outputs[0],ash.inputs[0]);n.l(tr.outputs[0],ash.inputs[1]);o=n.a('OutputMaterial');n.l(ash.outputs[0],o.inputs[0])
# rings
bpy.ops.mesh.primitive_circle_add(radius=24,vertices=512,fill_type='NGON');R=bpy.context.object
m,n=mat('ring');R.data.materials.append(m);tc=n.a('TexCoord');ln=n.a('VectorMath',operation='LENGTH');n.l(tc.outputs['Object'],ln.inputs[0])
cb=n.a('CombineXYZ');n.l(ln.outputs['Value'],cb.inputs[0])
f1=n.a('TexNoise',i_Scale=1.7,i_Detail=15,i_Roughness=.78);n.l(cb.outputs[0],f1.inputs['Vector'])
gr=n.a('TexNoise',i_Scale=26,i_Detail=6,i_Roughness=.9);n.l(tc.outputs['Object'],gr.inputs['Vector'])
al=n.ramp(f1.outputs[0],[(.36,h(0,0,0)),(.47,h(.22,.22,.22)),(.56,h(.72,.72,.72)),(.68,h(.95,.95,.95))])
gz=n.ramp(gr.outputs[0],[(.38,h(.25,.25,.25)),(.6,h(1,1,1))])
sc1=n.a('Math',operation='DIVIDE',i_1=24);n.l(ln.outputs['Value'],sc1.inputs[0])
ed=n.ramp(sc1.outputs[0],[(.53,h(0,0,0)),(.55,h(.7,.7,.7)),(.735,h(1,1,1)),(.742,h(.03,.03,.03)),(.762,h(.03,.03,.03)),(.77,h(.9,.9,.9)),(.93,h(.5,.5,.5)),(.94,h(0,0,0)),(.955,h(.3,.3,.3)),(.965,h(0,0,0))])
x1=n.a('MixRGB',blend_type='MULTIPLY',i_0=1);n.l(al.outputs[0],x1.inputs[1]);n.l(ed.outputs[0],x1.inputs[2])
x2=n.a('MixRGB',blend_type='MULTIPLY',i_0=1);n.l(x1.outputs[0],x2.inputs[1]);n.l(gz.outputs[0],x2.inputs[2])
rc=n.ramp(f1.outputs[0],[(.35,h(.35,.30,.27)),(.52,h(.75,.60,.44)),(.65,h(.95,.88,.78))])
df=n.a('BsdfDiffuse');n.l(rc.outputs[0],df.inputs[0]);tl=n.a('BsdfTranslucent');n.l(rc.outputs[0],tl.inputs[0]);as2=n.a('MixShader',i_0=.45);n.l(df.outputs[0],as2.inputs[1]);n.l(tl.outputs[0],as2.inputs[2])
tr=n.a('BsdfTransparent');ms=n.a('MixShader');n.l(x2.outputs[0],ms.inputs[0]);n.l(tr.outputs[0],ms.inputs[1]);n.l(as2.outputs[0],ms.inputs[2]);o=n.a('OutputMaterial');n.l(ms.outputs[0],o.inputs[0])
from mathutils import Euler,Vector
E=Euler((math.radians(17),math.radians(-13),0))
for q in(P,R):q.rotation_euler=E
# moon
bpy.ops.mesh.primitive_uv_sphere_add(radius=1.15,segments=256,ring_count=128,location=(-20.6,-2,.4));M=bpy.context.object;bpy.ops.object.shade_smooth()
m,n=mat('moon');M.data.materials.append(m);tc=n.a('TexCoord');nz=n.a('TexNoise',i_Scale=2.2,i_Detail=14,i_Roughness=.65);n.l(tc.outputs['Object'],nz.inputs['Vector'])
vv=n.a('TexVoronoi',i_Scale=2.6);n.l(tc.outputs['Object'],vv.inputs['Vector']);cr=n.ramp(vv.outputs['Distance'],[(0,h(0,0,0)),(.28,h(.2,.2,.2)),(.36,h(1,1,1)),(.5,h(.6,.6,.6))])
mx=n.a('MixRGB',blend_type='MULTIPLY',i_0=.6);n.l(nz.outputs[0],mx.inputs[1]);n.l(cr.outputs[0],mx.inputs[2])
bs=n.a('BsdfPrincipled',i_Roughness=.95);cc=n.ramp(nz.outputs[0],[(.35,h(.10,.11,.13)),(.65,h(.42,.42,.43))]);n.l(cc.outputs[0],bs.inputs['Base Color'])
bp=n.a('Bump',i_Strength=.8,i_Distance=.12);n.l(mx.outputs[0],bp.inputs['Height']);n.l(bp.outputs[0],bs.inputs['Normal']);o=n.a('OutputMaterial');n.l(bs.outputs[0],o.inputs[0])
su=bpy.data.lights.new('s','SUN');su.energy=5.2;su.angle=.01;su.color=(1,.93,.84);so=bpy.data.objects.new('s',su);sc.collection.objects.link(so);so.rotation_euler=Vector(SUN).to_track_quat('Z','Y').to_euler()
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co;co.location=(-2,-95,4);cam.lens=44;cam.shift_y=.0
co.rotation_euler=(Vector((-2,0,1.5))-co.location).to_track_quat('-Z','Y').to_euler()
if len(sys.argv)>4:  # alpha：透明底、完整的环，给网页当实时画面里的行星
    bpy.data.objects.remove(M);sc.render.film_transparent=True;sc.render.resolution_y=int(W*.48);co.location=(0,-95,4);cam.lens=36*95.08/52;co.rotation_euler=(-co.location).to_track_quat('-Z','Y').to_euler()
    w.cycles_visibility.camera=False
if len(sys.argv)>4:
    from PIL import Image;import numpy as np
    bpy.ops.render.render();q=bpy.data.images['Render Result'];f=sc.render.image_settings
    for md in('RGB','RGBA'):f.color_mode=md;q.save_render(OUT+md+'.png',scene=sc)
    a=np.asarray(Image.open(OUT+'RGBA.png'))[...,3:]/255.;c=np.asarray(Image.open(OUT+'RGB.png'))/255.
    a=np.maximum(a,c.max(2,keepdims=True));c=np.where(a>0,c/np.maximum(a,1e-4),0)  # 大气光只有颜色没有遮挡，折算进透明度
    Image.fromarray((np.concatenate([c,a],2)*255+.5).astype(np.uint8),'RGBA').save(OUT,quality=88,alpha_quality=92,method=5);sys.exit()
sc.render.filepath=OUT;bpy.ops.render.render(write_still=True)
