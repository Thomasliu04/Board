# 无人机机库：固定机位静帧。用法 hangar.py 宽 采样 输出.exr [区域 x0,x1,y0,y1]
# 三支编队各 40 个机位，一架代表十架：左墙苍鹭、中间甲板游隼、右墙夜鸦。前景是整备台。
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
exec(open(HERE+'kit.py').read())
import numpy as np
c.use_light_tree=True;random.seed(11)
A=None;PI=math.pi
IMG=lambda n:bpy.data.images.load(HERE+n)
# ---- 机库专用材质 ----
HULL=surf('hull',(.33,.35,.38),.36,.15,grain=(260,.04),wear=.55,coat=.25)
HULL2=surf('hull2',(.235,.25,.275),.38,.3,grain=(260,.04),wear=.6,coat=.15)
NIGHT=surf('night',(.085,.095,.115),.34,.3,grain=(260,.04),wear=.7,coat=.3)
NIGHT2=surf('night2',(.20,.215,.24),.36,.3,grain=(260,.04),wear=.5,coat=.2)
ICEP=surf('icep',(.10,.34,.55),.36,0,grain=(200,.03),coat=.3,wear=.5)
GOLDP=surf('goldp',(.62,.30,.05),.36,0,grain=(200,.03),coat=.3,wear=.5)
HAZ=surf('haz',(.55,.33,.04),.45,0,grain=(200,.05),wear=.9)
COPPER=surf('copper',(.62,.30,.16),.25,1,grain=(90,.02))
JETD=emis('jetd',(.35,.7,1),1.3);EYE=emis('eye',(.45,.8,1),6);SPK=emis('spk',(1,.72,.42),160);STRIP=emis('strip',(.70,.87,1),6);STRIPW=emis('stripw',(1,.80,.58),6)
DK=surf('dk',(.055,.060,.070),.30,.35,grain=(120,.03),coat=.25)
def panels(m,w=.21,h=.115,dk=.62): # 机身蒙皮：分块、铆缝、深浅不一
    t=m.node_tree;b=t.nodes['Principled BSDF'];tc=add(t,'TexCoord');sp_=add(t,'SeparateXYZ');lk(t,tc.outputs['Object'],sp_.inputs[0]);q=add(t,'Math',operation='MULTIPLY_ADD');val(q,1,.9);lk(t,sp_.outputs[2],q.inputs[0]);lk(t,sp_.outputs[0],q.inputs[2]);cb=add(t,'CombineXYZ');lk(t,sp_.outputs[1],cb.inputs[0]);lk(t,q.outputs[0],cb.inputs[1])
    br=add(t,'TexBrick',offset=.37,squash=.6,squash_frequency=3);val(br,'Color1',(1,1,1,1));val(br,'Color2',(dk,dk,dk*1.03,1));val(br,'Mortar',(.16,.16,.17,1));val(br,'Scale',1);val(br,'Brick Width',w);val(br,'Row Height',h);val(br,'Mortar Size',.0016);val(br,'Mortar Smooth',.1);lk(t,cb.outputs[0],br.inputs['Vector'])
    src=b.inputs['Base Color'].links[0].from_socket;mx=add(t,'MixRGB',blend_type='MULTIPLY');val(mx,0,1);lk(t,src,mx.inputs[1]);lk(t,br.outputs['Color'],mx.inputs[2]);lk(t,mx.outputs[0],b.inputs['Base Color'])
    n0=b.inputs['Normal'].links[0].from_socket;bp=add(t,'Bump',invert=True);val(bp,'Strength',.7);val(bp,'Distance',.003);lk(t,br.outputs['Fac'],bp.inputs['Height']);lk(t,n0,bp.inputs['Normal']);lk(t,bp.outputs[0],b.inputs['Normal'])
HBODY=surf('hbody',(.33,.35,.38),.36,.2,grain=(260,.04),wear=.6,coat=.2);panels(HBODY)
NBODY=surf('nbody',(.085,.095,.115),.34,.3,grain=(260,.04),wear=.7,coat=.3);panels(NBODY,dk=.7)
def deckfloor():
    m,t,b=nt('deckfloor');tc=add(t,'TexCoord');vec=tc.outputs['Object']
    br=add(t,'TexBrick',offset=.5);val(br,'Color1',(.2,.2,.2,1));val(br,'Color2',(.8,.8,.8,1));val(br,'Mortar',(.5,.5,.5,1));val(br,'Scale',1);val(br,'Brick Width',4.);val(br,'Row Height',2.);val(br,'Mortar Size',.018);lk(t,vec,br.inputs['Vector'])
    bw=add(t,'RGBToBW');lk(t,br.outputs['Color'],bw.inputs[0])
    n=add(t,'TexNoise');val(n,'Scale',.35);val(n,'Detail',11);val(n,'Roughness',.68);lk(t,vec,n.inputs['Vector'])
    mp=add(t,'Mapping');val(mp,'Scale',(9,.35,1));lk(t,vec,mp.inputs[0]);sk=add(t,'TexNoise');val(sk,'Scale',1.6);val(sk,'Detail',7);lk(t,mp.outputs[0],sk.inputs['Vector'])  # 沿跑道方向的胎痕与拖痕
    r=add(t,'MapRange');val(r,1,.32);val(r,2,.70);val(r,3,.07);val(r,4,.20);lk(t,n.outputs[0],r.inputs[0])
    s=add(t,'MapRange');val(s,1,.55);val(s,2,.78);val(s,3,0);val(s,4,.07);lk(t,sk.outputs[0],s.inputs[0]);a=add(t,'Math',operation='ADD');lk(t,r.outputs[0],a.inputs[0]);lk(t,s.outputs[0],a.inputs[1]);lk(t,a.outputs[0],b.inputs['Roughness'])
    cr=add(t,'MixRGB');val(cr,1,(.017,.020,.025,1));val(cr,2,(.034,.039,.047,1));lk(t,bw.outputs[0],cr.inputs[0]);mx=add(t,'MixRGB');val(mx,2,(.008,.009,.011,1));lk(t,br.outputs['Fac'],mx.inputs[0]);lk(t,cr.outputs[0],mx.inputs[1]);lk(t,mx.outputs[0],b.inputs['Base Color'])
    val(b,'Specular IOR Level',.6);bp=add(t,'Bump',invert=True);val(bp,'Strength',.6);val(bp,'Distance',.01);lk(t,br.outputs['Fac'],bp.inputs['Height']);lk(t,bp.outputs[0],b.inputs['Normal']);return m
DFL=deckfloor()
def texmat(nm,im,st,alpha=False,base=(0,0,0)):
    m,t,b=nt(nm);i=add(t,'TexImage',image=im,interpolation='Cubic',extension='EXTEND');val(b,'Base Color',(*base,1));val(b,'Roughness',.25)
    if alpha:lk(t,i.outputs[0],b.inputs['Alpha']);val(b,'Roughness',.5)
    if st:lk(t,i.outputs[0],b.inputs['Emission Color']);val(b,'Emission Strength',st)
    return m
def quad(w,h,M,m,uv=(0,0,1,1)):
    o=mesh('q',[(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,1,2,3)],m,mw=M);u=o.data.uv_layers.new(name='UV');a,b_,c_,d=uv
    for l,q in zip(u.data,((a,b_),(c_,b_),(c_,d),(a,d))):l.uv=q
    return o
DECK=texmat('deckt',IMG('deck.png'),0,True,(.50,.52,.54))
DECKG=texmat('deckg',IMG('deck.png'),0,True,(.62,.34,.06))
# ---- 无人机 ----
def lerp(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
def body(sec,m,M=I4,n=20,e=2.6): # sec:(y,半宽,zc,上高,下高)，超椭圆截面，腰线锐利
    v=[];f=[]
    for y,w,z,u,d in sec:
        for i in range(n):
            a=2*PI*i/n;ca,sa=math.cos(a),math.sin(a);x=w*math.copysign(abs(ca)**(2/e*1.25),ca);h=(u if sa>=0 else d)*math.copysign(abs(sa)**(2/e*1.5),sa);v.append((x,y,z+h))
    for j in range(len(sec)-1):
        for i in range(n):f.append((j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n))
    f+=[tuple(range(n)),tuple((len(sec)-1)*n+i for i in range(n))[::-1]]
    o=mesh('bd',v,f,m,mw=M)
    for p in o.data.polygons[:-2]:p.use_smooth=True
    o.data.set_sharp_from_angle(angle=rad(32));return o
def wing(q,t0,t1,m,m2,nx=5,ny=3,s=1,z=0,dz=0,skip=(),strip=None): # q:翼根前、翼尖前、翼尖后、翼根后；两面都贴蒙皮
    P=lambda u,v:lerp(lerp(q[0],q[1],u),lerp(q[3],q[2],u),v);TH=lambda u,v:(t0+(t1-t0)*u)*(math.sin(PI*min(1,.10+.86*v))**.6)
    U=14;V=8;vs=[];fs=[]
    for sd in(1,-1):
        for i in range(U+1):
            for j in range(V+1):x,y=P(i/U,j/V);k=0 if j in(0,V) else TH(i/U,j/V)*.5;vs.append((s*x,y,z+dz*i/U+sd*k))
    n=(U+1)*(V+1)
    for sd in(0,1):
        for i in range(U):
            for j in range(V):
                a=[sd*n+i*(V+1)+j,sd*n+(i+1)*(V+1)+j,sd*n+(i+1)*(V+1)+j+1,sd*n+i*(V+1)+j+1];fs.append(tuple(a if (sd==0)==(s<0) else a[::-1]))
    fs.append(tuple(sd*n+U*(V+1)+j for sd,r in((0,range(V+1)),(1,range(V-1,0,-1))) for j in r))
    o=mesh('wg',vs,fs,DARK,smooth=True);o.data.set_sharp_from_angle(angle=rad(30))
    g=.012;W={0:([],[]),1:([],[])}
    for sd in(1,-1):
        for i in range(nx):
            for j in range(ny):
                if (i,j) in skip and sd>0:continue
                Vx,Fx=W[1 if (i*7+j*3)%5==0 or i==nx-1 else 0];K=4;b0=len(Vx)
                for a in range(K+1):
                    for b in range(K+1):
                        u=(i+a/K)/nx;v=.07+.90*(j+b/K)/ny;L=math.dist(q[0],q[1]);H=math.dist(q[0],q[3])
                        u=min(max(u,i/nx+g/L),(i+1)/nx-g/L);v=min(max(v,.07+.90*j/ny+g/H),.07+.90*(j+1)/ny-g/H);x,y=P(u,v);e_=a in(0,K) or b in(0,K);Vx.append((s*x,y,z+dz*u+sd*(TH(u,v)*.5+(.0035 if e_ else .0075))))
                for a in range(K):
                    for b in range(K):r=[b0+a*(K+1)+b,b0+(a+1)*(K+1)+b,b0+(a+1)*(K+1)+b+1,b0+a*(K+1)+b+1];Fx.append(tuple(r if (sd>0)==(s<0) else r[::-1]))
    for k,mm in((0,m),(1,m2)):
        if W[k][0]:mesh('sk',W[k][0],W[k][1],mm)
    if strip: # 前缘一段灯条
        a,b=P(.42,-.004),P(.97,-.004);tube([(s*a[0],a[1],z+dz*.42),(s*b[0],b[1],z+dz*.97)],.0048,strip)
def nozzle(x,y,z,r,L=.22):
    M=MT((x,y,z))@RT(PI/2,4,'X');cyl(r*1.06,L,M@MT((0,0,-L*.4)),HULL2,28,bev=.012);cyl(r*.98,.05,M@MT((0,0,L*.6)),COPPER,28,r*.86);cyl(r*.80,.004,M@MT((0,0,L*.6+.0505)),BLK,28);cyl(r*.52,.004,M@MT((0,0,L*.6+.0515)),JETD,24)
    for i in range(10):box(r*.10,.05,.012,(0,r*1.05,L*.30),STEEL,.002,par=M@RT(i*PI/5,4,'Z')@RT(PI/2,4,'X')@MT((0,0,0)))
def eye(y,z,r=.055):
    M=MT((0,y,z));ball(r*1.25,M,HULL2);N_=MT((0,y+r*.75,z-r*.1))@RT(-PI/2-.15,4,'X');cyl(r*.86,.03,N_,BLK,24,bev=.004);cyl(r*.62,.004,N_@MT((0,0,.029)),EYE,24);cyl(r*.36,.005,N_@MT((0,0,.030)),BLK,20)
def craft(kind,open_=False):
    p=proto()
    with p:
        if kind==0: # 苍鹭：长直翼，双尾梁
            a,b_,st=HULL,HULL2,ICEP
            body([(.98,.03,0,.02,.02),(.80,.10,.0,.06,.06),(.45,.16,.01,.12,.10),(.05,.19,.02,.17,.11),(-.30,.18,.02,.16,.10),(-.60,.12,.02,.11,.08)],HBODY);body([(.35,.04,.12,.02,.02),(.10,.10,.13,.10,.02),(-.35,.09,.13,.09,.02),(-.55,.05,.10,.05,.02)],b_)
            for s in(-1,1):
                wing([(.13,.32),(1.25,-.14),(1.22,-.40),(.15,-.34)],.085,.022,a,b_,7,3,s,dz=.10,strip=STRIP);wing([(.12,-.38),(.40,-.60),(.40,-.78),(.12,-.66)],.04,.018,b_,a,2,1,s,dz=.05)
                prism([(-.52,.03),(-.60,.22),(-.74,.22),(-.76,.03)],.016,st,.004,MT((s*.40,0,.02)));cyl(.030,.42,MT((s*1.235,-.06,.10))@RT(PI/2,4,'X'),b_,16,bev=.01);box(.05,.16,.012,(s*.80,-.20,.094),st,.003)
            nozzle(0,-.60,.02,.095);eye(.90,-.05,.06);box(.30,.012,.010,(0,.30,.135),EYE,.002,rx=.1)
        if kind==1: # 游隼：针形机身，后掠三角翼，双发
            a,b_,st=HULL,HULL2,GOLDP
            body([(1.24,.018,0,.015,.015),(1.02,.055,.0,.045,.035),(.70,.10,.01,.085,.06),(.35,.15,.02,.13,.08),(.0,.20,.02,.15,.09),(-.30,.22,.02,.13,.09),(-.48,.19,.02,.10,.08)],HBODY);body([(.62,.03,.07,.02,.02),(.42,.075,.10,.075,.02),(.10,.085,.13,.085,.02),(-.30,.05,.12,.06,.02)],b_);box(.012,.26,.006,(0,.20,.212),EYE,0,rx=-.12)
            for s in(-1,1):
                wing([(.14,.42),(.86,-.58),(.80,-.76),(.17,-.40)],.085,.020,a,b_,6,3,s,dz=-.03,strip=STRIP,skip=((2,1),(1,1),(2,2)) if open_ and s<0 else ())
                prism([(-.18,.04),(-.40,.30),(-.55,.31),(-.52,.04)],.016,b_,.004,MT((s*.235,0,.02))@RT(-s*.25,4,'Y'));box(.012,.30,.012,(s*.10,.42,.098),st,.003,rx=-.10)
                body([(.34,.045,.0,.035,.04),(.10,.075,.0,.055,.055),(-.40,.085,.0,.06,.06)],b_,MT((s*.20,0,-.02)));cyl(.05,.012,MT((s*.20,.345,-.02))@RT(-PI/2,4,'X'),BLK,20);nozzle(s*.18,-.46,.0,.082);box(.10,.18,.008,(s*.50,-.33,.034),st,.003,rz=s*.6)
            eye(1.02,-.045,.04)
            F_=[(1.24,.018,0,.015,.015),(1.02,.055,.0,.045,.035),(.70,.10,.01,.085,.06),(.35,.15,.02,.13,.08),(.0,.20,.02,.15,.09),(-.30,.22,.02,.13,.09),(-.48,.19,.02,.10,.08)]
            def at_(y,k): # 机身在 y 处的截面，略微放大，用来贴色带和分缝
                for p_,q_ in zip(F_,F_[1:]):
                    if q_[0]<=y<=p_[0]:t_=(p_[0]-y)/(p_[0]-q_[0]);z=lerp(p_,q_,t_);return (y,z[1]+k,z[2],z[3]+k,z[4]+k)
            body([at_(.86,.0025),at_(.80,.0025)],st);body([at_(.775,.0025),at_(.765,.0025)],st)
            for y_ in(.62,.50,.18,-.12,-.36):body([at_(y_+.003,.0012),at_(y_-.003,.0012)],BLK)
        if kind==2: # 夜鸦：宽三角飞翼，深色
            a,b_,st=NIGHT,NIGHT2,STEEL
            body([(.82,.03,0,.02,.02),(.62,.12,.0,.07,.05),(.25,.22,.01,.15,.08),(-.10,.26,.02,.17,.09),(-.42,.22,.02,.12,.08),(-.60,.16,.02,.07,.05)],NBODY);body([(.42,.05,.08,.02,.02),(.22,.10,.11,.075,.02),(-.10,.10,.13,.07,.02),(-.35,.06,.12,.04,.02)],BLK)
            for s in(-1,1):
                wing([(.12,.62),(1.05,-.42),(.76,-.61),(.14,-.36)],.11,.022,a,b_,6,4,s,dz=.03,strip=STRIP);nozzle(s*.30,-.38,.01,.075)
                body([(.12,.04,.04,.02,.02),(-.06,.10,.04,.055,.03),(-.40,.10,.03,.05,.03)],b_,MT((s*.30,0,0)));box(.05,.20,.010,(s*.66,-.22,.045),st,.003,rz=s*.8)
            eye(.70,-.05,.05)
        # 起落架
        for x,y in((0,.45),(-.24,-.22),(.24,-.22)):
            z0=-.07;tube([(x,y,z0),(x*1.15,y,-.27)],.014,STEEL);cyl(.045,.018,MT((x*1.15,y,-.295)),RUB,20,bev=.005);tube([(x,y-.09,z0),(x*1.15,y,-.24)],.008,STEEL)
        if open_: # 近看的一架：检修盖、散热格栅、天线、铆钉、警示条
            for y,z,w_,l_ in((.52,.112,.07,.09),(-.02,.172,.05,.10)):
                for s in(-1,1):X=MT((s*.085,y,z-.022))@RT(s*.62,4,'Y')@RT(-.16,4,'X');box(w_,l_,.006,(0,0,0),HULL2,.002,par=X);[screw(X@MT((a*w_*.4,b*l_*.4,.002)),.0045) for a in(-1,1) for b in(-1,1)]
            for s in(-1,1):
                X=MT((s*.165,-.20,.085))@RT(s*.75,4,'Y');box(.075,.16,.005,(0,0,0),BLK,.001,par=X)
                for q in range(8):box(.066,.009,.007,(0,-.066+q*.019,.003),STEEL,.001,par=X)
                box(.20,.010,.004,(s*.34,.02,.040),GOLDP,.0,rz=-s*.87)
                for q in range(9):u=.10+q*.095;screw(MT((s*(.14+.72*u),.42-1.0*u-.045,.047-.052*u)),.0045)
            tube([(.04,-.12,.20),(.055,-.17,.30)],.0035,STEEL);tube([(-.05,-.22,.19),(-.05,-.25,.25)],.003,STEEL);cyl(.022,.012,MT((0,.30,.148))@RT(-.2,4,'X'),BLK,24);cyl(.014,.0135,MT((0,.30,.148))@RT(-.2,4,'X'),EYE,20)
            box(.13,.16,.05,(0,.60,-.075),HULL2,.012);cyl(.030,.05,MT((0,.655,-.085))@RT(-PI/2,4,'X'),BLK,24,bev=.004);cyl(.018,.052,MT((0,.655,-.085))@RT(-PI/2,4,'X'),EYE,20)
        if open_: # 左翼蒙皮打开，露出骨架、线束和一块故障板
            Fm=Matrix.Scale(-1,4,(1,0,0))
            for i in range(6):u=.18+i*.065;box(.010,.30,.046,(-(.14+.71*u),.42-1.0*u-.36,.020-.03*u),COPPER if i%2 else STEEL,.002)
            for v in(.40,.62):
                a=(.155,.42-.82*v);b=(.50,-.08-.60*v+.02);tube([(-a[0],a[1],.030),(-b[0],b[1],.018)],.010,STEEL)
            for i in range(4):tube([(-.20,.06-i*.05,.040),(-.30,-.04-i*.05,.052),(-.40,-.12-i*.045,.040),(-.50,-.22-i*.04,.030)],.0065,(COPPER,RED,ICEP,GOLDP)[i])
            box(.10,.07,.030,(-.31,-.17,.044),HULL2,.006,rz=-.6);box(.05,.014,.006,(-.31,-.17,.061),AMB,0,rz=-.6);box(.07,.05,.026,(-.43,-.32,.036),STEEL,.005,rz=-.6)
    return p
DR=[craft(k) for k in range(3)];HEROD=craft(1,True);S_=2.0
# ---- 机库壳体：y 0-78，宽 44，高 21 ----
YD=78.;HW=22.;ZT=20.
box(60,130,.4,(0,20,-.2),DFL,0)
for s in(-1,1):box(1,112,24,(s*(HW+.5),28,11),WALL,0)
box(60,112,.5,(0,28,ZT+1.4),DARK,0);box(60,.6,30,(0,-27,10),DARK,0)
with proto() as FR: # 门式肋架
    for s in(-1,1):
        prism([(0,0),(0,15.5),(-4.8,ZT+.6),(-4.8,ZT-.7),(-1.3,14.9),(-1.3,0)],.9,SHELL,.05,MT((s*HW,0,0))@RT(PI/2 if s>0 else -PI/2,4,'Z')@RT(PI,4,'Z') if False else MT((s*HW,0,0))@RT(-s*PI/2,4,'Z')@Matrix.Scale(-1,4,(0,1,0)))
    box(35,.9,1.1,(0,0,ZT+.1),SHELL,.05);box(34,1.3,.12,(0,0,ZT-.48),DARK,.02);box(33,.12,.05,(0,-.0,ZT-.56),STRIP,0)
    for i in range(-11,12):
        box(.12,1.0,.9,(i*1.5,0,ZT+.1),STEEL,.02,rz=0)
        for q in(-1,1):screw(MT((i*1.5+.4,q*.52,ZT-.55))@RT(PI,4,'X'),.05)
for i in range(11):FR.at(MT((0,3+i*7.4,0)))
FR.at(MT((0,-5,0)));FR.at(MT((0,-13,0)))
with proto() as CB: # 肋间顶板：管线、格栅
    for i in range(-5,6):box(3.0,6.0,.10,(i*3.2,0,ZT+1.05),SHELL if i%2 else WALL,.03);[box(2.5,.10,.05,(i*3.2,-2.5+j*.62,ZT+.98),BLK,0) for j in range(9)]
    for x,r,m in((-14.5,.32,WALL),(-13.6,.18,RUB),(-13.1,.18,STEEL),(13.9,.38,WALL),(12.9,.16,HAZ),(8.2,.12,RUB),(-8.6,.14,STEEL)):cyl(r,7.4,MT((x,3.7,ZT-.2))@RT(PI/2,4,'X'),m,24)
for i in range(10):CB.at(MT((0,6.7+i*7.4,0)))
# 舱门：切角大开口，厚门框，门外是行星
DW_,DH=15.,13.6;K_=3.4;hole=[(-DW_,.0),(DW_,0),(DW_,DH-K_),(DW_-K_,DH),(-DW_+K_,DH),(-DW_,DH-K_)];Y=YD
def ring_(o,i,y0,y1,m,bev=.05):
    n=len(o);v=[(x,y,z) for y in(y0,y1) for P in(o,i) for x,z in P];f=[]
    for k in range(n):
        j=(k+1)%n;f+=[(k,j,n+j,n+k),(2*n+k,3*n+k,3*n+j,2*n+j),(n+k,n+j,3*n+j,3*n+k),(k,2*n+k,2*n+j,j)]
    return mesh('rg',v,f,m,bev)
gro=lambda d:[(-DW_-d,-.3),(DW_+d,-.3),(DW_+d,DH-K_+d*.4),(DW_-K_+d*.4,DH+d),(-DW_+K_-d*.4,DH+d),(-DW_-d,DH-K_+d*.4)]
ring_([(-30,-.3),(30,-.3),(30,18),(30,24),(-30,24),(-30,18)],gro(.0),Y,Y+3,DARK);ring_(gro(1.5),gro(.35),Y-.9,Y+.2,SHELL);ring_(gro(.36),gro(.22),Y-.75,Y-.55,STRIP,0);ring_(gro(2.6),gro(1.9),Y-.35,Y+.1,PAINT)
for i in range(-9,10):box(.5,.3,.7,(i*1.6,Y-1.0,DH+.95),HAZ if i%2 else BLK,.03)
for s in(-1,1):
    for i in range(6):box(.3,.3,1.0,(s*(DW_+.95),Y-1.0,1+i*1.6),HAZ if i%2 else BLK,.03)
box(32,1.2,.05,(0,Y-1.4,.02),HAZ,.01)
for i in range(-14,15):box(.55,1.3,.06,(i*1.1,Y-1.4,.02),BLK,0,rz=.6)
sp=IMG('../r/space2.png');sm=texmat('space',sp,1.35);sw=165;quad(sw,sw*1670/5760,MT((1.0,YD+90,4.2))@RT(PI/2,4,'X'),sm)
# ---- 机位架：左苍鹭，右夜鸦，四层十列 ----
PY,PZ,Y0,NZ,NC=5.3,3.75,8.,4,10
with proto() as CELL: # 单个机位，原点在地板前沿中心，-X 朝墙，+X 朝大厅
    box(4.4,PY-.36,.16,(-2.2,0,-.12),SHELL,.02);box(4.2,.10,.03,(-2.1,-1.0,-.02),STEEL,.005);box(4.2,.10,.03,(-2.1,1.0,-.02),STEEL,.005)
    for j in range(9):box(.05,PY-1.0,.02,(-.5-j*.45,0,-.03),BLK,0)
    box(.10,PY-.30,.22,(.03,0,-.13),DARK,.02);box(.03,PY-.55,.035,(.09,0,-.08),STRIP,0)
    box(.12,PY-.3,PZ-.3,(-4.4,0,PZ/2-.1),WALL,.02);box(.05,PY-1.3,.07,(-4.30,0,PZ-.75),STRIP,0)
    for j in(-1,0,1):box(.10,1.35,1.7,(-4.32,j*1.55,1.2),DARK if j else SHELL,.04);box(.04,.5,.04,(-4.25,j*1.55,1.8),AMB if j else CYA,0)
    for j in range(6):tube([(-4.2,-2.2+j*.12,PZ-.35),(-4.2,-2.2+j*.12,.1)],.03,(RUB,COPPER,RUB,STEEL,RUB,HAZ)[j])
    box(4.2,.12,.12,(-2.1,0,PZ-.42),STEEL,.02);box(.5,.5,.24,(-1.9,0,PZ-.56),HAZ,.03) # 顶部滑轨与吊臂
    cyl(.09,.7,MT((-1.9,0,PZ-1.3)),STEEL,20)
    for q in(-1,1):box(.10,.05,.5,(-1.9,q*.28,PZ-1.42),SHELL,.012,rx=q*.35)
with proto() as POST:
    H=NZ*PZ+.5;box(.46,.30,H,(-.10,0,H/2),SHELL,.04);box(.10,.12,H-.6,(.17,0,H/2),DARK,.02);[box(.16,.16,H,(-q,0,H/2),SHELL,.02) for q in(2.2,4.2)]
    for z in range(int(H/.9)):
        screw(MT((.232,0,.5+z*.9))@RT(PI/2,4,'Y'),.03)
    for z in range(NZ):
        for q in range(3):prism([(0,.0),(.9,.9),(1.05,.9),(.15,.0)],.05,STEEL,.01,MT((-.5-q*1.2,0,z*PZ+1.2))@RT(PI/2,4,'Z'))
with proto() as CRD: # 前倾托架
    cyl(.16,.75,MT((-1.6,0,-.04)),SHELL,24,bev=.02);box(1.3,.9,.10,(-1.6,0,.72),HAZ,.02)
    for q in(-1,1):tube([(-3.4,q*.8,0),(-1.9,q*.4,.68)],.05,STEEL)
OKL=box(.02,.26,.10,(0,0,0),CYA,0);WNL=box(.02,.26,.10,(0,0,0),AMB,0);COL.objects.unlink(OKL);COL.objects.unlink(WNL)
SX=14.6
MISS={(2,1,0),(2,2,3),(2,4,1)} # 夜鸦缺三个机位（编号从近到远、从下到上）
FLIP={-1:I4,1:RT(PI,4,'Z')}
for s,k in((-1,0),(1,2)):
    for i in range(NC+1):POST.at(MT((s*SX,Y0-PY/2+i*PY,0))@FLIP[s])
    for i in range(NC):
        for j in range(NZ):
            B=MT((s*SX,Y0+i*PY,.35+j*PZ))@FLIP[s];CELL.at(B);miss=(k,i,j) in MISS
            if (k,i,j)==(0,2,2):continue # 这一架正吊在行车上
            o=bpy.data.objects.new('l',(WNL if miss else OKL).data);COL.objects.link(o);o.matrix_world=B@MT((.11,PY/2-.75,-.13))
            quad(.42,.42*88/100,B@MT((.092,-PY/2+.70,-.13))@RT(PI/2,4,'Z')@RT(PI/2,4,'X'),DECW,(((i%10)*200+50)/2048,1-366/512,((i%10)*200+150)/2048,1-266/512))
            if not miss:
                M=B@MT((-1.55,0,1.22))@RT(-PI/2+rad(24)*s,4,'Z')@RT(rad(-19),4,'X')@Matrix.Scale(S_*(.97 if k==0 else 1.02),4);DR[k].at(M)
                CRD.at(B)
            else: # 空机位：地上留着固定夹和一盏琥珀色灯
                box(.5,PY-1.6,.04,(-3.6,0,.0),AMB,0,par=B)
    # 层间检修走道与护栏
    for j in range(1,NZ):
        for q in(0,1):tube([(s*(SX-.22),Y0-PY/2,.35+j*PZ+.45+q*.4),(s*(SX-.22),Y0+(NC-.5)*PY,.35+j*PZ+.45+q*.4)],.022,STEEL)
    # 端头灯牌
    sg=texmat('sg%d'%k,IMG('sign%d.png'%k),3.2);yy=Y0-PY/2-.35
    box(.3,.25,NZ*PZ+.8,(s*(SX+4.2),yy,NZ*PZ/2),SHELL,.04)
    a=s*rad(-24);G=MT((s*10.9,Y0+.6,NZ*PZ+.62))@RT(-s*rad(30),4,'Z')@RT(rad(-6),4,'X')@Matrix.Scale(.76,4);[tube([G@Vector((q,.18,1.3)),G@Vector((q,.18,7))],.03,STEEL) for q in(-4.5,4.5)] # 架顶灯牌，面向大厅
    box(11.6,.30,2.75,(0,.18,0),DARK,.06,par=G);quad(11.1,11.1*360/1600,G@MT((0,.02,0))@RT(PI/2,4,'X'),sg);box(11.5,.05,.05,(0,-.0,-1.34),CYA,0,par=G)
G=MT((0,YD-1.6,16.55));box(17.6,.3,3.5,(0,.18,0),DARK,.06,par=G);quad(16.4,16.4*360/1600*.86,G@MT((0,.02,0))@RT(PI/2,4,'X'),texmat('sg1',IMG('sign1.png'),3.2))
# ---- 甲板：四条弹射道，游隼四列十排 ----
LX=[-7.2,-2.4,2.4,7.2]
for i,x in enumerate(LX):
    box(.66,66,.03,(x,42,.012),BLK,.004)
    for q in(-1,1):box(.09,66,.05,(x+q*.33,42,.02),STEEL,.008);box(.05,66,.035,(x+q*.62,42,.012),DIMC,0)
    quad(2.6,2.6*280/512,MT((x,12.3,.012)),DECK,(i*.25,.38,i*.25+.25,.93))
    for y in range(0,60,6):
        for q in(-1,1):o=mesh('chv',[(0,.55,0),(q*.9,-.2,0),(q*.9,-.65,0),(0,.1,0)],[(0,1,2,3) if q<0 else (3,2,1,0)],HAZ,mw=MT((x,17.6+y,.036)))
for x in(-4.8,0,4.8):
    for y in range(26):box(.12,1.3,.012,(x,13+y*2.4,.008),PAINT,0)
for s in(-1,1):
    box(.20,68,.02,(s*10.6,42,.01),HAZ,.0);box(.09,68,.05,(s*11.0,42,.02),STRIP,0)
    for y in range(34):box(1.0,.16,.012,(s*11.9,9+y*2,.008),HAZ,0,rz=s*.7)
n=0
for r in range(10):
    for i,x in enumerate(LX):
        if r==9 and i==3:continue # 这一架在整备台上
        y=19.5+r*4.75+(1.6 if i in(1,2) else 0);DR[1].at(MT((x,y,.68))@RT(random.uniform(-.008,.008),4,'Z')@Matrix.Scale(S_*1.08,4))
        box(.5,.5,.20,(x,y-1.6,.12),SHELL,.03);box(.3,.03,.05,(x,y-1.86,.14),CYA,0)
# 推车、油管、备件箱
with proto() as CART:
    box(1.3,2.2,.35,(0,0,.45),HAZ,.05);box(1.1,.7,.5,(0,-.6,.85),SHELL,.05);box(1.0,1.1,.08,(0,.45,.66),DARK,.02)
    for x in(-.55,.55):
        for y in(-.75,.75):cyl(.24,.16,MT((x-.08,y,.26))@RT(PI/2,4,'Y'),RUB,24,bev=.03)
    cyl(.18,1.0,MT((0,1.0,.88))@RT(PI/2,4,'X'),PAINT,24,bev=.05);box(.6,.03,.06,(0,-.96,.95),AMB,0)
with proto() as CRATE:
    for x,y,z,m in((0,0,.5,PAINT),(1.25,.1,.5,SHELL),(.4,.05,1.52,HULL2)):
        box(1.15,1.5,.95,(x,y,z),m,.05);box(1.0,.04,.10,(x,y-.76,z+.25),STEEL,.01);box(.24,.03,.05,(x-.3,y-.77,z-.2),CYA,0)
        for q in(-.4,.4):box(.07,1.54,.98,(x+q,y,z),DARK,.01)
for x,y,a in((-12.4,17,.3),(12.6,24,-.2),(-12.5,38,.1),(12.3,47,.4)):CART.at(MT((x,y,0))@RT(a,4,'Z'))
for x,y,a in((12.0,14.5,-.25),(-12.9,27,.1),(12.7,35,.05),(-12.7,52,.2)):CRATE.at(MT((x,y,0))@RT(a,4,'Z'))
# ---- 桥式吊车：吊着一架苍鹭 ----
for s in(-1,1):box(.5,76,.7,(s*12.6,40,ZT-1.4),SHELL,.05);box(.2,76,.12,(s*12.6,40,ZT-.98),STEEL,.02)
def crane(y,x,drop,k,yaw):
    for q in(-1,1):
        box(26,.35,.9,(0,y+q*1.1,ZT-2.2),HAZ,.04);box(26,.55,.10,(0,y+q*1.1,ZT-2.68),DARK,.02)
        for i in range(17):box(.7,.37,.10,(-12.+i*1.5,y+q*1.1,ZT-2.2),BLK,.01,rx=0)
    box(2.4,3.0,.8,(x,y,ZT-2.0),SHELL,.06);box(1.4,.06,.10,(x,y-1.53,ZT-2.0),AMB,0);z=ZT-2.4-drop
    if k is None:return
    for a in(-.7,.7):
        for b in(-.8,.8):tube([(x+a,y+b,ZT-2.4),(x+a*.8,y+b*.8,z)],.025,STEEL)
    box(1.7,2.0,.22,(x,y,z),HAZ,.04);R_=MT((x,y,z-.75))@RT(yaw,4,'Z');DR[k].at(R_@Matrix.Scale(S_,4))
    for a in(-.5,.5):tube([(x+a,y,z),(x+a*.6,y,z-.55)],.05,SHELL)
crane(27,-7.9,3.7,0,2.5);crane(60,5.5,0,None,0)
# ---- 前景：整备廊桥 ----
CX,CY,CZ=0,-16.,10.6;GZ=7.0
box(44,14,.30,(0,-13.6,GZ-.15),SHELL,.03)
for i in range(-8,9):
    for j in range(4):box(1.55,1.55,.012,(i*1.66,-7.9-j*1.66,GZ+.003),DK,.01);[box(1.3,.05,.006,(i*1.66,-7.9-j*1.66-.6+q*.12,GZ+.012),BLK,0) for q in range(11)]
box(44,.30,.55,(0,-6.55,GZ-.2),DARK,.04);box(43,.03,.05,(0,-6.38,GZ-.1),STRIP,0);box(43,.05,.03,(0,-6.78,GZ+.03),STRIPW,0)
for x in range(-13,14):
    if x%2:tube([(x*1.45,-6.6,GZ),(x*1.45,-6.6,GZ+.95)],.028,STEEL);cyl(.07,.02,MT((x*1.45,-6.6,GZ)),STEEL,20,bev=.004)
for z,r in((.98,.038),(.62,.018),(.34,.018)):tube([(-20,-6.6,GZ+z),(20,-6.6,GZ+z)],r,STEEL)
# 整备转台
TX,TY=0,-9.35;T0=MT((TX,TY,GZ))
cyl(1.75,.12,T0,SHELL,96,bev=.02);cyl(1.55,.30,T0,DARK,96,bev=.03);cyl(1.42,.42,T0,HULL2,96,bev=.02);cyl(1.30,.425,T0,DK,96)
tube([(TX+1.60*math.cos(a*PI/48),TY+1.60*math.sin(a*PI/48),GZ+.135) for a in range(96)],.018,STRIP,True)
for i in range(48):box(.02,.12,.004,(0,1.36,.421),STEEL if i%6 else HAZ,0,par=T0@RT(i*PI/24,4,'Z'))
HY=rad(146);HM=T0@RT(HY,4,'Z')
for x,y in((0,.45),(-.27,-.22),(.27,-.22)):cyl(.10,.20,HM@MT((x*1.35,y*1.35,.42)),STEEL,32,bev=.01)
HEROD.at(HM@MT((0,0,1.03))@Matrix.Scale(1.42,4))
# 机械臂
def arm(base,pts,tool):
    cyl(.30,.10,MT(base),SHELL,40,bev=.02);cyl(.22,.30,MT(base),HAZ,40,bev=.02);P=[Vector(base)+Vector((0,0,.3))]+[Vector(q) for q in pts]
    for a,b,r in zip(P,P[1:],(.12,.095,.07)):
        d=b-a;M=MT(a)@d.to_track_quat('Z','Y').to_matrix().to_4x4();box(r*1.7,r*1.5,d.length*.86,(0,0,d.length/2),PAINT,.03,par=M);box(r*1.74,r*.5,d.length*.55,(0,0,d.length/2),DARK,.01,par=M);tube([M@Vector((r*1.0,0,.05)),M@Vector((r*1.5,0,d.length*.5)),M@Vector((r*1.0,0,d.length*.95))],.014,RUB)
    for q,r in zip(P,(.17,.145,.11,.075)):cyl(r,r*2.0,MT(q)@RT(PI/2,4,'Y')@MT((0,0,-r)),HULL2,36,bev=.015);cyl(r*.6,r*2.06,MT(q)@RT(PI/2,4,'Y')@MT((0,0,-r*1.03)),STEEL,32,bev=.006)
    tip=Vector(tool);d=tip-P[-1];M=MT(P[-1])@d.to_track_quat('Z','Y').to_matrix().to_4x4();cyl(.05,d.length*.6,M,STEEL,24,bev=.008);cyl(.028,d.length*.95,M,COPPER,20,.012)
SPW=HM@MT((0,0,1.03))@Matrix.Scale(1.42,4)@Vector((-.40,-.24,.06))
arm((2.30,-8.35,GZ),[(2.35,-8.55,GZ+1.55),(1.75,-9.05,GZ+2.25),(SPW.x+.22,SPW.y+.10,SPW.z+.42)],SPW+Vector((0,0,.03)))
arm((-2.30,-8.3,GZ),[(-2.45,-8.45,GZ+1.35),(-2.05,-8.75,GZ+2.05),(-1.55,-9.05,GZ+1.75)],(-1.40,-9.2,GZ+1.42))
ball(.016,MT(SPW),SPK)
for i in range(46): # 焊花
    a=random.uniform(0,2*PI);v=random.uniform(.2,1.5);t=random.uniform(.02,.26);vz=random.uniform(.2,1.7);f=lambda t:SPW+Vector((math.cos(a)*v*t,math.sin(a)*v*t,vz*t-4.9*t*t));tube([f(t),f(t+.012)],.0022,SPK)
# 三种改装件：左侧托架
def stand(x,y,a,k):
    M=MT((x,y,GZ))@RT(a,4,'Z');box(.95,.75,.50,(0,0,.25),HULL2,.03,par=M);box(.99,.79,.05,(0,0,.52),STEEL,.01,par=M);box(.7,.02,.03,(0,-.385,.40),AMB if k==2 else CYA,0,par=M)
    for q in(-.2,.2):box(.36,.02,.22,(q,-.38,.2),DARK,.01,par=M)
    if k==0: # 侦察吊舱
        body([(.48,.05,0,.05,.05),(.36,.13,0,.13,.13),(.0,.16,0,.16,.16),(-.36,.12,0,.12,.12),(-.48,.05,0,.05,.05)],HULL2,M@MT((0,0,.76))@RT(rad(-128),4,'Z'),28,2);[cyl(.162-abs(y)*.09,.03,M@MT((0,0,.76))@RT(rad(-128),4,'Z')@MT((0,y,0))@RT(-PI/2,4,'X'),mm,40,bev=.004) for y,mm in((.22,ICEP),(.02,STEEL),(-.22,DARK))];cyl(.10,.04,M@MT((0,0,.76))@RT(rad(-128),4,'Z')@MT((0,.45,0))@RT(-PI/2,4,'X'),BLK,32);cyl(.06,.045,M@MT((0,0,.76))@RT(rad(-128),4,'Z')@MT((0,.45,0))@RT(-PI/2,4,'X'),EYE,32)
        for q in(-.2,.2):box(.06,.3,.12,(q,0,.60),STEEL,.01,par=M)
    if k==1: # 重甲：立放的翼面甲板
        for j in range(4):
            X=M@MT((.05-j*.05,.26-j*.17,.58))@RT(-.16,4,'X')@RT(PI/2,4,'Z');P_=[(-.44,0),(.34,0),(.44,.10),(.16,.60),(.02,.66),(-.20,.66),(-.44,.16)]
            prism(P_,.034,(DARK,HULL2,DARK,HULL2)[j],.010,X);prism([(a*.74,.06+b*.80) for a,b in P_],.050,(HULL2,DARK,SHELL,SHELL)[j],.008,X);prism([(-.30,.10),(.28,.10),(.31,.13),(-.30,.13)],.056,GOLDP,.002,X)
            for a,b in((-.38,.05),(.34,.05),(.12,.58),(-.18,.60),(-.38,.17),(.36,.14),(-.02,.05)):cyl(.018,.050,X@MT((-.025,a,b))@RT(PI/2,4,'Y'),STEEL,6)
        for q in(-.42,.42):box(.04,.7,.16,(q,0,.62),STEEL,.008,par=M)
    if k==2: # 攻坚弹舱
        for j in range(3):
            for i in range(2):X=M@MT((-.22+j*.22,.30,.64+i*.19))@RT(PI/2,4,'X');cyl(.075,.5,X,PAINT,24);cyl(.075,.16,X@MT((0,0,.5)),GOLDP,24,.02);cyl(.05,.03,X@MT((0,0,-.03)),COPPER,20)
        for q in(-.36,.36):box(.04,.5,.46,(q,0,.76),SHELL,.01,par=M)
stand(-3.15,-10.0,.50,0);stand(-4.0,-8.75,.42,1);stand(-4.95,-7.5,.36,2)
# 右侧操作台：三块屏
SC=[screenmat('hs%d'%i,IMG('s%d.png'%i),1.75,.14) for i in range(3)]
def scrn(w,M,m):
    h=w*750/1200;quad(w,h,M@MT((0,0,h/2))@RT(PI/2,4,'X'),m);box(w+.05,.035,h+.05,(0,.022,h/2),SHELL,.012,par=M);box(w*.5,.05,h*.5,(0,.05,h/2),DARK,.02,par=M);box(.05,.003,.006,(w/2-.05,-.0,-.012),CYA,0,par=M)
CN=MT((3.75,-9.25,GZ))@RT(rad(-32),4,'Z')
prism([(-.55,.95),(.40,1.12),(.40,.0),(.05,.0),(-.10,.70),(-.55,.86)],3.1,DARK,.015,CN);prism([(-.50,.957),(.34,1.108),(.34,1.112),(-.50,.961)],3.0,HERO,.0,CN)
KP=CN@MT((0,-.22,1.018))@RT(math.atan2(.17,.95),4,'X')
for x in(-.95,.0,.95):keys(KP@MT((x,-.05,0)),.72,.26,16,5,.16);[knob(KP@MT((x-.27+i*.18,.20,0)),.022,.026) for i in range(4)]
box(3.0,.012,.014,(0,-.556,.90),WHI,0,par=CN)
for j,(x,y,a) in enumerate(((-1.04,.17,.26),(0,.26,0),(1.04,.17,-.26))):Q=CN@MT((x,y,1.20))@RT(a,4,'Z')@RT(-.20,4,'X');scrn(1.0,Q,SC[j]);box(.06,.05,.3,(0,.05,-.10),STEEL,.01,par=Q)
for i in range(6):box(.42,.03,.52,(-1.25+i*.5,.0,.40),SHELL if i%2 else DARK,.01,par=CN@MT((0,-.02,0)));box(.10,.02,.02,(-1.25+i*.5,-.03,.58),CYA if i%3 else AMB,0,par=CN)
# ---- 灯光 ----
def area(loc,to,sx,sy,p,co,spread=180,gl=True):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=p;l.color=co;l.spread=rad(spread);o=bpy.data.objects.new('a',l);COL.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_glossy=gl;o.visible_camera=False;return o
area((-7,YD+20,11),(2,24,0),16,9,95000,(1,.66,.36),60,False) # 行星反光从舱门斜射进来
for i in range(6):area((0,9+i*12,ZT-.9),(0,9+i*12,0),20,1.6,950,(.74,.87,1),130,False)
for s in(-1,1): # 立面补光：从大厅一侧照进每层机位
    for i in range(4):area((s*7.8,8+i*14,8.6),(s*SX,8+i*14-2,7.6),12,13,700,(.80,.90,1),130,False)
area((-4.5,-13.5,GZ+7),(0,-9.3,GZ+.9),1.2,1.2,150,(.80,.90,1),60);area((4.5,-7.0,GZ+6),(.2,-9.3,GZ+.9),1.4,.6,150,(1,.80,.58),60);area((0,-15.5,GZ+6.5),(0,-9,GZ+.8),4,.5,45,(.9,.95,1),80,False)
area((-5.5,-11.5,GZ+4.5),(-4.4,-8.3,GZ+.7),.8,.8,95,(1,.86,.70),70);area((5.5,-12.5,GZ+4.5),(3.7,-9.2,GZ+1),.8,.8,70,(.75,.88,1),70)
l=bpy.data.lights.new('w','POINT');l.energy=26;l.color=(1,.70,.42);l.shadow_soft_size=.03;o=bpy.data.objects.new('w',l);COL.objects.link(o);o.location=SPW+Vector((0,0,.07))
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.004,.006,.010,1)
# ---- 相机 ----
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);COL.objects.link(co);sc.camera=co
co.location=(CX,CY,CZ);co.rotation_euler=(Vector((0,40,4.3))-co.location).to_track_quat('-Z','Y').to_euler();cam.lens=25;cam.clip_end=500
cam.dof.use_dof=True;cam.dof.focus_distance=10;cam.dof.aperture_fstop=8
if len(sys.argv)>4:
    q=[float(x) for x in sys.argv[4].split(',')];r=sc.render;r.use_border=True;r.use_crop_to_border=True;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=q
vl=sc.view_layers[0];vl.use_pass_mist=True;w.mist_settings.start=12;w.mist_settings.depth=80;w.mist_settings.falloff='LINEAR'
c.sample_clamp_indirect=3;c.denoising_prefilter='ACCURATE'
f=sc.render.image_settings;f.file_format='OPEN_EXR_MULTILAYER';f.color_depth='16'
sc.render.filepath=OUT;bpy.ops.render.render(write_still=True)
