# 工具与材质：取自控制室精细版 render/v2/room2.py，两间舱室用同一套漆面、金属和按键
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
def screenmat(nm,im,st,rough=.2):
    m=bpy.data.materials.new(nm);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];i=add(t,'TexImage',image=im,interpolation='Cubic',extension='EXTEND')
    val(b,'Base Color',(.004,.005,.006,1));val(b,'Roughness',rough);lk(t,i.outputs[0],b.inputs['Emission Color']);val(b,'Emission Strength',st);return m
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
