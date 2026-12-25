# 长厅（望舒号机库，方案 2）普通画质。python hall.py 宽 采样 输出.exr
# 厅长 260 米、十格；每格每面 40 架，左壁苍鹭、顶上游隼、右壁夜鸦，共 1200 架，一架就是一架。单位：米，+Y 朝舱门
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
src=open(HERE+'hangar.py').read();exec(src[:src.index('DR=[craft(')])
c.use_adaptive_sampling=True;c.adaptive_threshold=.05;c.max_bounces=5
BAY,N=26.,10;L=BAY*N;HW,WH,RISE=44.,42.,17.
# ---- 无人机：每种合成一个网格，再实例化 ----
PR=[craft(k) for k in range(3)]
SC=(1.6,2.35,1.9);TILT=float(sys.argv[4]) if len(sys.argv)>4 else 62
put=lambda k,M:PR[k].at(M@Matrix.Scale(SC[k],4))
# ---- 材质 ----
PLATE=metal('plate',(.115,.125,.14),.46,.35,scale=1.2,var=.10,seams=(4.4,2.2,.03));RIB=metal('ribm',(.17,.185,.205),.38,.45,scale=.8,var=.10,seams=(6.5,3.2,.03))
NICHE=metal('niche',(.20,.215,.24),.55,.1,scale=.7,var=.08,seams=(2.2,4.5,.05));RAIL=metal('rail',(.05,.055,.062),.4,.6)
SLOT=emis('slot',(.70,.87,1),4.5);DIM=emis('dimslot',(.62,.82,1),1.7);WIN=emis('win',(1,.80,.55),5);AMBR=emis('ambr',(1,.50,.13),9)
FL=floormat('hallfloor',(13,6.5))
# ---- 断面 ----
def sec(off,n=48):
    p=[(-HW+off,0),(-HW+off,WH-off*.3)]
    for i in range(1,n):
        a=PI*(1-i/n);p.append(((HW-off)*math.cos(a),WH-off*.3+(RISE-off*.55)*math.sin(a)))
    return p+[(HW-off,WH-off*.3),(HW-off,0)]
def band(prof,m,smooth=False): # prof:(向内偏移, y) 闭合轮廓，沿断面扫掠
    S_=[sec(o) for o,_ in prof];n=len(S_[0]);v=[(x,y,z) for s,(o,y) in zip(S_,prof) for x,z in s];k=len(prof);f=[]
    for j in range(k):
        for i in range(n-1):q=(j+1)%k;f.append((j*n+i,j*n+i+1,q*n+i+1,q*n+i))
    return mesh('band',v,f,m)
def bx(x0,x1,y0,y1,z0,z1,m,bev=0):return box(x1-x0,y1-y0,z1-z0,((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),m,bev)
band([(-5.5,-60),(-5.5,L+4),(-6.5,L+4),(-6.5,-60)],NICHE)
for b in range(-2,N+1):
    y=b*BAY # 厚肋拱：外宽内窄，迎面一侧有内凹的灯槽
    band([(-6,y-3.1),(-.6,y-3.1),(1.6,y-1.5),(1.6,y+1.5),(-.6,y+3.1),(-6,y+3.1)],RIB)
    band([(1.6,y-.55),(2.05,y-.45),(2.05,y+.45),(1.6,y+.55)],PLATE)
    band([(-1.05,y-3.16),(-.80,y-3.16),(-.80,y-3.08),(-1.05,y-3.08)],SLOT)   # 细灯线只在凹角里
    if b<N and b>=0: # 机位横梁：每层一根，无人机从梁上探出
        for t in range(8):
            z=8.2+t*4.35
            for s in(-1,1):bx(s*(HW+2.6)-.5,s*(HW+2.6)+.5,y+3,y+BAY-3,z-.2,z+.2,RAIL)
        for k in range(8):
            x=(k-3.5)*6.9;zz=WH+(RISE)*math.sqrt(1-(x/HW)**2)+2.2;bx(x-.35,x+.35,y+3,y+BAY-3,zz-.3,zz+.5,RAIL)
# 墙脚：挑出的检修步道、栏杆、一排小门窗，用来显出尺度
for s in(-1,1):
    bx(*sorted((s*(HW-3.2),s*(HW+6))),-60,L,0,4.2,PLATE,.12);bx(*sorted((s*(HW-3.32),s*(HW-3.18))),-60,L,3.55,3.68,DIM)
    for q in range(-23,N*10):
        yy=q*2.6+1.3
        if q%10 in(2,3,6,7):bx(*sorted((s*(HW-3.25),s*(HW-3.1))),yy-.45,yy+.45,1.2,2.5,WIN if (q*7+s)%3 else BLK)
        bx(*sorted((s*(HW-3.0),s*(HW-2.93))),yy-.03,yy+.03,4.2,5.3,STEEL)
    for z in(4.75,5.3):bx(*sorted((s*(HW-3.02),s*(HW-2.92))),-60,L,z-.04,z+.04,STEEL)
mesh('floor',[(-60,-60,0),(60,-60,0),(60,L+6,0),(-60,L+6,0)],[(0,1,2,3)],FL)
for s in(-1,1):
    bx(s*19-.14,s*19+.14,-60,L,.0,.03,DIM)
    for q in range(-4,40):bx(s*15.2-.5,s*15.2+.5,q*6.5-.12,q*6.5+.12,.0,.02,STEEL)
# ---- 端墙与月轮舱门 ----
R,cz=37.,17.;n=96;a0=-math.asin(cz/R)
arc=lambda r:[(r*math.cos(a0+(PI-2*a0)*i/n)*1,cz+r*math.sin(a0+(PI-2*a0)*i/n)) for i in range(n+1)]
def ann(r0,r1,y0,y1,m):
    a,b_=arc(r0),arc(r1);k=n+1;v=[(x,y,z) for q,y in((a,y0),(b_,y0),(b_,y1),(a,y1)) for x,z in q];f=[]
    for j in range(4):
        for i in range(n):q=(j+1)%4;f.append((j*k+i,j*k+i+1,q*k+i+1,q*k+i))
    return mesh('ann',v,f,m)
E_=L+2
ann(R+4,R+70,E_,E_+8,PLATE);ann(R+1.2,R+4.4,E_-2.2,E_+8,RIB);ann(R,R+1.2,E_-.8,E_+9,PLATE);ann(R+1.0,R+1.28,E_-1.0,E_-.75,SLOT)
for i in range(24):
    a=a0+(PI-2*a0)*(i+.5)/24;box(2.6,1.2,1.4,((R+2.8)*math.cos(a),E_-2.3,cz+(R+2.8)*math.sin(a)),PLATE,.1).matrix_world=MT(((R+2.8)*math.cos(a),E_-2.3,cz+(R+2.8)*math.sin(a)))@RT(-a+PI/2,4,'Y')
# ---- 挂位 ----
# 少量空位：上一战的损失，集中在右壁第二格
LOST={(2,1,t,q) for t,q in((1,1),(1,2),(2,1),(2,2),(2,3),(3,2),(5,4))}|{(0,3,t,q) for t,q in((2,0),(3,0),(3,1))}
cnt=0
for b in range(N):
    for q in range(5):
        y=b*BAY+BAY/2+(q-2)*4.35
        for t in range(8):
            z=8.2+t*4.35
            for k,s in((0,-1),(2,1)):
                if (k,b,t,q) in LOST:continue
                put(k,MT((s*(HW+1.0),y,z))@RT(-s*rad(TILT),4,'Y'));cnt+=1
        for k in range(8):x=(k-3.5)*6.9;put(1,MT((x,y,WH+RISE*math.sqrt(1-(x/HW)**2)-.2))@RT(x/HW*-.0,4,'Y'));cnt+=1
print('挂位',cnt,'空位',len(LOST))
# 甲板上唯一的一架
put(1,MT((0,30,.9)));
v=[];m_=96
for r in(7.6,7.95):v+=[(r*math.cos(2*PI*i/m_),30+r*math.sin(2*PI*i/m_),.02) for i in range(m_)]
mesh('ring',v,[(i,(i+1)%m_,m_+(i+1)%m_,m_+i) for i in range(m_)],AMBR)
# ---- 光 ----
def area(loc,to,sx,sy,p,co=(.80,.90,1),gl=False,spread=180):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=p;l.color=co;l.spread=rad(spread);o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;o.visible_glossy=gl;COL.objects.link(o)
for b in range(N):
    y=(b+.5)*BAY
    for s in(-1,1):area((s*(HW-7),y,WH+4),(s*(HW+5),y,10),20,3,4800);area((s*(HW+1),y,5),(s*(HW+3),y,40),20,2,1700,(1,.86,.70))
    area((0,y,WH-4),(0,y,WH+20),46,14,2600)
area((-10,L+45,34),(4,70,0),60,44,1.5e6,(1,.83,.66),spread=70);area((0,30,WH),(0,30,0),4,4,5200,(1,.88,.74),spread=50);area((0,-50,40),(0,60,10),50,20,9000)
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.008,.011,.016,1)
sk=texmat('skyt',bpy.data.images.load('/mnt/project-files/starship-bridge/render/v2/space2.png'),1.25);im=sk.node_tree.nodes['Image Texture'].image
o=quad(900,900*im.size[1]/im.size[0],MT((-30,L+420,40))@RT(PI/2,4,'X'),sk)
cd=bpy.data.cameras.new('c');cd.lens=29;cd.clip_end=5000;co=bpy.data.objects.new('c',cd);co.location=(0,-40,11);co.rotation_euler=(Vector((0,120,25))-Vector(co.location)).to_track_quat('-Z','Y').to_euler();COL.objects.link(co);sc.camera=co
vl=sc.view_layers[0];vl.use_pass_mist=True;w.mist_settings.start=30;w.mist_settings.depth=330;w.mist_settings.falloff='LINEAR'
f=sc.render.image_settings;f.file_format='OPEN_EXR_MULTILAYER';f.color_depth='16';sc.render.filepath=OUT;sc.render.use_persistent_data=False
bpy.ops.render.render(write_still=True)
