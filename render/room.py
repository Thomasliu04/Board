# 控制室场景：弧形巨幕、阶梯控制台、舰长台。用法 room.py 宽 采样 输出
import bpy,math,sys,random
from mathutils import Vector,Matrix
W=int(sys.argv[1]);S=int(sys.argv[2]);OUT=sys.argv[3];D='/tmp/bl/r/'
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.render.engine='CYCLES';c=sc.cycles;c.samples=S;c.use_denoising=True;c.max_bounces=7;c.diffuse_bounces=3;c.glossy_bounces=4;c.transmission_bounces=4;c.volume_bounces=0;c.sample_clamp_indirect=4;c.caustics_reflective=False;c.caustics_refractive=False
c.use_adaptive_sampling=True;c.adaptive_threshold=.02
sc.render.resolution_x=W;sc.render.resolution_y=round(W*9/16)
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=0.0
COL=sc.collection
# ---- 材质 ----
def nt(nm):
    m=bpy.data.materials.new(nm);m.use_nodes=True;t=m.node_tree;return m,t,t.nodes['Principled BSDF']
def add(t,k,**p):
    n=t.nodes.new('ShaderNode'+k)
    for q,v in p.items():setattr(n,q,v)
    return n
def metal(nm,base,rough,metallic=1,scale=3,var=.18,bump=.05,brushed=None,seams=None,coat=0):
    m,t,b=nt(nm);L=t.links.new
    tc=add(t,'TexCoord');mp=add(t,'Mapping');L(tc.outputs['Object'],mp.inputs[0])
    if brushed:mp.inputs['Scale'].default_value=brushed
    n=add(t,'TexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=10;n.inputs['Roughness'].default_value=.65;L(mp.outputs[0],n.inputs['Vector'])
    big=add(t,'TexNoise');big.inputs['Scale'].default_value=.9;big.inputs['Detail'].default_value=8;big.inputs['Roughness'].default_value=.7;L(tc.outputs['Object'],big.inputs['Vector'])
    mr=add(t,'MapRange');mr.inputs[1].default_value=.3;mr.inputs[2].default_value=.7;mr.inputs[3].default_value=max(.04,rough-var);mr.inputs[4].default_value=rough+var
    mu=add(t,'Math',operation='ADD');mm=add(t,'Math',operation='MULTIPLY');mm.inputs[1].default_value=.5;L(n.outputs[0],mm.inputs[0]);m2=add(t,'Math',operation='MULTIPLY');m2.inputs[1].default_value=.5;L(big.outputs[0],m2.inputs[0]);L(mm.outputs[0],mu.inputs[0]);L(m2.outputs[0],mu.inputs[1]);L(mu.outputs[0],mr.inputs[0]);L(mr.outputs[0],b.inputs['Roughness'])
    cr=add(t,'MixRGB');cr.inputs[1].default_value=(*[q*.6 for q in base],1);cr.inputs[2].default_value=(*[q*1.25 for q in base],1);L(big.outputs[0],cr.inputs[0])
    b.inputs['Metallic'].default_value=metallic;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.08
    bp=add(t,'Bump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.02;L(n.outputs[0],bp.inputs['Height']);out=cr.outputs[0]
    if seams:
        br=add(t,'TexBrick');br.inputs['Color1'].default_value=(1,1,1,1);br.inputs['Color2'].default_value=(.72,.72,.72,1);br.inputs['Mortar'].default_value=(0,0,0,1)
        br.inputs['Scale'].default_value=1;br.inputs['Brick Width'].default_value=seams[0];br.inputs['Row Height'].default_value=seams[1];br.inputs['Mortar Size'].default_value=seams[2];br.inputs['Mortar Smooth'].default_value=.2
        L(tc.outputs['Object'],br.inputs['Vector']);b2=add(t,'Bump');b2.inputs['Strength'].default_value=.9;b2.inputs['Distance'].default_value=.02;b2.invert=True;L(br.outputs['Fac'],b2.inputs['Height']);L(bp.outputs[0],b2.inputs['Normal']);bp=b2
        mx=add(t,'MixRGB',blend_type='MULTIPLY');mx.inputs[0].default_value=.85;L(cr.outputs[0],mx.inputs[1]);L(br.outputs['Color'],mx.inputs[2]);out=mx.outputs[0]
    L(out,b.inputs['Base Color']);L(bp.outputs[0],b.inputs['Normal']);return m
def emis(nm,co,st):
    m,t,b=nt(nm);b.inputs['Base Color'].default_value=(0,0,0,1);b.inputs['Emission Color'].default_value=(*co,1);b.inputs['Emission Strength'].default_value=st;return m
FLOOR=metal('floor',(.035,.040,.048),.16,.0,5,.10,.03,seams=(2.4,1.2,.006),coat=.55)
DARK=metal('dark',(.055,.060,.070),.42,.85,4)
WALL=metal('wall',(.075,.082,.095),.5,.7,2,.15,.08,seams=(2.0,3.0,.012))
STEEL=metal('steel',(.34,.36,.39),.30,1,14,.12,.04,brushed=(1,1,22))
PAINT=metal('paint',(.42,.44,.46),.38,.0,6,.12,.03,coat=.25)
RUB=metal('rubber',(.018,.019,.021),.62,0,30,.1,.12)
CYA=emis('cy',(.22,.62,1),4.5);WHI=emis('wh',(.62,.84,1),6);AMB=emis('am',(1,.52,.16),9);DIMC=emis('dc',(.35,.7,1),1.6);WARM=emis('wm',(1,.66,.34),5)
# ---- 几何工具 ----
def mesh(nm,v,f,m,bev=0,smooth=False,mw=None):
    me=bpy.data.meshes.new(nm);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(nm,me);COL.objects.link(o);me.materials.append(m)
    if mw is not None:o.matrix_world=mw
    if smooth:
        for p in me.polygons:p.use_smooth=True
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;b.limit_method='ANGLE';b.harden_normals=False
    return o
def box(sx,sy,sz,loc,m,bev=.012,rz=0,rx=0,par=None):
    x,y,z=sx/2,sy/2,sz/2
    v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    M=Matrix.Translation(loc)@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(rx,4,'X')
    if par:M=par@M
    return mesh('b',v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,bev,mw=M)
def prism(poly,h,m,bev=.01,M=None): # poly 在 YZ 面，沿 X 拉伸
    n=len(poly);v=[(-h/2,y,z) for y,z in poly]+[(h/2,y,z) for y,z in poly]
    f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    return mesh('p',v,f,m,bev,mw=M)
def sweep(prof,R0,a0,a1,m,n=96,cz=0,bev=0,cy=0,smooth=False): # prof:(径向偏移,z)，沿弧
    v=[];k=len(prof);f=[]
    for i in range(n+1):
        a=a0+(a1-a0)*i/n
        for r,z in prof:v.append(((R0+r)*math.sin(a),cy+(R0+r)*math.cos(a),z+cz))
    for i in range(n):
        for j in range(k):f.append((i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j))
    f+= [tuple(range(k))[::-1],tuple(n*k+j for j in range(k))]
    o=mesh('s',v,f,m,bev,smooth);return o
def tube(pts,r,m,cyc=False):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=5;s=cu.splines.new('POLY');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*q,1)
    s.use_cyclic_u=cyc;s.use_smooth=True;o=bpy.data.objects.new('t',cu);COL.objects.link(o);cu.materials.append(m);return o
A=lambda r,a,z,cy=0:(r*math.sin(a),cy+r*math.cos(a),z)
rad=math.radians
# ---- 主看板：圆心在原点，半径 15，弧 112°，高 8.5 ----
R=15.;HA=rad(56);Z0=1.55;ZH=2*HA*R*.29
im=bpy.data.images.load(D+'screen.png')
def screenmat(nm,im,st):
    m=bpy.data.materials.new(nm);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];i=add(t,'TexImage',image=im,interpolation='Cubic',extension='EXTEND')
    b.inputs['Base Color'].default_value=(.004,.005,.006,1);b.inputs['Roughness'].default_value=.22;t.links.new(i.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=st;return m
SCR=screenmat('scr',im,2.7)
N=180;v=[];uv=[]
for i in range(N+1):
    a=-HA+2*HA*i/N;v+=[A(R,a,Z0),A(R,a,Z0+ZH)]
o=mesh('screen',v,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(N)],SCR,smooth=True);u=o.data.uv_layers.new()
for p in o.data.polygons:
    for li in p.loop_indices:
        k=o.data.loops[li].vertex_index;u.data[li].uv=((k//2)/N,k%2)
# 面板拼缝
for i in range(1,14):
    a=-HA+2*HA*i/14;box(.012,.012,ZH,A(R-.006,a,Z0+ZH/2),RUB,0,rz=-a)
for z in(1/3,2/3):sweep([(0,-.005),(-.012,-.005),(-.012,.005),(0,.005)],R,-HA,HA,RUB,cz=Z0+ZH*z)
# 厚边框，内侧发光槽
e=rad(1.2)
for z,s in((Z0,-1),(Z0+ZH,1)):
    sweep([(.5,.02*s),(-.10,.02*s),(-.42,.20*s),(-.42,.52*s),(-.2,.62*s),(.5,.62*s)],R,-HA-e,HA+e,DARK,cz=z,bev=.015)
    sweep([(-.425,.33*s),(-.44,.33*s),(-.44,.37*s),(-.425,.37*s)],R,-HA-e,HA+e,WHI if s<0 else CYA,cz=z)
for s in(-1,1):
    a=s*(HA+rad(1.6));box(.7,1.1,ZH+1.5,A(R-.1,a,Z0+ZH/2),DARK,.05,rz=-a)
    box(.05,.03,ZH*.86,A(R-.665,a,Z0+ZH/2),CYA,0,rz=-a)
    # 侧塔与附屏
    for q in range(1,5):
        a=s*(HA+rad(5+q*7));box(1.75,.5,9.9,A(R+.1,a,5),WALL,.05,rz=-a)
        box(.22,.8,10.4,A(R-.1,a+s*rad(3.5),5),DARK,.04,rz=-a)
        for z in(2.2,4.6,7.):box(1.2,.05,.03,A(R-.17,a,z),DIMC if q%2 else AMB if z>6 else DIMC,0,rz=-a)
# 幕后结构
sweep([(0.6,-.8),(3,-.8),(3,ZH+4),(0.6,ZH+4)],R,-HA-.05,HA+.05,RUB)
# ---- 地面与台阶 ----
box(60,60,.2,(0,0,-.1),FLOOR,0)
for r,z in((11.6,.18),(12.2,.36),(12.8,.54)):
    sweep([(0,0),(2.6,0),(2.6,z),(0,z)],r,-rad(68),rad(68),DARK,bev=.012)
    sweep([(-.004,z-.055),(-.012,z-.055),(-.012,z-.035),(-.004,z-.035)],r,-rad(68),rad(68),CYA)
# ---- 顶棚：环形灯带与肋梁 ----
ZT=11.3
box(60,60,.3,(0,0,ZT+1.2),WALL,0)
for i in range(-9,10):
    a=rad(i*9);x0,x1=4.5,16.5
    M=Matrix.Rotation(-a,4,'Z')
    prism([(x0,ZT+.1),(x1,ZT-.9),(x1,ZT+1.2),(x0,ZT+1.2)],.28,DARK,.02,M)
    for t in(.2,.5,.8):
        r=x0+(x1-x0)*t;box(.05,1.7,.03,A(r,a+rad(4.5),ZT+.55),WARM if t<.3 else DIMC,0,rz=-(a+rad(4.5)))
for r,h in((4.6,.7),(8.6,.5),(12.4,.5)):
    sweep([(-.2,0),(.2,0),(.2,h),(-.2,h)],r,-math.pi,math.pi,DARK,n=160,cz=ZT-.25,bev=.02)
sweep([(-.06,-.012),(.06,-.012),(.06,0),(-.06,0)],4.6,-math.pi,math.pi,WARM,n=160,cz=ZT-.25)
for i in range(26):
    a=rad(-100+i*8);r=9.6+(i%3)*.5;tube([A(r,a,ZT+.2),A(r+4,a+.05,ZT-.1),A(r+5,a+.06,ZT-.7)],.05+.02*(i%2),RUB)
# ---- 控制台小屏贴图 ----
def crop(x0,y0,x1,y1,nm):
    import numpy as np
    global PX
    try:PX
    except NameError:
        PX=np.empty(im.size[0]*im.size[1]*4,dtype=np.float32);im.pixels.foreach_get(PX);PX=PX.reshape(im.size[1],im.size[0],4)
    H=im.size[1];q=PX[H-y1:H-y0,x0:x1];j=bpy.data.images.new(nm,x1-x0,y1-y0);j.pixels.foreach_set(q.ravel().copy());j.pack();return j
CR=[crop(60,150,1240,700,'a'),crop(60,680,1300,1450,'b'),crop(4540,900,5720,1450,'c'),crop(3700,230,5000,1130,'d'),crop(1500,300,2500,900,'e'),crop(2250,150,3750,1100,'f')]
CM=[screenmat('c%d'%i,q,1.9) for i,q in enumerate(CR)]
def scr(w,h,mw,mi):
    o=mesh('sc',[(-w/2,0,0),(w/2,0,0),(w/2,0,h),(-w/2,0,h)],[(0,1,2,3)],CM[mi],mw=mw);u=o.data.uv_layers.new()
    for l,q in zip(u.data,((0,0),(1,0),(1,1),(0,1))):l.uv=q
KEY=emis('key',(.55,.82,1),1.6);KEYA=emis('keya',(1,.55,.2),2.4);KEYD=metal('keyd',(.10,.105,.115),.45,0,20)
def keys(M,w,d,nx,ny):
    vs={0:[[],[]],1:[[],[]],2:[[],[]]}
    for i in range(nx):
        for j in range(ny):
            q=random.random();k=0 if q<.70 else 1 if q<.94 else 2;X=-w/2+(i+.5)*w/nx;Y=-d/2+(j+.5)*d/ny;a,b=w/nx*.38,d/ny*.36;v,f=vs[k];n=len(v)
            v+=[(X-a,Y-b,0),(X+a,Y-b,0),(X+a,Y+b,0),(X-a,Y+b,0),(X-a*.86,Y-b*.86,.012),(X+a*.86,Y-b*.86,.012),(X+a*.86,Y+b*.86,.012),(X-a*.86,Y+b*.86,.012)]
            f+=[tuple(n+z for z in t) for t in((4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))]
    for k,m in((0,KEYD),(1,KEY),(2,KEYA)):
        if vs[k][0]:mesh('k',vs[k][0],vs[k][1],m,mw=M)
# 工位：朝向看板（+径向），操作者坐在内侧
def desk(r,a,z,seed,w=2.0):
    M=Matrix.Translation(A(r,a,z))@Matrix.Rotation(-a,4,'Z')
    prism([(-.42,.70),(.05,.80),(.42,.86),(.42,.0),(.12,.0),(.05,.55),(-.42,.63)],w,PAINT if seed%2 else DARK,.02,M)
    for s in(-1,1):prism([(-.46,.60),(.02,.85),(.48,1.02),(.48,0),(.0,0),(-.05,.5)],.06,STEEL,.012,M@Matrix.Translation((s*(w/2+.03),0,0)))
    box(w*.9,.02,.02,(0,-.425,.665),CYA,0,par=M)
    sl=math.atan2(.10,.47)
    K=M@Matrix.Translation((0,-.18,.755))@Matrix.Rotation(sl,4,'X')
    keys(K@Matrix.Translation((-w*.24,0,.0)),w*.40,.30,15,5);keys(K@Matrix.Translation((w*.24,0,.0)),w*.40,.30,15,5)
    for j in(-1,0,1):
        Q=M@Matrix.Translation((j*w*.325,.28-abs(j)*.07,.95))@Matrix.Rotation(-j*.30,4,'Z')@Matrix.Rotation(-.20,4,'X')
        box(w*.315,.03,.40,(0,.02,.20),RUB,.012,par=Q);scr(w*.30,.37,Q@Matrix.Translation((0,.0035,.015)),(seed+j)%6)
        box(.05,.05,.2,(0,.05,-.02),STEEL,.01,par=Q)
def chair(r,a,z,tw):
    M=Matrix.Translation(A(r,a,z))@Matrix.Rotation(-a+tw,4,'Z')
    box(.52,.50,.10,(0,0,.47),RUB,.045,par=M)
    prism([(-.26,.50),(-.20,.50),(-.27,1.12),(-.35,1.13)],.50,RUB,.03,M);prism([(-.30,.56),(-.27,.56),(-.35,1.05),(-.38,1.05)],.30,STEEL,.012,M)
    prism([(-.27,1.14),(-.33,1.14),(-.34,1.30),(-.30,1.31)],.28,RUB,.025,M)
    for s in(-1,1):box(.07,.34,.035,(s*.30,.0,.70),RUB,.014,par=M);box(.03,.05,.22,(s*.30,-.05,.58),STEEL,.008,par=M)
    tube([M@Vector((0,0,.42)),M@Vector((0,0,.07))],.035,STEEL)
    for i in range(5):
        t=i*1.2566;tube([M@Vector((0,0,.09)),M@Vector((.29*math.cos(t),.29*math.sin(t),.05))],.02,STEEL)
k=0
for r,z,ns in((9.7,0,(-39,-26,-13,13,26,39)),(6.9,0,(-46,-28,28,46))):
    for d in ns:
        a=rad(d);desk(r,a,z,k);chair(r-.95-random.random()*.12,a+random.uniform(-.02,.02),z,random.uniform(-.5,.5));k+=1
# 地面灯线引向看板
for s in(-1,1):box(.035,9.2,.006,(s*1.35,6.6,.003),CYA,0)
for i in range(9):box(2.3,.012,.006,(0,2.6+i*1.05,.003),DIMC,0)
# ---- 舰长台（前景） ----
CZ=1.15
sweep([(-3.6,0),(0,0),(0,-.16),(-.25,-.42),(-.6,-1.2),(-3.6,-1.2)],3.6,-rad(100),rad(100),STEEL,cz=CZ,cy=-6.2,bev=.02)
box(9,9,.16,(0,-8.6,CZ-.081),FLOOR,.02)
sweep([(.004,-.095),(.016,-.095),(.016,-.06),(.004,-.06)],3.6,-rad(100),rad(100),WHI,cz=CZ,cy=-6.2)
# 护栏
RA=3.35
for zz,rr,m in((1.02,.038,STEEL),(.55,.016,STEEL),(.30,.016,STEEL)):tube([A(RA,rad(q),CZ+zz,-6.2) for q in range(-95,96,3)],rr,m)
tube([A(RA-.0,rad(q),CZ+.968,-6.2) for q in range(-95,96,3)],.009,WHI)
for q in range(-90,91,18):
    a=rad(q)
    if q==0:continue
    M=Matrix.Translation(A(RA,a,CZ,-6.2))@Matrix.Rotation(-a,4,'Z');prism([(-.05,0),(.05,0),(.03,1.0),(-.02,1.0)],.022,STEEL,.006,M);box(.13,.16,.03,(0,0,.015),DARK,.008,par=M)
    for s in(-1,1):box(.018,.018,.012,(s*.045,.055,.034),STEEL,.004,par=M)
# 舰长操作台
M=Matrix.Translation((0,-3.75,CZ))
prism([(-.36,.86),(.36,1.0),(.36,.90),(.12,.78),(.10,0),(-.10,0),(-.14,.74),(-.36,.80)],2.3,DARK,.022,M)
for s in(-1,1):prism([(-.40,.78),(-.40,.89),(.40,1.045),(.40,.88),(.15,.74),(.16,0),(-.16,0),(-.17,.70)],.07,STEEL,.014,M@Matrix.Translation((s*1.185,0,0)))
sl=math.atan2(.14,.72);K=M@Matrix.Translation((0,0,.934))@Matrix.Rotation(sl,4,'X')
def flat(w,h,X,Y,mi):
    scr(w,h,K@Matrix.Translation((X,Y-h/2,.004))@Matrix.Rotation(-math.pi/2,4,'X'),mi)
_n=set(COL.objects)
flat(.78,.50,0,.02,5);flat(.58,.42,-.78,.05,1);flat(.58,.42,.78,.05,2)
DESK=[o for o in COL.objects if o not in _n]
keys(K@Matrix.Translation((-.78,-.25,.001)),.58,.12,16,2);keys(K@Matrix.Translation((.78,-.25,.001)),.58,.12,16,2)
box(2.2,.012,.012,(0,-.365,.835),WHI,0,par=M)
for q in range(-4,5):
    prism([(-.24,.70),(-.17,.72),(-.17,.10),(-.24,.10)],.19,DARK if q%2==0 else STEEL,.01,M@Matrix.Translation((q*.235,0,0)))
    for z in range(6):box(.13,.012,.018,(q*.235,-.243,.18+z*.055),RUB,.002,par=M)
    box(.05,.008,.012,(q*.235,-.243,.62),AMB if q in(-3,2) else CYA,0,par=M)
box(2.25,.10,.06,(0,-.22,.05),DARK,.01,par=M);box(2.1,.01,.012,(0,-.275,.03),WARM,0,par=M)
for s in(-1,1):
    for z in(.3,.5):box(.01,.02,.10,(s*1.0,-.25,z),AMB,0,par=M)
# ---- 薄雾 ----
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,3,6));V=bpy.context.object;V.scale=(44,30,12.4)
m=bpy.data.materials.new('fog');m.use_nodes=True;t=m.node_tree;t.nodes.clear();vs=add(t,'VolumeScatter');vs.inputs['Density'].default_value=.0032;vs.inputs['Anisotropy'].default_value=.35;vs.inputs['Color'].default_value=(.75,.88,1,1);o=add(t,'OutputMaterial');t.links.new(vs.outputs[0],o.inputs['Volume']);V.data.materials.append(m)
# ---- 灯光 ----
def area(loc,to,sx,sy,p,co,spread=180):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=p;l.color=co;l.spread=rad(spread);o=bpy.data.objects.new('a',l);COL.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
area((0,-3.6,ZT-.6),(0,-3.6,0),3,2.6,120,(.85,.93,1),80)
for s in(-1,1):
    area((s*6.5,4.5,ZT-.6),(s*6.2,7,0),2.6,1.4,130,(1,.80,.60),65);area((s*13,2,9),(s*15,6,3),1,4,90,(1,.62,.30) if s<0 else (.4,.75,1),120)
area((0,-7.4,CZ+3.6),(0,-4.1,CZ+.5),1.6,.5,26,(1,.82,.62),90)
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.004,.006,.010,1)
# ---- 相机 ----
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);COL.objects.link(co);sc.camera=co
co.location=(0,-8.4,CZ+2.35);co.rotation_euler=(Vector((0,15,3.55))-co.location).to_track_quat('-Z','Y').to_euler();cam.lens=23.5
cam.dof.use_dof=True;cam.dof.focus_distance=18;cam.dof.aperture_fstop=1.6
# ---- 分层底图：看板光 / 小屏 / 灯带 / 暖光顶灯，网页里再按局势混合 ----
MODE=sys.argv[4] if len(sys.argv)>4 else ''
if MODE:
    sc.render.resolution_y=round(W*10/16)
    LIVE=[o for o in COL.objects if o.type=='MESH' and o.name.startswith('screen')]+DESK
if MODE=='mask':
    blk=bpy.data.materials.new('blk');blk.use_nodes=True;b=blk.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(0,0,0,1);b.inputs['Specular IOR Level'].default_value=0
    for o in list(COL.objects):
        if o.type=='LIGHT' or o is V:bpy.data.objects.remove(o);continue
        if o in LIVE or o.type=='CAMERA':continue
        o.data.materials.clear();o.data.materials.append(blk)
    for o in LIVE:
        m=emis('lv',(1,0,0) if o.name.startswith('screen') else (0,1,0),1);o.data.materials.clear();o.data.materials.append(m)
    w.node_tree.nodes['Background'].inputs[1].default_value=0
    c.max_bounces=0;sc.view_settings.view_transform='Raw';sc.view_settings.look='None';sc.view_settings.exposure=0
    sc.render.filepath=OUT+'/mask.png';bpy.ops.render.render(write_still=True)
elif MODE=='layers':
    vl=sc.view_layers[0];G=('scr','mon','cool','warm')
    for g in G:vl.lightgroups.add(name=g)
    for o in COL.objects:
        if o.type=='LIGHT':o.lightgroup='warm'
        elif o.data and getattr(o.data,'materials',None):
            n=o.data.materials[0].name;o.lightgroup='scr' if n.startswith('scr') else 'mon' if n[0]=='c' and n[1].isdigit() or n.startswith('key') else 'warm' if n in('wm','am') else 'cool' if n in('cy','wh','dc') else ''
    for o in LIVE:o.visible_camera=False
    w.lightgroup='cool';c.use_denoising=False;vl.cycles.denoising_store_passes=True
    sc.use_nodes=True;t=sc.node_tree;t.nodes.clear();rl=t.nodes.new('CompositorNodeRLayers');fo=t.nodes.new('CompositorNodeOutputFile');fo.base_path=OUT;fo.format.file_format='OPEN_EXR';fo.format.color_depth='16';fo.file_slots.clear()
    for g in G:
        d=t.nodes.new('CompositorNodeDenoise');t.links.new(rl.outputs['Combined_'+g],d.inputs['Image']);t.links.new(rl.outputs['Denoising Normal'],d.inputs['Normal']);t.links.new(rl.outputs['Denoising Albedo'],d.inputs['Albedo'])
        fo.file_slots.new(g);t.links.new(d.outputs[0],fo.inputs[g])
    cp=t.nodes.new('CompositorNodeComposite');t.links.new(rl.outputs[0],cp.inputs[0]);bpy.ops.render.render()
if MODE:sys.exit()
# ---- 镜头辉光 ----
sc.use_nodes=True;t=sc.node_tree;t.nodes.clear();rl=t.nodes.new('CompositorNodeRLayers');g=t.nodes.new('CompositorNodeGlare');g.glare_type='BLOOM';g.quality='HIGH'
try:g.inputs['Threshold'].default_value=1.0;g.inputs['Strength'].default_value=.16;g.inputs['Size'].default_value=.55
except Exception as x:print(x)
ld=t.nodes.new('CompositorNodeLensdist');ld.inputs['Dispersion'].default_value=.002
cp=t.nodes.new('CompositorNodeComposite');t.links.new(rl.outputs[0],g.inputs[0]);t.links.new(g.outputs[0],ld.inputs[0]);t.links.new(ld.outputs[0],cp.inputs[0])
sc.render.filepath=OUT;bpy.ops.render.render(write_still=True)
