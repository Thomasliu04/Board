# 机库概念图。python concept.py 宽 采样 输出.exr 场景(A|B|C|D)
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
V=sys.argv[4]
_h=open(HERE+'hall.py').read();_h=_h.replace('float(sys.argv[4]) if len(sys.argv)>4 else 62','62')
if V=='C':
    _h=_h.replace("put(1,MT((0,30,.9)));","").replace("mesh('ring'","0 and mesh('ring'").replace("DIM=emis('dimslot',(.62,.82,1),1.7)","DIM=emis('dimslot',(.62,.82,1),.8)").replace("SLOT=emis('slot',(.70,.87,1),4.5)","SLOT=emis('slot',(.70,.87,1),2.6)")
    _a=_h.index('# ---- 光 ----')
    exec(_h[:_a])
else:exec(_h[:_h.index('# ---- 断面 ----')])
def bx(x0,x1,y0,y1,z0,z1,m,bev=0):return box(x1-x0,y1-y0,z1-z0,((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),m,bev)
R_=random.Random(5)
BLUE=metal('bluew',(.030,.052,.105),.42,.35,scale=.8,var=.10,seams=(5,2.5,.04));BLUE2=metal('bluew2',(.058,.088,.155),.38,.4,scale=1.1,var=.10,seams=(2.6,1.3,.03));DKB=metal('dkb',(.012,.021,.045),.45,.4,scale=1,var=.1)
MARK=surf('mark',(.50,.55,.58),.30,0,grain=(40,.02),smudge=.05);COLLAR=metal('collar',(.36,.40,.44),.36,.2,scale=.7,var=.12,seams=(4,4,.04))
FRAME=emis('frame',(.90,.96,1),7 if V!='B' else 10);LS=emis('ls',(1,.93,.86),7);LS2=emis('ls2',(.86,.93,1),4.5);LAMP=emis('lamp',(1,.80,.56),26);PANEL=emis('pan',(.88,.94,1),3.2);CYL=emis('cyl',(.4,.8,1),3)
HB=surf('herob',(.40,.415,.415),.46,.1,grain=(60,.05),wear=.5,smudge=.16)
# ---- 主角：同一型无人机的长机，放大并补上近看的细部 ----
def skin(nm,base,rough,band=None): # 长机蒙皮：大小两层分块、缝、顺气流的污迹、尾部熏黑、涂装色带
    m=surf(nm,base,rough,.08,grain=(70,.03),wear=.35,smudge=.13);t=m.node_tree;b=t.nodes['Principled BSDF'];col=b.inputs['Base Color'].links[0].from_socket;nrm=b.inputs['Normal'].links[0].from_socket
    tc=add(t,'TexCoord');sp_=add(t,'SeparateXYZ');lk(t,tc.outputs['Object'],sp_.inputs[0])
    M_=lambda op,x,y=None,z=None:(lambda n:([lk(t,v,n.inputs[i]) if hasattr(v,'node') else val(n,i,v) for i,v in enumerate((x,y,z)) if v is not None],n.outputs[0])[1])(add(t,'Math',operation=op))
    ax=M_('ABSOLUTE',sp_.outputs[0]);v_=M_('MULTIPLY_ADD',sp_.outputs[2],1.1,ax);cb=add(t,'CombineXYZ');lk(t,sp_.outputs[1],cb.inputs[0]);lk(t,v_,cb.inputs[1])
    def bricks(w_,h_,mo,lo,of,sq):
        br=add(t,'TexBrick',offset=of,squash=sq,squash_frequency=3);[val(br,k_,q) for k_,q in(('Color1',(1,1,1,1)),('Color2',(lo,lo*1.01,lo*1.03,1)),('Mortar',(.30,.30,.31,1)),('Scale',1),('Brick Width',w_),('Row Height',h_),('Mortar Size',mo),('Mortar Smooth',.1))];lk(t,cb.outputs[0],br.inputs['Vector']);return br
    A1=bricks(.17,.083,.0014,.66,.37,.6);A2=bricks(.058,.0277,.0008,.74,.5,.7)
    n=add(t,'TexNoise');val(n,'Scale',5.5);val(n,'Detail',1);lk(t,cb.outputs[0],n.inputs['Vector']);mk=add(t,'MapRange');val(mk,1,.50);val(mk,2,.53);lk(t,n.outputs[0],mk.inputs[0])
    def mul(c1,c2,f=1):
        x=add(t,'MixRGB',blend_type='MULTIPLY');lk(t,f,x.inputs[0]) if hasattr(f,'node') else val(x,0,f);lk(t,c1,x.inputs[1]);lk(t,c2,x.inputs[2]) if hasattr(c2,'node') else val(x,2,c2);return x.outputs[0]
    if band:
        for lo_,hi_ in band:
            w1=M_('MULTIPLY',M_('GREATER_THAN',ax,lo_),M_('LESS_THAN',ax,hi_));x=add(t,'MixRGB');lk(t,w1,x.inputs[0]);lk(t,col,x.inputs[1]);val(x,2,(.50,.215,.035,1));col=x.outputs[0]
    col=mul(col,A1.outputs['Color']);col=mul(col,A2.outputs['Color'],mk.outputs[0])
    mp=add(t,'Mapping');val(mp,'Scale',(34,2.2,20));lk(t,tc.outputs['Object'],mp.inputs[0]);g=add(t,'TexNoise');val(g,'Scale',1);val(g,'Detail',7);val(g,'Roughness',.62);lk(t,mp.outputs[0],g.inputs['Vector']);gr=add(t,'MapRange');val(gr,1,.46);val(gr,2,.72);val(gr,3,0);val(gr,4,.88);lk(t,g.outputs[0],gr.inputs[0]);col=mul(col,(.42,.38,.33,1),gr.outputs[0])
    so=add(t,'MapRange');val(so,1,-.22);val(so,2,-.56);val(so,3,0);val(so,4,.8);lk(t,sp_.outputs[1],so.inputs[0]);col=mul(col,(.34,.32,.31,1),M_('MULTIPLY',so.outputs[0],M_('LESS_THAN',ax,.34)))
    lk(t,col,b.inputs['Base Color']);bp=add(t,'Bump',invert=True);val(bp,'Strength',.8);val(bp,'Distance',.003);lk(t,A1.outputs['Fac'],bp.inputs['Height']);lk(t,nrm,bp.inputs['Normal']);b2=add(t,'Bump',invert=True);val(b2,'Strength',.4);val(b2,'Distance',.0015);lk(t,M_('MULTIPLY',A2.outputs['Fac'],mk.outputs[0]),b2.inputs['Height']);lk(t,bp.outputs[0],b2.inputs['Normal']);lk(t,b2.outputs[0],b.inputs['Normal']);return m
def lead(M,S): # 游隼长机：设备集中在背脊槽、发动机舱面和翼根，左右对称，其余保持干净
    from mathutils.bvhtree import BVHTree
    p=craft(1,False);P1=skin('sk1',(.43,.435,.42),.44);P2=skin('sk2',(.30,.31,.315),.42);PW=skin('skw',(.40,.405,.395),.44,((.585,.625),(.638,.648)))
    rp={'hull':PW,'hbody':P1,'hull2':P2};V_=[];F_=[]
    for me in p.m:
        nm=me.materials[0].name
        if nm=='goldp': # 去掉翼面上那块垫片，改用涂装色带
            bm=bmesh.new();bm.from_mesh(me);bmesh.ops.delete(bm,geom=[v for v in bm.verts if .40<abs(v.co.x)<.60 and v.co.y<-.15],context='VERTS');bm.to_mesh(me);bm.free()
        if nm in rp:me.materials[0]=rp[nm]
        b=len(V_);V_+=[tuple(v.co) for v in me.vertices];F_+=[[b+i for i in q.vertices] for q in me.polygons]
    T=BVHTree.FromPolygons(V_,F_);X=M@Matrix.Scale(S,4);p.at(X);g_=random.Random(21);G={}
    dn=lambda x,y:T.ray_cast(Vector((x,y,2)),Vector((0,0,-1)))
    def blk(x,y,a,b_,h,m,sink=.004,tp=.88): # 贴着表面的一个部件
        q=dn(x,y)
        if q[0] is None:return
        nn=q[1] if q[1].z>0 else -q[1]
        if nn.z<.35:return
        Y=(Vector((0,1,0))-nn*nn.y).normalized();Xx=Y.cross(nn);R=Matrix((Xx,Y,nn)).transposed().to_4x4();N=MT(q[0])@R;g=G.setdefault(m.name,(m,[],[]));b0=len(g[1])
        for sx,sy,z,k in((-1,-1,-sink,1),(1,-1,-sink,1),(1,1,-sink,1),(-1,1,-sink,1),(-1,-1,h,tp),(1,-1,h,tp),(1,1,h,tp),(-1,1,h,tp)):g[1].append(tuple(N@Vector((sx*a*k,sy*b_*(1-(1-k)*a/b_ if b_>a else k),z))))
        g[2].extend([tuple(b0+i for i in f) for f in((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))])
    def pack(x0,x1,y0,y1,cx,hm,ms): # 把一块区域密排满，左右镜像
        y=y0
        while y<y1:
            l=g_.choice([.018,.026,.026,.04,.058]);x=x0
            while x<x1-.004:
                w_=min(x1-x,g_.choice([.5,1,1,1.6])*cx);h=g_.choice([.15,.3,.5,.5,.8,1])*hm;m=g_.choice(ms)
                for s in((1,-1) if x0>0 or x>0 else (1,)):blk(s*(x+w_/2),y+l/2,w_/2-.0012,l/2-.0014,h,m)
                x+=w_
            y+=l
    ms=[P2,P2,P1,DARK,STEEL,HULL2]
    pack(.0001,.046,-.40,.26,.016,.013,ms)                        # 背脊
    for y in(-.42,-.02,.27):blk(0,y,.062,.007,.016,P1)              # 压住背脊的横箍
    pack(.098,.176,-.45,-.30,.02,.009,[DARK,P2,STEEL,HULL2])       # 发动机舱面
    for s in(-1,1):
        for i in range(9):blk(s*.137,-.265+i*.013,.036,.0042,.006,STEEL if i%3 else DARK,tp=.96)  # 散热格栅
        for i in range(7):blk(s*(.215+i*.0),-.40+i*.055,.010,.023,.006,(P2,DARK)[i%2])           # 翼根检修条
        for x,y,a,b_ in((.33,-.20,.030,.042),(.46,-.42,.026,.034),(.30,-.44,.034,.024),(.69,-.60,.016,.022)): # 翼面检修盖：边框加盖板
            blk(s*x,y,a,b_,.0022,DARK,tp=.98);blk(s*x,y,a-.0035,b_-.0035,.0036,PW,tp=.98)
        for x,y in((.095,.10),(.080,.36),(.055,.60)):blk(s*x*.72,y,.013,.030,.004,P2,tp=.94)
        for x,y in((.40,-.30),(.55,-.50),(.24,-.10)):blk(s*x,y,.004,.030,.005,STEEL)
        blk(s*.088,-.13,.009,.11,.010,P2,tp=.8);blk(s*.066,.02,.006,.13,.009,STEEL,tp=.7)          # 沿背脊的线槽
    blk(0,.43,.030,.055,.010,BLK,tp=.7);blk(0,.43,.036,.062,.003,P2)
    for m,v,f in G.values():mesh('eq',v,f,m,mw=X)
    cyl(.004,.10,X@MT((.028,-.30,.19)),STEEL,10);cyl(.003,.07,X@MT((-.03,-.34,.19)),STEEL,10);cyl(.030,.012,X@MT((0,-.12,.216)),P1,32,bev=.003);cyl(.022,.018,X@MT((0,-.12,.216)),DARK,28,.017)
    for x,y in((0,.45),(-.24,-.22),(.24,-.22)):
        cyl(.024,.17,X@MT((x*1.08,y,-.27)),P2,24,.019,bev=.004);cyl(.012,.21,X@MT((x*1.12,y,-.30)),STEEL,20);cyl(.062,.016,X@MT((x*1.15,y,-.31)),P2,28,.050,bev=.004)
        for d in(-1,1):tube([tuple(X@Vector((x,y+d*.13,-.05))),tuple(X@Vector((x*1.12,y+d*.015,-.25)))],.007*S,STEEL)
def hero(k,M,S,n=1500,pale=True):
    p=craft(k,k==1);names={'hull':HB,'hbody':HB} if pale else {}
    from mathutils.bvhtree import BVHTree
    V_=[];F_=[]
    for me in p.m:
        b=len(V_);V_+=[tuple(v.co) for v in me.vertices];F_+=[[b+i for i in q.vertices] for q in me.polygons]
    T=BVHTree.FromPolygons(V_,F_);xs=[v[0] for v in V_];ys=[v[1] for v in V_];G={}
    for i in range(int(n*1.1)):
        core=R_.random()<.62;x=R_.gauss(0,.13) if core else R_.uniform(min(xs),max(xs));y=R_.uniform(min(ys),max(ys)*.72)
        # 成组排布：对齐到小格，左右大致对称
        x=round(x/.022)*.022;y=round(y/.028)*.028
        h=T.ray_cast(Vector((x,y,2)),Vector((0,0,-1)))
        if h[0] is None or abs(h[1].z)<.3:continue
        nn=h[1] if h[1].z>0 else -h[1];core=abs(x)<.24 and h[0].z>.06
        a,b_,c_=(R_.uniform(.003,.013),R_.uniform(.004,.026),R_.uniform(.0012,.0052)) if core else (R_.uniform(.004,.030),R_.uniform(.006,.034),R_.uniform(.0006,.0014))
        m=R_.choice([HB,HB,HULL2,HULL2,DARK,STEEL] if core else [HB]*7+[HULL2]*2+[DARK]) if pale else R_.choice([NIGHT,NIGHT,NIGHT2,NIGHT2,DARK,STEEL] if core else [NIGHT]*6+[NIGHT2]*2+[DARK])
        e=[T.ray_cast(Vector((x+i*a*1.15,y+j*b_*1.15,2)),Vector((0,0,-1)))[0] for i in(-1,1) for j in(-1,1)]
        if any(q_ is None or abs(q_.z-h[0].z)>(.026 if core else .010) for q_ in e):continue
        q=nn.to_track_quat('Z','Y').to_matrix().to_4x4();X=MT(h[0])@q
        g=G.setdefault(m.name,(m,[],[]));b0=len(g[1])
        for sx,sy,sz in((-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-.86,-.9,1),(.86,-.9,1),(.86,.9,1),(-.86,.9,1)):g[1].append(tuple(X@Vector((sx*a,sy*b_,sz*c_))))
        g[2].extend([tuple(b0+i for i in f) for f in((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))])
    X=M@Matrix.Scale(S,4)
    for me in p.m:
        nm=me.materials[0].name
        if nm in names:me.materials[0]=names[nm]
    p.at(X)
    for x,y in((0,.45),(-.24,-.22),(.24,-.22)): # 加粗的起落架
        cyl(.030,.17,X@MT((x*1.08,y,-.27)),HULL2,20,.022,bev=.004);cyl(.075,.022,X@MT((x*1.15,y,-.305)),STEEL,24,bev=.006);tube([tuple(X@Vector((x,y-.16,-.05))),tuple(X@Vector((x*1.12,y-.02,-.26)))],.012*S,STEEL)
    for a,b_ in(((-.06,.55),(-.09,-.3)),((.06,.5),(.10,-.32)),((.03,.1),(.05,-.42))):
        P_=[]
        for i in range(9):
            x,y=lerp(a,b_,i/8);h=T.ray_cast(Vector((x,y,2)),Vector((0,0,-1)))
            if h[0]:P_.append(tuple(X@Vector((x,y,h[0].z+.006))))
        if len(P_)>2:tube(P_,.0055*S,STEEL)
    for m,v,f in G.values():mesh('grb',v,f,m,mw=X)
# ---- 甲板标线：月相，从新月到满月，指向舱门 ----
def moon(x,y,r,ph,m=MARK,z=.02): # ph 0..1：亮面宽度
    n=60;R1=[(r*math.sin(PI*i/n),-r*math.cos(PI*i/n)) for i in range(n+1)];k=1-2*ph
    v=[(x+a,y+b,z) for a,b in R1]+[(x+a*k,y+b,z) for a,b in R1];mesh('moon',v,[(i,i+1,n+2+i,n+1+i) for i in range(n)],m)
def ringf(x,y,r0,r1,m,z=.02,n=128,a=0,b=2*PI):
    v=[(x+q*math.cos(a+(b-a)*i/n),y+q*math.sin(a+(b-a)*i/n),z) for q in(r0,r1) for i in range(n+1)];mesh('rg',v,[(i,i+1,n+2+i,n+1+i) for i in range(n)],m)
def lamp(x,y):cyl(.22,.10,MT((x,y,0)),DARK,16);cyl(.12,.14,MT((x,y,0)),LAMP,12)
def relief(plane,u0,u1,z0,z1,n,d,ms,rng): # 墙面浮雕：小体块成片，压在暗部
    G={}
    for i in range(n):
        a=rng.choice([.4,.7,1.1,1.8,3]);b=rng.choice([.3,.5,.9,1.6,3.4]);u=round(rng.uniform(u0+a,u1-a)*2)/2;z=round(rng.uniform(z0+b,z1-b)*2)/2;h=rng.uniform(.1,d);m=rng.choice(ms);g=G.setdefault(m.name,(m,[],[]));b0=len(g[1])
        for w_,x,y in((0,-1,-1),(0,1,-1),(0,1,1),(0,-1,1),(h,-1,-1),(h,1,-1),(h,1,1),(h,-1,1)):g[1].append(plane(u+x*a*.5,z+y*b*.5,w_))
        g[2].extend([tuple(b0+i for i in f) for f in((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))])
    for m,v,f in G.values():mesh('rel',v,f,m)
def rail(pts,h=1.1,step=2.2): # 栏杆
    for a,b in zip(pts,pts[1:]):
        a,b=Vector(a),Vector(b);L_=(b-a).length
        for q in(h,h*.55):tube([tuple(a+Vector((0,0,q))),tuple(b+Vector((0,0,q)))],.045,STEEL)
        for i in range(int(L_/step)+1):p=a+(b-a)*min(1,i*step/L_);tube([tuple(p),tuple(p+Vector((0,0,h)))],.04,STEEL)
def stairs(a,b,w_=2.0): # 舷梯
    a,b=Vector(a),Vector(b);n=max(2,int(abs(b.z-a.z)/.28));d=(b-a);s=Vector((-d.y,d.x,0)).normalized()*w_/2;ang=math.atan2(d.y,d.x)
    for i in range(n):p=a+d*(i+.5)/n;box(d.to_2d().length/n*1.1,w_,.07,tuple(p),STEEL,0,rz=ang)
    for g in(1,-1):rail([tuple(a+s*g),tuple(b+s*g)])
def cart(x,y,rz=0,c_=None):
    M=MT((x,y,0))@RT(rz,4,'Z');box(1.5,2.6,.6,(0,0,.65),c_ or BLUE2,.08,par=M);box(1.3,.9,.7,(0,.7,1.2),DARK,.08,par=M);box(1.0,.05,.12,(0,1.31,.75),LS2,0,par=M)
    for i in(-1,1):
        for j in(-1,1):cyl(.3,.24,M@MT((i*.78-.12,j*.8,.3))@RT(PI/2,4,'Y'),RUB,16)
def drums(x,y,n=3):
    for i in range(n):cyl(.42,1.25,MT((x+R_.uniform(-.9,.9)+i*.9,y+R_.uniform(-.8,.8),0)),R_.choice([COLLAR,BLUE2]),20,bev=.04)
# ---- 房间 ----
def room(X0,X1,Y0,Y1,H,well,door):
    dx,dz,a,r=door
    st=lambda o,n=40:[(dx+a+(r+o)*math.cos(t),dz+(r+o)*math.sin(t)) for t in [-PI/2+PI*i/n for i in range(n+1)]]+[(dx-a+(r+o)*math.cos(t),dz+(r+o)*math.sin(t)) for t in [PI/2+PI*i/n for i in range(n+1)]]
    def loop(pr,m,smooth=False):
        S_=[st(o) for o,_ in pr];n=len(S_[0]);v=[(x,y,z) for s,(o,y) in zip(S_,pr) for x,z in s];f=[]
        for j in range(len(pr)-1):
            for i in range(n):f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
        return mesh('door',v,f,m)
    loop([(0,Y1+6),(0,Y1-.6),(.35,Y1-.9)],COLLAR);loop([(.35,Y1-.9),(2.1,Y1-.9)],FRAME);loop([(2.1,Y1-.9),(2.6,Y1-1.3),(3.6,Y1-1.3),(4.2,Y1)],BLUE2);loop([(4.2,Y1),(90,Y1)],BLUE)
    if well:
        wx,wy,wr,wd=well;n=96;C_=[(math.cos(2*PI*i/n),math.sin(2*PI*i/n)) for i in range(n)];v=[(wx+wr*c_,wy+wr*s,0) for c_,s in C_]+[(wx+c_/max(abs(c_),abs(s))*170,min(Y1+5,wy+s/max(abs(c_),abs(s))*170),0) for c_,s in C_]
        mesh('fl',v,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],FL);ringf(wx,wy,wr,wr+2.4,COLLAR,.06);ringf(wx,wy,wr+2.4,wr+2.6,DARK,.07)
        def tubew(r0,z0,r1,z1,m):v=[(wx+q*c_,wy+q*s,z) for q,z in((r0,z0),(r1,z1)) for c_,s in C_];mesh('tw',v,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m)
        tubew(wr,.06,wr,-.5,COLLAR);tubew(wr,-.5,wr+.02,-.95,LS2);tubew(wr,-.95,wr,-wd,BLUE2);ringf(wx,wy,0.01,wr,BLUE,-wd)
        for i in range(24):
            t=2*PI*i/24;M=MT((wx+wr*math.cos(t),wy+wr*math.sin(t),0))@RT(t+PI,4,'Z');box(.5,.35,wd-1.2,(.2,0,-wd/2-.6),DARK,.04,par=M)
            if i%4 in(0,1):
                for q in range(3):
                    for z in(-4,-9.5):box(.08,.28,4.2,(.12,.55+q*.55,z),PANEL,0,par=M)
        for i in range(12):t=2*PI*i/12;lamp(wx+(wr+3.6)*math.cos(t),wy+(wr+3.6)*math.sin(t))
    else:mesh('fl',[(-170,-170,0),(170,-170,0),(170,Y1+5,0),(-170,Y1+5,0)],[(0,1,2,3)],FL)
    # 右墙：弯到甲板上的灯肋
    bend=lambda o:[(X1-o,H+6)]+[(X1-o-(7-7*math.cos(t)),7-7*math.sin(t)+o*math.sin(t)*.9) for t in [PI/2*i/10 for i in range(11)]]
    def strip(y0,y1,o0,o1,m):
        a_=bend(o0);b_=bend(o1);k=len(a_);v=[(x,y,z) for q,y in((a_,y0),(b_,y0),(b_,y1),(a_,y1)) for x,z in q];mesh('st',v,[(j*k+i,j*k+i+1,((j+1)%4)*k+i+1,((j+1)%4)*k+i) for j in range(4) for i in range(k-1)],m)
    strip(Y0,Y1,-1.2,-.4,BLUE);y=Y0+3
    while y<Y1-3:
        strip(y-1.5,y-.5,-.4,1.0,BLUE2);strip(y+.5,y+1.5,-.4,1.0,BLUE2);strip(y-.14,y+.14,-.4,.25,LS);strip(y+1.5,y+7.5,-.4,-.1,DKB);y+=9
    relief(lambda u,z,h:(X1+.1-h,u,z),Y0,Y1,9,H,420,.8,[BLUE,BLUE2,DKB,DKB],R_)
    # 左墙：成组竖窗与夹层
    bx(X0-2,X0,Y0,Y1,0,H+6,BLUE);relief(lambda u,z,h:(X0+h,u,z),Y0,Y1,1,H,520,1.0,[BLUE,DKB,DKB,BLUE2],R_)
    y=Y1-13
    while y>Y0:
        bx(X0,X0+1.6,y-5.4,y+5.4,9,H+4,BLUE2,.15)
        for lo,hi in((13,21),(23,34)):
            for q in range(4):
                if (q,lo)!=(3,13):bx(X0+1.55,X0+1.75,y-3.9+q*2.05,y-2.5+q*2.05,lo,hi,PANEL)
        y-=21
    bx(X0,X0+11,Y0,Y1-22,6.2,7.0,BLUE2,.1);bx(X0+10.8,X0+11.05,Y0,Y1-22,6.25,6.45,LS2);rail([(X0+10.8,Y0,7),(X0+10.8,Y1-22,7)])
    for q in range(8):yy=Y1-26-q*9;bx(X0+9.6,X0+10.4,yy-.4,yy+.4,0,6.2,BLUE2,.08);bx(X0+.2,X0+.5,yy+2,yy+6,.8,4.6,PANEL if q%3==1 else DKB)
    relief(lambda u,z,h:(X0+z,u,7+h),Y0,Y1-24,1,9,90,1.6,[BLUE2,BLUE,DKB,COLLAR],R_)
    stairs((X0+22,Y1-27,0),(X0+11.2,Y1-27,7))
    bx(X0,X1,Y0,Y1,H+6,H+8,DKB)
    for q in range(6):yy=Y1-10-q*16;bx(X0,X1,yy-1.2,yy+1.2,H,H+6,BLUE,.1)
    relief(lambda u,z,h:(u,Y1-.1-h,z),X0,X1,2,H,0,.6,[BLUE2],R_)
def stars(y=700,c0=(40,0,0),nr=1900,w_=1100,h_=420,seed=3):
    g=random.Random(seed);v=[];f=[]
    for i in range(nr):
        x=c0[0]+g.uniform(-w_/2,w_/2);z=c0[2]+g.uniform(-h_/2,h_/2);r=.34+.8*g.random()**5;b=len(v);v+=[(x-r,y,z),(x,y,z-r),(x+r,y,z),(x,y,z+r)];f.append((b,b+1,b+2,b+3))
    mesh('void',[(-3000,1500,-3000),(3000,1500,-3000),(3000,1500,3000),(-3000,1500,3000)],[(0,1,2,3)],emis('void',(0,0,0),0)).visible_shadow=False
    mesh('stars',v,f,emis('star',(.9,.95,1),7))
def crescent(loc,r): # 望舒即月：门外一弯月
    m,t,b=nt('luna');val(b,'Roughness',1);n=add(t,'TexNoise');val(n,'Scale',3);val(n,'Detail',12);cr=add(t,'MixRGB');val(cr,1,(.18,.18,.19,1));val(cr,2,(.75,.74,.72,1));lk(t,n.outputs[0],cr.inputs[0]);lk(t,cr.outputs[0],b.inputs['Base Color'])
    o=ball(r,MT(loc),m)
    l=bpy.data.lights.new('sun','SUN');l.energy=20;l.angle=.01;o2=bpy.data.objects.new('sun',l);o2.rotation_euler=Vector((-.70,-.68,-.22)).to_track_quat('-Z','Y').to_euler();COL.objects.link(o2)
    # 太阳只照月亮
    lc=bpy.data.collections.new('lunalink');lc.objects.link(o if o else COL.objects[-2]);o2.light_linking.receiver_collection=lc
def area(loc,to,sx,sy,p,co=(.80,.90,1),gl=False,spread=180):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=p;l.color=co;l.spread=rad(spread);o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;o.visible_glossy=gl;COL.objects.link(o)
def cam(loc,to,lens):
    cd=bpy.data.cameras.new('c');cd.lens=lens;cd.clip_end=5000;co=bpy.data.objects.new('c',cd);co.location=loc;co.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();COL.objects.link(co);sc.camera=co
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.003,.007,.020,1)
mist=(60,260)
if V=='A': # 俯视斜角：游隼长机停在甲板中央
    room(-46,46,-60,58,40,(-21,-13,9,16),(-6,17.5,20,11.5));S=23
    lead(MT((8,8,.31*S))@RT(rad(212),4,'Z'),S)
    for i,p in enumerate((.12,.3,.5,.72,1)):moon(33,-36+i*17,6,p)
    ringf(8,8,29,29.6,MARK,a=rad(215),b=rad(330));ringf(8,8,31,33.4,MARK,a=rad(235),b=rad(318))
    for i in range(12):lamp(25.5,-46+i*8.5);lamp(-31.5,-46+i*8.5)
    cart(-9,-1,.5);cart(-15,20,-.8);cart(6,-24,1.9);drums(35,34);drums(-30,30,4);drums(24,-31,3);cart(33,6,2.6)
    area((0,2,38),(8,12,4),18,14,9000,(.92,.96,1),spread=95);area((-20,50,26),(5,10,6),30,8,9000,(.85,.93,1));area((30,-40,30),(6,8,2),30,20,5000,(.4,.6,1))
    stars();crescent((8,560,-34),24);cam((-19,-55,33),(0.5,8,6.2),23.5)
if V=='B': # 低机位迎面：夜鸦停在升降台上，逆光
    room(-46,46,-60,58,40,(0,8,15,14),(0,17,19,13));S=22
    cyl(14.6,1.0,MT((0,8,-1.4)),BLUE2,96,bev=.1);ringf(0,8,13.6,14.0,LS2,-.38);ringf(0,8,6,6.4,MARK,-.38)
    hero(2,MT((0,9,.31*S-.4))@RT(rad(192),4,'Z'),S,pale=False)
    for i,p in enumerate((.12,.3,.5,.72,1)):moon(-27,-40+i*17,4,p);moon(27,-40+i*17,4,p)
    for i in range(12):lamp(20,-46+i*8.5);lamp(-20,-46+i*8.5)
    cart(-15,-14,.4);cart(17,-10,-2.5);drums(-30,-10);drums(33,-20)
    area((0,54,28),(0,0,2),36,10,26000,(.85,.93,1));area((-26,-22,20),(0,6,5),12,12,5000,(.6,.78,1),spread=100);area((24,-26,12),(2,4,5),8,8,2600,(1,.80,.62),spread=100)
    stars(seed=8);crescent((22,560,52),30);cam((-13,-46,13),(0,16,8.5),25)
if V=='C': # 长厅：墙上的机群退到暗处，苍鹭长机在前
    S=19;hero(0,MT((3,34,.31*S))@RT(rad(200),4,'Z'),S)
    ann(R+.05,R+2.0,E_-2.6,E_-2.4,FRAME)
    for i,p in enumerate((.12,.24,.36,.48,.60,.72,.86,1)):moon(27,-4+i*30,5,p);moon(-27,-4+i*30,5,p)
    for i in range(24):lamp(19,-20+i*11);lamp(-19,-20+i*11)
    for i in range(3):ringf(3,34,27+i*2.4,27.5+i*2.4,MARK,a=rad(205),b=rad(335))
    cart(-13,8,.4);cart(20,52,2.4);drums(-33,22,4)
    for b in range(N):
        y=(b+.5)*BAY
        for s in(-1,1):area((s*(HW-7),y,WH+4),(s*(HW+5),y,10),18,2.5,1100,(.55,.72,1))
        area((0,y,WH-4),(0,y,WH+20),46,14,500,(.55,.72,1))
    area((2,22,52),(3,34,2),14,12,15000,(.92,.96,1),spread=60);area((0,L-6,40),(0,120,0),60,30,1.2e5,(.8,.9,1),spread=120)
    stars(y=900,c0=(0,0,20),seed=4);crescent((40,700,58),30);cam((-19,-32,33),(3,50,8),25);mist=(60,420)
if V=='D': # 高处俯瞰：升降井正把一架送上来，三架长机列队
    room(-46,46,-60,58,40,(-15,-6,11,18),(8,16.5,20,11.5));S=13
    for i,(x,y) in enumerate(((15,-12),(15,12),(15,36))):hero(1,MT((x,y,.31*S))@RT(rad(118),4,'Z'),S,1100);moon(34,y,4.2,(.25,.55,1)[i]);ringf(x,y,10.6,11.0,MARK,.02+.004*i)
    cyl(10.4,.8,MT((-15,-6,-6.2)),BLUE2,96,bev=.1);ringf(-15,-6,9.7,10.0,LS2,-5.38);hero(2,MT((-15,-6,.31*9-5.4))@RT(rad(28),4,'Z'),9,900,False)
    for i in range(12):lamp(0,-46+i*8.5);lamp(29,-46+i*8.5)
    cart(-1,-20,.4);cart(2,26,-.8);drums(-30,24,4);drums(33,-26)
    area((10,8,38),(14,14,3),24,30,11000,(.92,.96,1),spread=100);area((-15,-6,-1),(-15,-6,-6),14,14,500,(.7,.86,1));area((-6,50,26),(5,10,6),30,8,8000,(.85,.93,1))
    stars(seed=12);crescent((140,560,-60),22);cam((-31,-58,38),(3,10,5),25)
vl=sc.view_layers[0];vl.use_pass_mist=True;w.mist_settings.start=mist[0];w.mist_settings.depth=mist[1];w.mist_settings.falloff='LINEAR'
f=sc.render.image_settings;f.file_format='OPEN_EXR_MULTILAYER';f.color_depth='16';sc.render.filepath=OUT
if len(sys.argv)>5:sc.render.use_border=True;sc.render.use_crop_to_border=True;sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=map(float,sys.argv[5].split(','))
bpy.ops.render.render(write_still=True)
