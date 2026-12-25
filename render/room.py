# 控制室场景第二版（精细版）：构图与样张 1 相同，重做控制台、座椅、舰长台、顶棚、地面与材质。用法：静帧 room.py 宽 采样 输出.exr [区域 x0,x1,y0,y1]；网页底图 room.py 宽 采样 目录 layers 或 mask（画幅 16:10）
import bpy,math,sys,random
from mathutils import Vector,Matrix
W=int(sys.argv[1]);S=int(sys.argv[2]);OUT=sys.argv[3];D='/tmp/bl/r/'
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.render.engine='CYCLES';c=sc.cycles;c.samples=S;c.use_denoising=True;c.max_bounces=6;c.diffuse_bounces=3;c.glossy_bounces=4;c.transmission_bounces=2;c.volume_bounces=0;c.sample_clamp_indirect=4;c.caustics_reflective=False;c.caustics_refractive=False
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
def lk(t,a,b):t.links.new(a,b)
def val(n,k,v):n.inputs[k].default_value=v
def surf(nm,base,rough,metallic=0,grain=(60,.02),smudge=.12,coat=0,wear=0,brushed=None,uv=False,aniso=0,streak=0):
    """通用面漆/金属：细颗粒、油污指纹带来的粗糙度变化、可选边缘磨损与拉丝"""
    m,t,b=nt(nm);tc=add(t,'TexCoord');src=tc.outputs['UV' if uv else 'Object']
    big=add(t,'TexNoise');val(big,'Scale',1.7);val(big,'Detail',9);val(big,'Roughness',.68);lk(t,tc.outputs['Object'],big.inputs['Vector'])
    fin=add(t,'TexNoise');val(fin,'Scale',grain[0]);val(fin,'Detail',5)
    if brushed:
        mp=add(t,'Mapping');val(mp,'Scale',brushed);lk(t,src,mp.inputs[0]);lk(t,mp.outputs[0],fin.inputs['Vector'])
    else:lk(t,tc.outputs['Object'],fin.inputs['Vector'])
    mr=add(t,'MapRange');val(mr,1,.32);val(mr,2,.68);val(mr,3,max(.03,rough-smudge));val(mr,4,rough+smudge);lk(t,big.outputs[0],mr.inputs[0])
    if brushed:
        a=add(t,'Math',operation='MULTIPLY_ADD');val(a,1,.22);lk(t,fin.outputs[0],a.inputs[0]);a2=add(t,'Math',operation='SUBTRACT');val(a2,1,.11);lk(t,mr.outputs[0],a2.inputs[0]);lk(t,a2.outputs[0],a.inputs[2]);lk(t,a.outputs[0],b.inputs['Roughness'])
    else:lk(t,mr.outputs[0],b.inputs['Roughness'])
    cr=add(t,'MixRGB');val(cr,1,(*[q*.82 for q in base],1));val(cr,2,(*[q*1.14 for q in base],1));lk(t,big.outputs[0],cr.inputs[0]);col=cr.outputs[0]
    val(b,'Metallic',metallic);val(b,'Coat Weight',coat);val(b,'Coat Roughness',.06)
    if aniso:val(b,'Anisotropic',aniso)
    bp=add(t,'Bump');val(bp,'Strength',grain[1]*4);val(bp,'Distance',.002);lk(t,fin.outputs[0],bp.inputs['Height']);lk(t,bp.outputs[0],b.inputs['Normal'])
    if wear:
        bv=add(t,'Bevel',samples=3);val(bv,'Radius',.006);ge=add(t,'NewGeometry');d=add(t,'VectorMath',operation='DOT_PRODUCT');lk(t,bv.outputs[0],d.inputs[0]);lk(t,ge.outputs['True Normal'],d.inputs[1])
        ch=add(t,'TexNoise');val(ch,'Scale',26);val(ch,'Detail',8);val(ch,'Roughness',.75);lk(t,tc.outputs['Object'],ch.inputs['Vector'])
        iv=add(t,'MapRange');val(iv,1,.985);val(iv,2,.90);lk(t,d.outputs['Value'],iv.inputs[0]);cm=add(t,'MapRange');val(cm,1,.50);val(cm,2,.62);lk(t,ch.outputs[0],cm.inputs[0])
        mu=add(t,'Math',operation='MULTIPLY');lk(t,iv.outputs[0],mu.inputs[0]);lk(t,cm.outputs[0],mu.inputs[1]);mw=add(t,'Math',operation='MULTIPLY');val(mw,1,wear);lk(t,mu.outputs[0],mw.inputs[0])
        mx=add(t,'MixRGB');val(mx,2,(.42,.43,.45,1));lk(t,mw.outputs[0],mx.inputs[0]);lk(t,col,mx.inputs[1]);col=mx.outputs[0]
        me=add(t,'MapRange');val(me,3,metallic);val(me,4,1);lk(t,mw.outputs[0],me.inputs[0]);lk(t,me.outputs[0],b.inputs['Metallic'])
    lk(t,col,b.inputs['Base Color']);return m
def floormat(nm,tile,polar=False):
    """抛光地板：大块拼接，缝里嵌金属条，每块反光略有不同，有擦痕"""
    m,t,b=nt(nm);tc=add(t,'TexCoord');vec=tc.outputs['Object']
    br=add(t,'TexBrick',offset=.5);val(br,'Color1',(.2,.2,.2,1));val(br,'Color2',(.8,.8,.8,1));val(br,'Mortar',(.5,.5,.5,1));val(br,'Scale',1);val(br,'Brick Width',tile[0]);val(br,'Row Height',tile[1]);val(br,'Mortar Size',.007);val(br,'Mortar Smooth',.1);lk(t,vec,br.inputs['Vector'])
    bw=add(t,'RGBToBW');lk(t,br.outputs['Color'],bw.inputs[0])
    n=add(t,'TexNoise');val(n,'Scale',.8);val(n,'Detail',10);val(n,'Roughness',.7);lk(t,vec,n.inputs['Vector'])
    mp=add(t,'Mapping');val(mp,'Rotation',(0,0,.5));val(mp,'Scale',(1.2,38,1));lk(t,vec,mp.inputs[0]);sc_=add(t,'TexNoise');val(sc_,'Scale',2);val(sc_,'Detail',6);lk(t,mp.outputs[0],sc_.inputs['Vector'])
    s1=add(t,'MapRange');val(s1,1,.60);val(s1,2,.74);val(s1,3,0);val(s1,4,.09);lk(t,sc_.outputs[0],s1.inputs[0])
    r=add(t,'MapRange');val(r,1,.3);val(r,2,.7);val(r,3,.07);val(r,4,.20);lk(t,n.outputs[0],r.inputs[0])
    q=add(t,'MapRange');val(q,1,.2);val(q,2,.8);val(q,3,-.02);val(q,4,.05);lk(t,bw.outputs[0],q.inputs[0])
    a=add(t,'Math',operation='ADD');lk(t,r.outputs[0],a.inputs[0]);lk(t,s1.outputs[0],a.inputs[1]);a2=add(t,'Math',operation='ADD');lk(t,a.outputs[0],a2.inputs[0]);lk(t,q.outputs[0],a2.inputs[1]);lk(t,a2.outputs[0],b.inputs['Roughness'])
    cr=add(t,'MixRGB');val(cr,1,(.022,.026,.032,1));val(cr,2,(.040,.045,.054,1));lk(t,bw.outputs[0],cr.inputs[0]);mx=add(t,'MixRGB');val(mx,2,(.30,.33,.37,1));lk(t,br.outputs['Fac'],mx.inputs[0]);lk(t,cr.outputs[0],mx.inputs[1]);lk(t,mx.outputs[0],b.inputs['Base Color']);lk(t,br.outputs['Fac'],b.inputs['Metallic'])
    val(b,'Specular IOR Level',.62)
    bp=add(t,'Bump',invert=True);val(bp,'Strength',.5);val(bp,'Distance',.004);lk(t,br.outputs['Fac'],bp.inputs['Height']);lk(t,bp.outputs[0],b.inputs['Normal']);return m
FLOOR=floormat('floor',(1.8,.9))
DARK=surf('dark',(.050,.055,.064),.40,.3,grain=(240,.05))
HERO=surf('hero',(.040,.044,.052),.36,.2,grain=(420,.06),wear=.8,coat=.12)
WALL=surf('wall',(.075,.082,.095),.48,.5,grain=(90,.03))
STEEL=surf('steel',(.40,.42,.45),.27,1,smudge=.07,brushed=(3,90,90),grain=(6,.012))
STEELU=surf('steelu',(.40,.42,.45),.25,1,smudge=.06,brushed=(1.5,140,1),grain=(5,.012),uv=True)
PAINT=surf('paint',(.36,.38,.405),.40,.0,grain=(300,.05),wear=.5,coat=.18)
SHELL=surf('shell',(.085,.092,.105),.26,.0,grain=(200,.02),coat=.5,smudge=.08)
RUB=surf('rubber',(.016,.017,.019),.58,0,grain=(260,.10))
LEA=surf('leather',(.030,.031,.034),.46,0,grain=(130,.16),smudge=.08)
BLK=surf('blk',(.006,.007,.008),.16,0,grain=(10,0),smudge=.05,coat=.4)
RED=surf('red',(.42,.035,.02),.33,0,grain=(200,.03),coat=.3)
CYA=emis('cy',(.22,.62,1),4.5);WHI=emis('wh',(.62,.84,1),5.2);AMB=emis('am',(1,.52,.16),7);DIMC=emis('dc',(.35,.7,1),1.6);WARM=emis('wm',(1,.66,.34),5);REDL=emis('rl',(1,.10,.05),5)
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
    o=mesh('s',v,f,m,bev,smooth);u=o.data.uv_layers.new(name='UV')
    for p in o.data.polygons:
        for li in p.loop_indices:
            q=o.data.loops[li].vertex_index;i,j=divmod(q,k)
            if j==0 and p.index%k==k-1 and p.index<n*k:j=k
            u.data[li].uv=((a0+(a1-a0)*i/n)*R0,j*.05)
    return o
def tube(pts,r,m,cyc=False):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=5;s=cu.splines.new('POLY');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*q,1)
    s.use_cyclic_u=cyc;s.use_smooth=True;o=bpy.data.objects.new('t',cu);COL.objects.link(o);cu.materials.append(m);return o
A=lambda r,a,z,cy=0:(r*math.sin(a),cy+r*math.cos(a),z)
rad=math.radians
# ---- 原型件：做一次，按材质合并，再到处引用 ----
import bmesh
MT=Matrix.Translation;RT=Matrix.Rotation;I4=Matrix.Identity(4)
def cyl(r,h,M,m,n=32,r2=None,bev=.0): # 沿局部 Z，从 0 到 h；带倒角的旋转体
    r2=r if r2 is None else r2;b=min(bev,r*.4,h*.4)
    prof=[(r,0),(r2+(r-r2)*(b/h if h else 0),h-b),(r2-b*.3,h-b*.3),(r2-b,h)] if b else [(r,0),(r2,h)]
    v=[];f=[]
    for q,z in prof:
        for i in range(n):a=2*math.pi*i/n;v.append((q*math.cos(a),q*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(n):f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    k=len(f);f+=[tuple(range(n))[::-1],tuple((len(prof)-1)*n+i for i in range(n))]
    o=mesh('y',v,f,m,mw=M)
    for p in o.data.polygons[:k]:p.use_smooth=True
    return o
def ball(r,M,m):
    v=[];f=[];n=32;k=16
    for j in range(k+1):
        for i in range(n):a=2*math.pi*i/n;b=math.pi*j/k;v.append((r*math.sin(b)*math.cos(a),r*math.sin(b)*math.sin(a),r*math.cos(b)))
    for j in range(k):
        for i in range(n):f.append((j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n))
    return mesh('o',v,f,m,smooth=True,mw=M)
def screw(M,r=.007,m=None):
    cyl(r,.003,M,m or STEEL,12,bev=.001);cyl(r*.5,.0006,M@MT((0,0,.0028)),BLK,6)
class proto:
    """with proto() as p: 里面建的物体被烘成每种材质一个网格；p.at(M) 放一份"""
    def __enter__(s):s.old=set(COL.objects);return s
    def __exit__(s,*e):
        if e[0]:return
        new=[o for o in COL.objects if o not in s.old];bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();by={}
        for o in new:
            me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(o.matrix_world);mt=o.data.materials[0];by.setdefault(mt.name,(mt,[]))[1].append(me)
        s.m=[]
        for nm,(mt,ms) in by.items():
            bm=bmesh.new()
            for me in ms:bm.from_mesh(me);bpy.data.meshes.remove(me)
            j=bpy.data.meshes.new('pr_'+nm);bm.to_mesh(j);bm.free();j.materials.clear();j.materials.append(mt)
            for p in j.polygons:p.material_index=0
            s.m.append(j)
        for o in new:bpy.data.objects.remove(o)
    def at(s,M):
        r=[]
        for me in s.m:o=bpy.data.objects.new('i',me);COL.objects.link(o);o.matrix_world=M;r.append(o)
        return r
# ---- 丝印字：同一张贴图按格取用 ----
DEC=bpy.data.images.load(D+'mon-decal.png')
def decmat(nm,emit,colr):
    m,t,b=nt(nm);i=add(t,'TexImage',image=DEC);val(b,'Base Color',(*colr,1));val(b,'Roughness',.5);lk(t,i.outputs[0],b.inputs['Alpha'])
    if emit:val(b,'Emission Color',(*colr,1));val(b,'Emission Strength',emit)
    return m
DECW=decmat('decw',0,(.55,.58,.60));DECE=decmat('dece',1.6,(.55,.82,1))
def decal(px,w,M,m=None): # px=(x0,y0,x1,y1)，2048x512，左上角起；局部 XY 面
    x0,y0,x1,y1=px;h=w*(y1-y0)/(x1-x0);o=mesh('de',[(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,1,2,3)],m or DECW,mw=M);u=o.data.uv_layers.new(name='UV')
    for l,q in zip(u.data,((x0,y1),(x1,y1),(x1,y0),(x0,y0))):l.uv=(q[0]/2048,1-q[1]/512)
    return o
lab=lambda k:((k%4)*512+20,(k>>2)*128+14,(k%4)*512+492,(k>>2)*128+116)
num=lambda k:(k*200+50,266,k*200+150,366)
# ---- 主看板：圆心在原点，半径 15，弧 112° ----
A=lambda r,a,z,cy=0:(r*math.sin(a),cy+r*math.cos(a),z)
rad=math.radians
R=15.;HA=rad(56);Z0=1.55;ZH=2*HA*R*.29
import os
im=bpy.data.images.load(D+('screen2.png' if os.path.exists(D+'screen2.png') else 'screen.png'))
def screenmat(nm,im,st,rough=.2):
    m=bpy.data.materials.new(nm);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];i=add(t,'TexImage',image=im,interpolation='Cubic',extension='EXTEND')
    val(b,'Base Color',(.004,.005,.006,1));val(b,'Roughness',rough);lk(t,i.outputs[0],b.inputs['Emission Color']);val(b,'Emission Strength',st);return m
SCR=screenmat('scr',im,2.4,.24)
N=180;v=[];uv=[]
for i in range(N+1):
    a=-HA+2*HA*i/N;v+=[A(R,a,Z0),A(R,a,Z0+ZH)]
o=mesh('screen',v,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(N)],SCR,smooth=True);u=o.data.uv_layers.new(name='UV')
for p in o.data.polygons:
    for li in p.loop_indices:
        k=o.data.loops[li].vertex_index;u.data[li].uv=((k//2)/N,k%2)
for i in range(1,14):
    a=-HA+2*HA*i/14;box(.007,.008,ZH,A(R-.004,a,Z0+ZH/2),BLK,0,rz=-a)
for z in(1/3,2/3):sweep([(0,-.003),(-.008,-.003),(-.008,.003),(0,.003)],R,-HA,HA,BLK,cz=Z0+ZH*z)
# 边框：双层型材、分段接缝、螺栓、发光槽
e=rad(1.2);NS=28
for z,s in((Z0,-1),(Z0+ZH,1)):
    sweep([(.5,.02*s),(-.06,.02*s),(-.09,.05*s),(-.13,.05*s),(-.40,.20*s),(-.40,.31*s),(-.36,.31*s),(-.36,.39*s),(-.42,.39*s),(-.42,.54*s),(-.2,.64*s),(.5,.64*s)],R,-HA-e,HA+e,DARK,cz=z,bev=.012,n=160)
    sweep([(-.365,.325*s),(-.38,.325*s),(-.38,.375*s),(-.365,.375*s)],R,-HA-e,HA+e,WHI if s<0 else CYA,cz=z,n=160)
    sweep([(-.105,.048*s),(-.125,.048*s),(-.125,.058*s),(-.105,.058*s)],R,-HA-e,HA+e,STEELU,cz=z,n=160)
    for i in range(NS+1):
        a=-HA+2*HA*i/NS;B=MT(A(R-.42,a,z+.465*s))@RT(-a,4,'Z');box(.018,.05,.17,(0,.0,0),BLK,.003,par=B)
        if i<NS:
            a2=a+HA/NS;B=MT(A(R-.425,a2,z+.465*s))@RT(-a2,4,'Z');box(.62,.03,.085,(0,-.004,0),DARK,.01,par=B)
            for x in(-.27,.27):screw(B@MT((x,-.019,0))@RT(math.pi/2,4,'X'),.013)
            if i%4==1:decal(num(i%10),.09,B@MT((.0,-.0205,0))@RT(math.pi/2,4,'X'))
            elif s<0:
                for x in range(-7,8):box(.012,.01,.05,(x*.026,-.017,0),BLK,0,par=B)
for s in(-1,1):
    a=s*(HA+rad(1.6));B=MT(A(R-.1,a,Z0+ZH/2))@RT(-a,4,'Z');box(.7,1.1,ZH+1.5,(0,0,0),DARK,.05,par=B);box(.05,.03,ZH*.86,(0,-.565,0),CYA,0,par=B)
    for x in(-.12,.12):box(.03,.05,ZH*.9,(x,-.56,0),STEEL,.008,par=B)
    for z in range(-7,8):box(.34,.03,.02,(0,-.555,z*.58),BLK,.002,par=B)
    for q in range(1,5):
        a=s*(HA+rad(5+q*7));B=MT(A(R+.1,a,5))@RT(-a,4,'Z');box(1.75,.5,9.9,(0,0,0),WALL,.05,par=B)
        for z in range(7):box(1.3,.08,1.05,(0,-.27,-4.1+z*1.25),DARK if z%2 else SHELL,.03,par=B);box(.9,.02,.02,(0,-.32,-3.7+z*1.25),DIMC if z%3 else AMB,0,par=B)
sweep([(0.6,-.8),(3,-.8),(3,ZH+4),(0.6,ZH+4)],R,-HA-.05,HA+.05,RUB)
# 看板下方裙墙：百叶、检修门、洗墙灯
with proto() as SK:
    box(.98,.06,.36,(0,0,0),WALL,.012);box(.80,.03,.25,(0,-.035,0),DARK,.01)
    for i in range(7):box(.34,.03,.012,(-.19,-.05,-.09+i*.03),STEEL,.002,rx=.5)
    box(.30,.012,.19,(.20,-.052,0),SHELL,.008);box(.09,.02,.018,(.20,-.064,.045),STEEL,.005);box(.03,.008,.012,(.31,-.058,-.06),CYA,0)
    for x in(-.45,.45):
        for z in(-.14,.14):screw(MT((x,-.031,z))@RT(math.pi/2,4,'X'),.01)
for i in range(-13,14):
    a=rad(i*4.1);SK.at(MT(A(14.72,a,.74))@RT(-a,4,'Z'))
sweep([(0,0),(-.16,0),(-.16,.05),(-.10,.07),(0,.07)],14.66,-HA,HA,DARK,cz=.54,bev=.008);sweep([(-.05,.071),(-.09,.071),(-.09,.076),(-.05,.076)],14.66,-HA,HA,DIMC,cz=.54)
# ---- 地面与台阶 ----
box(60,60,.2,(0,0,-.1),FLOOR,0)
for r,z in((11.6,.18),(12.2,.36),(12.8,.54)):
    sweep([(0,0),(2.6,0),(2.6,z),(0,z)],r,-rad(68),rad(68),SHELL,bev=.008,n=160)
    sweep([(-.012,z-.028),(.075,z-.028),(.075,z+.004),(-.012,z+.004)],r,-rad(68),rad(68),STEELU,bev=.003,n=160)
    for q in range(4):sweep([(.10+q*.028,z),(.114+q*.028,z),(.114+q*.028,z+.004),(.10+q*.028,z+.004)],r,-rad(68),rad(68),RUB,n=160)
    sweep([(-.003,z-.062),(-.010,z-.062),(-.010,z-.040),(-.003,z-.040)],r,-rad(68),rad(68),CYA,n=160)
for r in(5.75,8.35,11.0):sweep([(-.03,0),(.03,0),(.03,.003),(-.03,.003)],r,-rad(80),rad(80),STEELU,n=160)
# 走道两侧的矮扶手
for s in(-1,1):
    P=[(s*1.52,11.0,.02),(s*1.52,11.0,.78),(s*1.52,11.12,.90),(s*1.52,13.1,1.36),(s*1.52,13.3,1.36),(s*1.52,13.3,.55)];tube(P,.022,STEEL)
    for y,z0,z1 in((11.9,.18,1.08),(12.55,.36,1.23)):tube([(s*1.52,y,z0),(s*1.52,y,z1)],.014,STEEL)
    for y,z in((11.0,0),(13.3,.54)):cyl(.05,.012,MT((s*1.52,y,z)),STEEL,bev=.003)
# 地面灯线嵌在金属槽里；走道是防滑格栅板
for s in(-1,1):
    box(.10,9.2,.008,(s*1.35,6.6,.003),STEEL,.002);box(.030,9.2,.006,(s*1.35,6.6,.0062),CYA,0)
for i in range(9):
    y=2.6+i*1.05;box(2.3,.045,.006,(0,y,.003),STEEL,.001);box(2.26,.012,.004,(0,y,.0055),DIMC,0)
    if i<8:
        box(2.2,.86,.006,(0,y+.525,.003),SHELL,.003)
        for j in range(11):box(1.96,.022,.004,(0,y+.22+j*.061,.0075),RUB,0)
        for sx in(-1,1):
            for sy in(-1,1):screw(MT((sx*1.04,y+.525+sy*.37,.006)),.014)
with proto() as HT: # 地面检修盖
    box(.8,.8,.008,(0,0,.002),SHELL,.004);box(.74,.74,.004,(0,0,.006),DARK,.002);box(.16,.05,.006,(0,-.27,.008),BLK,.002);tube([(-.05,-.27,.012),(.05,-.27,.012)],.006,STEEL)
    for i in range(4):screw(MT((.34*(1 if i%2 else -1),.34*(1 if i>1 else -1),.008)),.014)
for d,r in((-19,8.0),(19,8.0),(-34,8.35),(34,8.35),(-11,5.3),(11,5.3)):a=rad(d);HT.at(MT(A(r,a,0))@RT(-a,4,'Z'))
# ---- 顶棚：桁架肋、穿孔板、环形风管、吊灯 ----
ZT=11.3
box(60,60,.3,(0,0,ZT+1.6),DARK,0)
with proto() as RB:
    x0,x1=4.5,16.5;zz=lambda x:ZT+.1-(x-x0)/12.
    prism([(x0,ZT+.13),(x1,ZT-.87),(x1,ZT-.80),(x0,ZT+.20)],.34,SHELL,.012);prism([(x0,ZT+.62),(x1,ZT-.18),(x1,ZT-.08),(x0,ZT+.72)],.26,DARK,.012)
    prism([(x0,ZT+.13),(x1,ZT-.87),(x1,ZT-.1),(x0,ZT+.7)],.03,WALL,0)
    for i in range(16):
        x=x0+.35+i*.75;z=zz(x);box(.10,.05,.62,(0,x,z+.36),STEEL,.006,rx=.45 if i%2 else -.45)
        for s in(-1,1):screw(MT((s*.12,x,z+.028))@RT(math.pi,4,'X'),.018)
    box(.035,11.6,.012,(0,10.5,ZT-.385),DIMC,0,rx=-.0833)
with proto() as CP: # 肋间的穿孔吸声板与线槽
    for i in range(6):
        y=5.6+i*1.9;w=y*math.tan(rad(4.5))*2-.55;z=ZT+.62-(y-4.5)/12.
        box(w,1.7,.05,(0,y,z),SHELL if i%2 else WALL,.012,rx=-.0833)
        for q in range(max(2,int(w/.16))):
            X=-w/2+.10+q*.16
            if X<w/2-.05:box(.05,1.45,.012,(X,y,z-.03),BLK,0,rx=-.0833)
for i in range(-9,10):
    RB.at(RT(-rad(i*9),4,'Z'))
    if i<9:CP.at(RT(-rad(i*9+4.5),4,'Z'))
for r,h in((4.6,.7),(8.6,.5),(12.4,.5)):
    sweep([(-.2,0),(.2,0),(.2,h),(-.2,h)],r,-math.pi,math.pi,DARK,n=160,cz=ZT-.25-(r>10)*.35,bev=.02)
    sweep([(-.13,-.02),(.13,-.02),(.13,.0),(-.13,.0)],r,-math.pi,math.pi,STEELU,n=160,cz=ZT-.25-(r>10)*.35,bev=.004)
sweep([(-.06,-.032),(.06,-.032),(.06,-.02),(-.06,-.02)],4.6,-math.pi,math.pi,WARM,n=160,cz=ZT-.25)
for r,z,d in((10.4,ZT-.62,.16),(10.85,ZT-.60,.09),(13.7,ZT-1.02,.13)):
    tube([A(r,rad(q),z) for q in range(-84,85,2)],d,WALL if d>.1 else RUB)
    for q in range(-81,82,9):
        a=rad(q+2);M=MT(A(r,a,z))@RT(-a,4,'Z')@RT(math.pi/2,4,'Y');cyl(d*1.16,.07,M,STEEL,24,bev=.008)
with proto() as SP: # 吊装射灯
    tube([(0,0,.55),(0,0,.1)],.018,STEEL);box(.17,.04,.03,(0,0,.10),STEEL,.006)
    for s in(-1,1):box(.012,.04,.18,(s*.085,0,.02),STEEL,.004)
    M=RT(-.42,4,'X');cyl(.072,.24,M@MT((0,0,-.14)),SHELL,32,bev=.012);cyl(.080,.03,M@MT((0,0,-.155)),STEEL,32,bev=.004);cyl(.055,.004,M@MT((0,0,-.158)),WARM,32)
    for i in range(5):cyl(.077,.006,M@MT((0,0,.0+i*.017)),BLK,32)
for r,ds in((9.0,(-40,-31,-22,-13,13,22,31,40)),(12.0,(-45,-36,-27,-18,-9,0,9,18,27,36,45))):
    for d in ds:a=rad(d+4.5 if r<10 else d+2.2);SP.at(MT(A(r,a,ZT-.75-(r>10)*.42))@RT(-a,4,'Z'))
# ---- 小屏 ----
CM=[screenmat('c%d'%i,bpy.data.images.load(D+'mon-%d.png'%i),1.55,.14) for i in range(7)]
def crop(x0,y0,x1,y1,nm):
    import numpy as np
    k=im.size[0]/5760;x0,y0,x1,y1=[int(q*k) for q in(x0,y0,x1,y1)];PX=np.empty(im.size[0]*im.size[1]*4,dtype=np.float32);im.pixels.foreach_get(PX);H=im.size[1];q=PX.reshape(H,im.size[0],4)[H-y1:H-y0,x0:x1]
    j=bpy.data.images.new(nm,x1-x0,y1-y0);j.pixels.foreach_set(q.ravel().copy());j.pack();return j
CM.append(screenmat('c7',crop(2250,150,3860,1130,'pl'),1.7,.12))
def scr(w,h,mw,mi):
    o=mesh('sc',[(-w/2,0,0),(w/2,0,0),(w/2,0,h),(-w/2,0,h)],[(0,1,2,3)],CM[mi],mw=mw);u=o.data.uv_layers.new(name='UV')
    for l,q in zip(u.data,((0,0),(1,0),(1,1),(0,1))):l.uv=q
KEY=emis('key',(.55,.82,1),.8);KEYA=emis('keya',(1,.55,.2),1.3);KEYD=surf('keyd',(.085,.09,.10),.42,0,grain=(300,.05))
def keys(M,w,d,nx,ny,lit=.10,hz=.011):
    vs={0:[[],[]],1:[[],[]],2:[[],[]]}
    for i in range(nx):
        for j in range(ny):
            q=random.random();k=0 if q>lit else 1 if q>lit*.28 else 2;X=-w/2+(i+.5)*w/nx;Y=-d/2+(j+.5)*d/ny;a,b=w/nx*.42,d/ny*.42;v,f=vs[k]
            def cap(x,y,a,b,z0,z1,v,f):
                n=len(v);t=min(a,b)*.22
                for z,ia in((z0,0),(z1-t*.6,t*.3),(z1,t)):v+=[(x-a+ia,y-b+ia,z),(x+a-ia,y-b+ia,z),(x+a-ia,y+b-ia,z),(x-a+ia,y+b-ia,z)]
                f+=[tuple(n+8+z for z in range(4))]+[(n+l*4+c,n+l*4+(c+1)%4,n+l*4+4+(c+1)%4,n+l*4+4+c) for l in(0,1) for c in range(4)]
            if k==0:cap(X,Y,a,b,0,hz,v,f)
            else: # 点亮的键：深色键帽，中间一条透光
                cap(X,Y,a,b,0,hz,*vs[0]);n=len(v);p,q2=a*.62,b*.42;v+=[(X-p,Y-q2,hz+.0004),(X+p,Y-q2,hz+.0004),(X+p,Y+q2,hz+.0004),(X-p,Y+q2,hz+.0004)];f+=[(n,n+1,n+2,n+3)]
    for k,m in((0,KEYD),(1,KEY),(2,KEYA)):
        if vs[k][0]:mesh('k',vs[k][0],vs[k][1],m,mw=M)
def knob(M,r=.017,h=.02,m=None):
    cyl(r*1.45,.002,M,STEEL,40,bev=.0006);cyl(r,h,M@MT((0,0,.002)),m or RUB,40,r*.9,bev=.003)
    for i in range(20):box(.0016,.0022,h*.78,(0,r*.985,h*.42),BLK,0,par=M@RT(i*math.pi/10,4,'Z'))
    cyl(r*.72,.0012,M@MT((0,0,h+.002)),STEEL,32,bev=.0004);box(.002,r*.6,.001,(0,r*.4,h+.0035),WHI,0,par=M@RT(random.uniform(-2,2),4,'Z'))
# ---- 工位 ----
DW=2.0
def deskbody(top):
    with proto() as p:
        w=DW
        prism([(-.455,.705),(-.44,.728),(.0,.795),(.44,.845),(.44,.80),(.0,.745),(-.42,.672),(-.45,.68)],w-.02,top,.006)
        tube([(-w/2+.05,-.462,.706),(w/2-.05,-.462,.706)],.021,LEA) # 腕托
        for s in(-1,1): # 侧板：钢框夹芯
            prism([(-.47,.66),(-.43,.755),(.02,.88),(.46,1.0),(.49,.98),(.49,.03),(.02,.03),(-.06,.50)],.045,SHELL,.010,MT((s*(w/2+.018),0,0)))
            prism([(-.36,.68),(.02,.80),(.43,.92),(.43,.12),(.09,.12),(.0,.54)],.012,PAINT,.004,MT((s*(w/2+.045),0,0)))
            for y,z in((-.27,.68),(.38,.86),(.38,.18),(.14,.18)):screw(MT((s*(w/2+.052),y,z))@RT(s*math.pi/2,4,'Y'),.012)
            box(.05,.56,.03,(s*(w/2+.018),.24,.015),STEEL,.006)
        # 膝下：左右设备柜，中间留空
        for s in(-1,1):
            box(.56,.42,.58,(s*.69,.19,.36),DARK,.012)
            for j in range(3):
                z=.185+j*.175;box(.52,.02,.16,(s*.69,-.028,z),PAINT if top is PAINT else SHELL,.008);box(.16,.018,.012,(s*.69,-.045,z+.045),STEEL,.004);box(.022,.006,.010,(s*.69+.21,-.040,z+.045),CYA if j else AMB,0)
                for x in range(9):box(.010,.006,.045,(s*.69-.12+x*.030,-.038,z-.028),BLK,0)
            box(.5,.38,.05,(s*.69,.19,.045),BLK,.004)
        box(.84,.03,.62,(0,.38,.36),WALL,.008);box(.80,.012,.014,(0,.355,.64),CYA,0)
        for i in range(8):box(.6,.012,.012,(0,.358,.14+i*.04),BLK,0)
        for x in(-.2,-.1,.13,.22):tube([(x,.34,.68),(x+.02,.33,.4),(x-.03,.34,.08)],.010,RUB)
        box(w*.92,.010,.010,(0,-.449,.672),CYA,0)
        sl=math.atan2(.067,.44);K=MT((0,-.22,.7615))@RT(sl,4,'X')
        for s in(-1,1):
            box(.62,.205,.008,(s*.60,.0,.002),BLK,.003,par=K);keys(K@MT((s*.60,.0,.004)),.60,.19,18,6)
            for i in range(4):knob(K@MT((s*(.36+i*.075)+s*.10,.145,.001)),.014,.018)
            keys(K@MT((s*.80,.145,.001)),.20,.045,6,2,.5,.007)
        box(.30,.20,.010,(0,.0,.003),SHELL,.005,par=K);cyl(.046,.008,K@MT((0,.0,.006)),STEEL,40,bev=.002);ball(.034,K@MT((0,.0,.014)),BLK)
        for s in(-1,1):knob(K@MT((s*.105,.035,.008)),.022,.026,STEEL);keys(K@MT((s*.105,-.055,.008)),.07,.045,3,2,.6,.007)
        box(.96,.05,.012,(0,.155,.004),BLK,.003,par=K)
        box(w*.88,.05,.035,(0,.33,.862),STEEL,.008);box(w*.86,.005,.008,(0,.303,.862),DIMC,0) # 显示器横梁
        for j in(-1,0,1):
            Q=MT((j*DW*.325,.30-abs(j)*.07,.955))@RT(-j*.30,4,'Z')@RT(-.16,4,'X')
            box(.632,.016,.405,(0,.010,.197),SHELL,.006,par=Q);box(.622,.004,.395,(0,.0015,.197),BLK,.002,par=Q)
            prism([(.018,.06),(.018,.34),(.05,.29),(.05,.11)],.34,DARK,.01,Q)
            for i in range(9):box(.24,.004,.006,(0,.051,.14+i*.014),BLK,0,par=Q)
            box(.05,.045,.26,(0,.055,.02),STEEL,.008,par=Q);cyl(.026,.07,Q@MT((-.035,.055,-.035))@RT(math.pi/2,4,'Y'),STEEL,24,bev=.004)
            box(.018,.003,.003,(.285,-.0015,.008),CYA,0,par=Q);box(.20,.022,.014,(0,.012,.408),DARK,.004,par=Q)
    return p
DP=[deskbody(DARK),deskbody(PAINT)]
def desk(r,a,z,seed):
    M=MT(A(r,a,z))@RT(-a,4,'Z');DP[seed%2].at(M)
    for j in(-1,0,1):
        Q=M@MT((j*DW*.325,.30-abs(j)*.07,.955))@RT(-j*.30,4,'Z')@RT(-.16,4,'X');scr(.606,.379,Q@MT((0,-.0009,.009)),(seed*3+j+1)%7)
    K=M@MT((0,-.22,.7615))@RT(math.atan2(.067,.44),4,'X');scr(.94,.04,K@MT((0,.135,.0105))@RT(-math.pi/2,4,'X'),(seed+2)%7)
    if seed%3==0: # 杯子
        q=M@MT((.93*(1 if seed%2 else -1),-.05,.80));cyl(.034,.09,q,PAINT if seed%2==0 else SHELL,32,.037,bev=.003);cyl(.031,.001,q@MT((0,0,.0895)),BLK,32)
    if seed%3==1: # 耳机
        q=M@MT((-.30,-.02,.80));tube([q@Vector((.075*math.cos(t/10*math.pi),0,.002+.085*math.sin(t/10*math.pi))) for t in range(11)],.007,SHELL)
        for s in(-1,1):cyl(.033,.028,q@MT((s*.075-.014,0,.0))@RT(math.pi/2,4,'Y'),LEA,24,bev=.008)
    if seed%4==2: # 平板
        q=M@MT((.27,-.36,.752))@RT(.15,4,'X')@RT(.25,4,'Z');box(.17,.12,.007,(0,0,.006),BLK,.003,par=q);scr(.155,.105,q@MT((0,-.0525,.0098))@RT(-math.pi/2,4,'X'),(seed+1)%7)
# ---- 座椅：包覆式壳体、分段软垫 ----
def shell(fn,nu,nv,th,m,sub=1):
    v=[fn(i/nu*2-1,j/nv) for j in range(nv+1) for i in range(nu+1)];f=[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)]
    o=mesh('h',v,f,m,smooth=True);s=o.modifiers.new('s','SOLIDIFY');s.thickness=th;s.offset=0
    if sub:o.modifiers.new('d','SUBSURF').render_levels=sub;o.modifiers['d'].levels=sub
    return o
with proto() as CH:
    hw=lambda t:.255-.03*math.cos(t*5.2)-.07*max(0,t-.78)*4
    def bk(off,sc,rib):
        def f(u,t):
            y=-.23-.10*t-.035*math.sin(t*3.0)+.11*abs(u)**2.4*(1-.5*t)+off;z=.50+.74*t
            if rib:y+=.012*abs(math.sin(t*math.pi*7))**.35*(1-abs(u)**6)+(.010 if abs(u)<.62 else .02)
            return(u*hw(t)*sc,y,z)
        return f
    shell(bk(0,1.06,0),12,16,.022,SHELL);shell(bk(.022,.94,1),20,56,.03,LEA)
    def st(u,t):return(u*(.26-.03*t),-.22+.48*t,.475+.045*abs(u)**3+.012*abs(math.sin(t*math.pi*5))**.35-.03*max(0,t-.8)*5*max(0,t-.8)*5*.6)
    shell(st,16,40,.06,LEA);box(.44,.42,.035,(0,.0,.425),SHELL,.012)
    prism([(-.335,.60),(-.300,.60),(-.375,1.10),(-.405,1.10)],.09,SHELL,.014) # 背脊
    for x in(-1,1):
        tube([(x*(.135+.02*math.sin(t*3.1)),bk(-.013,1.06,0)((x*(.135+.02*math.sin(t*3.1)))/(hw(t)*1.06),t)[1],.50+.74*t) for t in[.12+i*.045 for i in range(17)]],.0035,STEEL)
        for i in range(6):
            t=.30+i*.055;tube([(x*q,bk(-.013,1.06,0)(x*q/(hw(t)*1.06),t)[1],.50+.74*t) for q in(.165,.19,.215)],.004,BLK)
    box(.05,.010,.008,(0,-.372,.80),CYA,0,rx=.14)
    prism([(-.325,1.25),(-.355,1.25),(-.36,1.40),(-.325,1.41)],.26,LEA,.014);prism([(-.352,1.27),(-.368,1.27),(-.372,1.38),(-.355,1.39)],.22,SHELL,.006)
    for s in(-1,1):tube([(s*.06,-.345,1.16),(s*.06,-.345,1.30)],.008,STEEL)
    for s in(-1,1):
        box(.075,.30,.030,(s*.325,.0,.715),LEA,.013);box(.055,.22,.014,(s*.325,.0,.694),SHELL,.004)
        tube([(s*.325,-.05,.69),(s*.325,-.05,.52),(s*.30,-.05,.45),(s*.18,-.05,.43)],.015,STEEL)
    cyl(.055,.05,MT((0,0,.37)),SHELL,32,bev=.008);cyl(.028,.28,MT((0,0,.10)),STEEL,32);cyl(.042,.14,MT((0,0,.09)),SHELL,32,bev=.006)
    for i in range(5):
        t=i*1.2566;q=RT(t,4,'Z');prism([(.02,.06),(.02,.105),(.30,.078),(.30,.055)],.045,STEEL,.008,q);cyl(.028,.022,q@MT((-.026,.29,.028))@RT(math.pi/2,4,'Y'),RUB,24,bev=.005);cyl(.028,.022,q@MT((.004,.29,.028))@RT(math.pi/2,4,'Y'),RUB,24,bev=.005)
def chair(r,a,z,tw):CH.at(MT(A(r,a,z))@RT(-a+tw,4,'Z'))
k=0
for r,z,ns in((9.7,0,(-39,-26,-13,13,26,39)),(6.9,0,(-46,-28,28,46))):
    for d in ns:
        a=rad(d);desk(r,a,z,k);chair(r-.95-random.random()*.12,a+random.uniform(-.02,.02),z,random.uniform(-.5,.5));k+=1
# ---- 舰长台平台 ----
CZ=1.15;CY=-6.2
sweep([(-3.6,0),(-.10,0),(-.10,.012),(0,.012),(0,-.05),(-.04,-.05),(-.04,-.11),(0,-.11),(0,-.18),(-.25,-.44),(-.6,-1.2),(-3.6,-1.2)],3.6,-rad(100),rad(100),STEELU,cz=CZ,cy=CY,bev=.008,n=160)
box(9,9,.16,(0,-8.6,CZ-.081),FLOOR,.02)
sweep([(-.030,-.098),(-.018,-.098),(-.018,-.062),(-.030,-.062)],3.6,-rad(100),rad(100),WHI,cz=CZ,cy=CY,n=160)
RA=3.35
tube([A(RA,rad(q),CZ+1.02,CY) for q in range(-95,96)],.030,LEA) # 扶手：皮面，下托金属
sweep([(-.034,-.014),(.034,-.014),(.034,.004),(-.034,.004)],RA,-rad(95),rad(95),STEELU,cz=CZ+.988,cy=CY,bev=.004,n=160)
sweep([(-.012,-.022),(.012,-.022),(.012,-.014),(-.012,-.014)],RA,-rad(95),rad(95),WHI,cz=CZ+.988,cy=CY,n=160)
for zz in(.72,.51,.30):tube([A(RA,rad(q),CZ+zz,CY) for q in range(-95,96)],.0085,STEEL)
with proto() as PO:
    for s in(-1,1):prism([(-.050,0),(.050,0),(.030,.97),(-.030,.97)],.009,STEEL,.002,MT((s*.016,0,0)))
    for zz in(.72,.51,.30):cyl(.017,.052,MT((-.026,0,zz))@RT(math.pi/2,4,'Y'),SHELL,24,bev=.003);cyl(.007,.058,MT((-.029,0,zz))@RT(math.pi/2,4,'Y'),STEEL,6)
    box(.13,.17,.016,(0,0,.008),SHELL,.004);box(.08,.12,.03,(0,0,.02),STEEL,.006)
    for sx in(-1,1):
        for sy in(-1,1):screw(MT((sx*.05,sy*.07,.016)),.009)
for q in range(-90,91,18):
    if q:a=rad(q);PO.at(MT(A(RA,a,CZ,CY))@RT(-a,4,'Z'))
# ---- 舰长操作台 ----
M=MT((0,-3.75,CZ))
prism([(-.375,.862),(-.36,.880),(.36,1.018),(.375,1.0),(.36,.90),(.12,.78),(.10,0),(-.10,0),(-.14,.74),(-.36,.815)],2.26,HERO,.010,M)
for s in(-1,1):
    E=M@MT((s*1.175,0,0));prism([(-.405,.79),(-.405,.885),(-.38,.915),(.38,1.062),(.41,1.04),(.40,.88),(.15,.74),(.17,0),(-.17,0),(-.18,.70)],.075,HERO,.014,E)
    prism([(-.33,.80),(-.33,.865),(.33,.995),(.33,.90),(.10,.76),(.12,.10),(-.12,.10),(-.13,.74)],.010,SHELL,.004,E@MT((s*.040,0,0)))
    prism([(-.36,.921),(.36,1.061),(.36,1.067),(-.36,.927)],.012,STEEL,.001,E) # 顶部嵌条
    for y,z in((-.36,.85),(.36,.98),(.0,.80),(.0,.20)):screw(E@MT((s*.046,y,z))@RT(s*math.pi/2,4,'Y'),.012)
tube([M@Vector((-1.12,-.425,.868)),M@Vector((1.12,-.425,.868))],.020,LEA) # 前沿扶手
for x in(-1.0,-.5,0,.5,1.0):box(.030,.06,.018,(x,-.395,.862),STEEL,.004,par=M);cyl(.0235,.05,M@MT((x-.025,-.425,.868))@RT(math.pi/2,4,'Y'),STEEL,24,bev=.004)
sl=math.atan2(.138,.72);K=M@MT((0,0,.9495))@RT(sl,4,'X')
def bezel(w,h,X,Y): # 四边高起的屏框与玻璃
    b=.020
    for sx,sy,x,y in((w+2*b,b,0,-h/2-b/2),(w+2*b,b,0,h/2+b/2),(b,h,-w/2-b/2,0),(b,h,w/2+b/2,0)):box(sx,sy,.014,(X+x,Y+y,.006),SHELL,.004,par=K)
    box(w+.004,h+.004,.004,(X,Y,-.0005),BLK,0,par=K)
    for sx in(-1,1):
        for sy in(-1,1):screw(K@MT((X+sx*(w/2+b/2),Y+sy*(h/2+b/2),.0128)),.0055)
bezel(.74,.45,0,.095);bezel(.52,.36,-.80,.14);bezel(.52,.36,.80,.14)
def flat(w,h,X,Y,mi):scr(w,h,K@MT((X,Y-h/2,.0024))@RT(-math.pi/2,4,'X'),mi)
_n=set(COL.objects)
flat(.74,.45,0,.095,7);flat(.52,.36,-.80,.14,0);flat(.52,.36,.80,.14,1)
DESK=[o for o in COL.objects if o not in _n]
# 油门：两侧各一对推杆，带刻度槽
for s in(-1,1):
    box(.105,.34,.008,(s*.455,.13,.003),SHELL,.004,par=K)
    for j,t in((-1,.06),(1,-.02) if s<0 else (1,.10)):
        x=s*.455+j*.024;box(.010,.29,.002,(x,.13,.0075),BLK,0,par=K);box(.003,.12+t,.001,(x+.010,.045+t/2,.0078),CYA if s<0 else AMB,0,par=K)
        Q=K@MT((x,.10+t,.004))@RT(-.18+t,4,'X');box(.007,.016,.075,(0,0,.036),STEEL,.002,par=Q);box(.036,.024,.034,(0,0,.086),HERO,.008,par=Q);box(.030,.003,.004,(0,-.012,.094),CYA if s<0 else AMB,0,par=Q)
    for i in range(11):box(.012 if i%5 else .020,.0015,.0006,(s*.455,-.005+i*.027,.0074),STEEL,0,par=K)
# 下排：键区、旋钮、轨迹球、带护盖的开关
for s in(-1,1):
    box(.44,.135,.006,(s*.845,-.255,.002),BLK,.003,par=K);keys(K@MT((s*.845,-.255,.004)),.425,.122,14,4,.22,.010)
    for i in range(3):knob(K@MT((s*(.47+i*.062),-.262,.001)),.018,.022);box(.02,.0025,.001,(s*(.47+i*.062),-.225,.0008),CYA if i else AMB,0,par=K)
    decal(lab(0 if s<0 else 2),.11,K@MT((s*.455,-.075,.0008)));decal(lab(6 if s<0 else 3),.12,K@MT((s*.70,-.150,.0008)))
box(.72,.13,.006,(0,-.255,.002),SHELL,.004,par=K)
cyl(.052,.010,K@MT((0,-.255,.004)),STEEL,48,bev=.003);cyl(.044,.0015,K@MT((0,-.255,.0135)),CYA,48);cyl(.041,.003,K@MT((0,-.255,.0135)),BLK,48);ball(.036,K@MT((0,-.255,.018)),BLK)
for s in(-1,1):
    X=s*.135;box(.052,.085,.006,(X,-.255,.007),BLK,.002,par=K);Q=K@MT((X,-.215,.010))@RT(.62 if s>0 else 0,4,'X') # 红色护盖
    for q in(-1,1):box(.004,.070,.020,(q*.020,-.035,.010),RED,.0015,par=Q)
    box(.044,.070,.004,(0,-.035,.021),RED,.0015,par=Q)
    if s>0:cyl(.006,.022,K@MT((X,-.262,.010))@RT(-.3,4,'X'),STEEL,16,bev=.002)
    for i in range(4):
        X=s*(.195+i*.040);cyl(.0095,.003,K@MT((X,-.268,.005)),STEEL,6);cyl(.0042,.024,K@MT((X,-.268,.006))@RT(.35*(1 if (i+s)%3 else -1),4,'X'),STEEL,16,.0055,bev=.0015);box(.012,.004,.002,(X,-.228,.006),(CYA,CYA,AMB,CYA)[i],0,par=K)
for s in(-1,1): # 面板分缝与散热孔
    box(.0025,.70,.0008,(s*.392,-.02,.0),BLK,0,par=K);box(.66,.0025,.0008,(s*.725,-.128,.0),BLK,0,par=K)
    for i in range(12):box(.004,.022,.0010,(s*(.90+i*.012),-.150,.0),BLK,0,par=K)
box(2.16,.010,.012,(0,-.374,.792),WHI,0,par=M);box(2.2,.03,.030,(0,-.358,.792),STEEL,.003,par=M)
# 前脸九格设备舱
prism([(-.17,.03),(-.10,.03),(-.10,.76),(-.17,.76)],2.24,BLK,.0,M)
for q in range(-4,5):
    G=M@MT((q*.2435,-.205,0));alt=q%2==0
    box(.222,.06,.63,(0,0,.405),HERO if alt else SHELL,.010,par=G);box(.186,.012,.36,(0,-.031,.30),DARK,.006,par=G)
    for z in range(9):box(.140,.012,.014,(0,-.038,.165+z*.028),STEEL if alt else BLK,.002,par=G@MT((0,0,0)),rx=.0)
    box(.075,.010,.014,(-.035,-.034,.655),AMB if q in(-3,2) else CYA,.002,par=G);box(.095,.006,.030,(-.035,-.030,.655),BLK,.003,par=G)
    decal(num(q+4),.030,G@MT((.062,-.0306,.655))@RT(math.pi/2,4,'X'))
    box(.110,.008,.040,(0,-.031,.580),BLK,.004,par=G);tube([G@Vector((x,-.044,.580)) for x in(-.045,.045)],.006,STEEL);decal(lab((q+4)%8),.085,G@MT((0,-.0306,.527))@RT(math.pi/2,4,'X'))
    for sx in(-1,1):
        for z in(.12,.69):screw(G@MT((sx*.098,-.030,z))@RT(math.pi/2,4,'X'),.0065)
box(2.25,.10,.07,(0,-.20,.045),SHELL,.01,par=M);box(2.1,.010,.012,(0,-.252,.03),WARM,0,par=M)
# ---- 灯光 ----
def area(loc,to,sx,sy,p,co,spread=180):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=p;l.color=co;l.spread=rad(spread);o=bpy.data.objects.new('a',l);COL.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
area((0,-3.6,ZT-.6),(0,-3.6,0),3,2.6,120,(.85,.93,1),80)
for s in(-1,1):
    area((s*6.5,4.5,ZT-.9),(s*6.2,7,0),2.6,1.4,150,(1,.80,.60),65);area((s*13,2,9),(s*15,6,3),1,4,90,(1,.62,.30) if s<0 else (.4,.75,1),120)
    area((s*1.6,-5.3,CZ+2.9),(s*.6,-3.8,CZ+.9),.5,.3,9,(.55,.80,1) if s<0 else (1,.72,.48),80)
    area((s*5,6,6.5),(s*7,11,ZT),2.5,1.2,55,(.50,.74,1),140)['lg']='cool' # 反打顶棚，归灯带层，警报时一起变红
area((0,-7.4,CZ+3.6),(0,-4.1,CZ+.5),1.6,.5,26,(1,.82,.62),90)
for r,d in((9.7,-39),(9.7,-26),(9.7,-13),(9.7,13),(9.7,26),(9.7,39),(6.9,-46),(6.9,-28),(6.9,28),(6.9,46)): # 每个工位一盏窄光
    a=rad(d);area(A(r-1.6,a,5.2),A(r-.35,a,.8),.18,.18,20,(1,.84,.66) if d%2 else (.80,.90,1),48)
area((0,-6.5,8.6),(0,8.5,.6),5,1.2,130,(1,.90,.78),70).visible_glossy=False # 从舰长身后给工位与椅背一层柔光
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.004,.006,.010,1)
# ---- 相机：与样张 1 同机位，光圈收小，前景也清楚 ----
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);COL.objects.link(co);sc.camera=co
co.location=(0,-8.4,CZ+2.35);co.rotation_euler=(Vector((0,15,3.55))-co.location).to_track_quat('-Z','Y').to_euler();cam.lens=23.5
cam.dof.use_dof=True;cam.dof.focus_distance=11;cam.dof.aperture_fstop=5.6
# ---- 网页底图：看板光 / 小屏 / 灯带 / 顶灯分四层，网页按局势混合；mask 的 R 是主看板，G 是舰长台三块屏 ----
MODE=sys.argv[4] if len(sys.argv)>4 and sys.argv[4] in('layers','mask') else ''
if MODE:
    sc.render.resolution_y=round(W*10/16);LIVE=[o for o in COL.objects if o.type=='MESH' and o.name.startswith('screen')]+DESK
if MODE=='mask':
    blk=bpy.data.materials.new('blk0');blk.use_nodes=True;b=blk.node_tree.nodes['Principled BSDF'];val(b,'Base Color',(0,0,0,1));val(b,'Specular IOR Level',0)
    for o in list(COL.objects):
        if o.type=='LIGHT':bpy.data.objects.remove(o);continue
        if o in LIVE or o.type=='CAMERA':continue
        o.data.materials.clear();o.data.materials.append(blk)
    for o in LIVE:o.data.materials.clear();o.data.materials.append(emis('lv',(1,0,0) if o.name.startswith('screen') else (0,1,0),1))
    w.node_tree.nodes['Background'].inputs[1].default_value=0
    c.max_bounces=0;c.use_denoising=False;sc.view_settings.view_transform='Raw';sc.view_settings.look='None'
    sc.render.filepath=OUT+'/mask.png';bpy.ops.render.render(write_still=True);sys.exit()
if MODE=='layers':
    vl=sc.view_layers[0];G=('scr','mon','cool','warm')
    for g in G:vl.lightgroups.add(name=g)
    for o in COL.objects:
        if o.type=='LIGHT':o.lightgroup=o.get('lg','warm')
        elif o.data and getattr(o.data,'materials',None):
            n=o.data.materials[0].name;o.lightgroup='scr' if n=='scr' else 'mon' if n[0]=='c' and n[1:].isdigit() or n in('key','keya') else 'warm' if n in('wm','am','rl') else 'cool' if n in('cy','wh','dc','dece') else ''
    for o in LIVE:o.visible_camera=False
    w.lightgroup='cool';c.use_denoising=False;vl.cycles.denoising_store_passes=True;c.sample_clamp_indirect=3
    sc.use_nodes=True;t=sc.node_tree;t.nodes.clear();rl=t.nodes.new('CompositorNodeRLayers');fo=t.nodes.new('CompositorNodeOutputFile');fo.base_path=OUT;fo.format.file_format='OPEN_EXR';fo.format.color_depth='16';fo.file_slots.clear()
    for g in G:
        d=t.nodes.new('CompositorNodeDenoise');t.links.new(rl.outputs['Combined_'+g],d.inputs['Image']);t.links.new(rl.outputs['Denoising Normal'],d.inputs['Normal']);t.links.new(rl.outputs['Denoising Albedo'],d.inputs['Albedo'])
        fo.file_slots.new(g);t.links.new(d.outputs[0],fo.inputs[g])
    cp=t.nodes.new('CompositorNodeComposite');t.links.new(rl.outputs[0],cp.inputs[0]);bpy.ops.render.render();sys.exit()
# ---- 输出：线性 EXR，降噪；辉光、空气感和调色在 grade.py ----
if len(sys.argv)>4:
    q=[float(x) for x in sys.argv[4].split(',')];r=sc.render;r.use_border=True;r.use_crop_to_border=True;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=q
vl=sc.view_layers[0];vl.use_pass_mist=True;w.mist_settings.start=4;w.mist_settings.depth=26;w.mist_settings.falloff='LINEAR'
c.sample_clamp_indirect=3;c.denoising_prefilter='ACCURATE'
f=sc.render.image_settings;f.file_format='OPEN_EXR_MULTILAYER';f.color_depth='16';sc.render.use_persistent_data=False
sc.render.filepath=OUT;bpy.ops.render.render(write_still=True)
