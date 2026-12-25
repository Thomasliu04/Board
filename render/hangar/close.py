# 残骸问诊近景。python close.py 宽 采样 输出.exr 位置(wing|side|hatch|wide) 光(dim|torch|uv) 变体(torn|melt / front|rear / 0|1|2) [局部]
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
SITE,LIGHT,VAR=sys.argv[4:7];BORDER=sys.argv[7] if len(sys.argv)>7 else None
WK=VAR.split("_")[0] if SITE in("wing","wide") else "torn";SD=(VAR if SITE=="side" else VAR.split("_")[1] if SITE=="wide" else "front");HT=int(VAR) if SITE=="hatch" else 0
sys.argv[4]='X';_s=open(HERE+'concept.py').read();_s=_s[:_s.index("if V=='A':")]
_s=_s.replace("rp={'hull':PW,'hbody':P1,'hull2':P2}","DKS=surf('dks',(.050,.055,.064),.40,.3,grain=(240,.05));BKS=surf('bks',(.006,.007,.008),.2,0,grain=(10,0));[wound(q) for q in(P1,P2,PW,DKS,BKS)];rp={'hull':PW,'hbody':P1,'hull2':P2,'dark':DKS,'blk':BKS};globals().update(P1=P1,P2=P2,PW=PW,DKS=DKS)")
_s=_s.replace("        if nm in rp:me","        if nm=='eye':\n            bm=bmesh.new();bm.from_mesh(me);bmesh.ops.delete(bm,geom=[v for v in bm.verts if abs(v.co.x)<.012 and .02<v.co.y<.36 and v.co.z>.17],context='VERTS');bm.to_mesh(me);bm.free()\n        if nm in rp:me")
WC=(.50,-.30);WR=.080;YC,ZC=.55,.035;HC=(0,.328);UV=1. if LIGHT=='uv' else 0.
def wound(m):
    t=m.node_tree;b=t.nodes['Principled BSDF'];out=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0]
    def M_(op,*a):
        n=add(t,'Math',operation=op)
        for i,v in enumerate(a):lk(t,v,n.inputs[i]) if hasattr(v,'node') else val(n,i,v)
        return n.outputs[0]
    tc=add(t,'TexCoord');s=add(t,'SeparateXYZ');lk(t,tc.outputs['Object'],s.inputs[0]);x,y,z=s.outputs
    def noise(sc,d=4,ro=.6):n=add(t,'TexNoise');val(n,'Scale',sc);val(n,'Detail',d);val(n,'Roughness',ro);lk(t,tc.outputs['Object'],n.inputs['Vector']);return M_('SUBTRACT',n.outputs[0],.5)
    smooth=lambda v,a,b_:(lambda n:([lk(t,v,n.inputs[0]),val(n,1,a),val(n,2,b_)],n.outputs[0])[1])(add(t,'MapRange',interpolation_type='SMOOTHSTEP'))
    AND=lambda *a:a[0] if len(a)==1 else M_('MULTIPLY',a[0],AND(*a[1:]));GT=lambda a,b_:M_('GREATER_THAN',a,b_);LT=lambda a,b_:M_('LESS_THAN',a,b_)
    # 机翼破口
    dx=M_('SUBTRACT',x,WC[0]);dy=M_('SUBTRACT',y,WC[1]);d=M_('SQRT',M_('ADD',M_('MULTIPLY',dx,dx),M_('MULTIPLY',dy,dy)))
    if WK=='torn':
        vo=add(t,'TexVoronoi');val(vo,'Scale',19);lk(t,tc.outputs['Object'],vo.inputs['Vector']);d1=M_('ADD',d,M_('ADD',M_('MULTIPLY',noise(9,2),.075),M_('MULTIPLY',M_('SUBTRACT',vo.outputs['Distance'],.4),.055)))
    else:d1=M_('ADD',d,M_('MULTIPLY',noise(7,1),.022))
    onw=GT(x,.24);hole=AND(LT(d1,WR),GT(z,-.026),onw)
    # 机身擦伤：入口整齐，出口外翻并拖出黑痕
    sg=1 if SD=='front' else -1;u=M_('MULTIPLY',M_('SUBTRACT',YC,y),sg);w_=M_('SUBTRACT',z,ZC);ons=AND(GT(x,.02),GT(y,.2),LT(y,.95),LT(x,.2)) # u 沿飞行物行进方向
    n1=noise(26,5,.7);uu=M_('MULTIPLY',M_('ADD',u,.0),1/.062);ww=M_('DIVIDE',w_,M_('ADD',.017,M_('MULTIPLY',smooth(u,-.08,.09),.013)));e=M_('ADD',M_('SQRT',M_('ADD',M_('MULTIPLY',uu,uu),M_('MULTIPLY',ww,ww))),M_('MULTIPLY',n1,M_('MULTIPLY',smooth(u,-.06,.06),1.1)))
    hole2=AND(LT(e,1),ons)
    sp=M_('ADD',.018,M_('MULTIPLY',smooth(u,0,.34),.030));st=noise(1,1);mp=add(t,'Mapping');val(mp,'Scale',(60,5,75));lk(t,tc.outputs['Object'],mp.inputs[0]);nn=add(t,'TexNoise');val(nn,'Scale',1);val(nn,'Detail',5);lk(t,mp.outputs[0],nn.inputs['Vector'])
    fall=M_('SUBTRACT',1,smooth(u,.10,.46));streak=AND(M_('SUBTRACT',1,smooth(M_('DIVIDE',M_('ABSOLUTE',w_),sp),.35,1.25)),smooth(u,-.02,.07),fall,smooth(nn.outputs[0],.28,.60),ons);streak=M_('MINIMUM',1,M_('MULTIPLY',streak,2.1))
    # 舱盖开孔
    hx=LT(M_('ABSOLUTE',x),.0325);hy=LT(M_('ABSOLUTE',M_('SUBTRACT',y,HC[1])),.0325);hole3=AND(hx,hy,GT(z,.085))
    H=M_('MAXIMUM',M_('MAXIMUM',hole,hole2),hole3)
    col=b.inputs['Base Color'].links[0].from_socket;ro=b.inputs['Roughness'].links[0].from_socket if b.inputs['Roughness'].links else .4
    def mix(f,c1,c2):n=add(t,'MixRGB');lk(t,f,n.inputs[0]);lk(t,c1,n.inputs[1]) if hasattr(c1,'node') else val(n,1,c1);val(n,2,(*c2,1)) if isinstance(c2,tuple) else lk(t,c2,n.inputs[2]);return n.outputs[0]
    ring=lambda a,b_:AND(M_('SUBTRACT',1,smooth(d1,WR+a,WR+b_)),onw)
    if WK=='torn':
        col=mix(M_('MULTIPLY',ring(.0,.05),.45),col,(.05,.048,.045));col=mix(ring(.003,.009),col,(.62,.63,.64));shine=ring(.003,.009);rr=.3
    else:
        col=mix(M_('MULTIPLY',ring(.03,.13),.93),col,(.018,.015,.013));col=mix(M_('MULTIPLY',ring(.022,.042),.8),col,(.085,.075,.12));col=mix(M_('MULTIPLY',ring(.012,.026),.9),col,(.34,.18,.07));col=mix(ring(.008,.014),col,(.055,.045,.04));shine=ring(.012,.022);rr=.10
    r2=AND(M_('SUBTRACT',1,smooth(e,1.0,1.28)),ons);col=mix(streak,col,(.012,.011,.011));col=mix(r2,col,(.55,.55,.56));shine=M_('MAXIMUM',shine,r2)
    lk(t,col,b.inputs['Base Color']);lk(t,mix(shine,b.inputs['Metallic'].links[0].from_socket if b.inputs['Metallic'].links else (0,0,0,1),(.95,.95,.95)),b.inputs['Metallic'])
    n=add(t,'MixRGB');lk(t,shine,n.inputs[0]);(lk(t,ro,n.inputs[1]) if hasattr(ro,'node') else val(n,1,(ro,)*3+(1,)));val(n,2,(rr,rr,rr,1));lk(t,n.outputs[0],b.inputs['Roughness'])
    if UV: # 荧光残留：只在荧光灯图层里出现
        vv=add(t,'TexVoronoi');val(vv,'Scale',150);lk(t,tc.outputs['Object'],vv.inputs['Vector']);dots=M_('SUBTRACT',1,smooth(vv.outputs['Distance'],.10,.30));cl=smooth(noise(17,6,.7),-.03,.12)
        g=M_('ADD',M_('MULTIPLY',AND(M_('SUBTRACT',1,smooth(e,1.0,2.2)),ons,cl),M_('ADD',dots,.25)),M_('ADD',AND(ring(.0,.085),dots,cl),M_('MULTIPLY',AND(ring(.0,.030),cl),.35)));val(b,'Emission Color',(.10,.62,1,1));lk(t,M_('MULTIPLY',g,9),b.inputs['Emission Strength'])
    tr=add(t,'BsdfTransparent');ms=add(t,'MixShader');src=out.inputs[0].links[0].from_socket;lk(t,H,ms.inputs[0]);lk(t,src,ms.inputs[1]);lk(t,tr.outputs[0],ms.inputs[2]);lk(t,ms.outputs[0],out.inputs[0])
_s=_s.replace('grain=(70,.03),wear=.35','grain=(70,.03),wear=0');exec(_s);WD=w;V='X';S=23;SHIP=MT((8,8,.31*S))@RT(rad(212),4,'Z');X=SHIP@Matrix.Scale(S,4)
if SITE=='wide' or LIGHT!='uv':
    pass
room(-46,46,-60,58,40,(-21,-13,9,16),(-6,17.5,20,11.5)) if LIGHT!='uv' else None
lead(SHIP,S)
G_=random.Random(4)
def lb(x,y,z,sx,sy,sz,m,rx=0,ry=0,rz=0,bev=.0015):return box(sx,sy,sz,(0,0,0),m,bev,par=X@MT((x,y,z))@RT(rz,4,'Z')@RT(ry,4,'Y')@RT(rx,4,'X'))
if LIGHT!='uv':
    # 机翼内部：肋、梁、线束、断头
    for i in range(6):
        rx_=WC[0]-.10+i*.040;hi=min(WC[1]+.10,.42-1.389*(rx_-.14)-.05);lo=WC[1]-.10;lb(rx_,(hi+lo)/2,-.012,.0045,hi-lo,.024,STEEL,ry=G_.uniform(-.12,.12))
    for j in(-.055,.035):lb(WC[0],WC[1]+j,-.012,.26,.009,.022,HULL2,rz=-.5)
    for i,m in enumerate((RED,COPPER,GOLDP,ICEP,COPPER)):
        q=[(WC[0]-.11,WC[1]+.05-i*.016,-.004),(WC[0]-.05,WC[1]+.035-i*.014,.004),(WC[0]-.012+i*.006,WC[1]+.02-i*.012,.010+i*.002)];tube([tuple(X@Vector(p_)) for p_ in q],.0026*S,m)
        if WK=='torn':a=q[-1];tube([tuple(X@Vector(a)),tuple(X@Vector((a[0]+.015,a[1]+G_.uniform(-.01,.01),a[2]+.016)))],.0012*S,COPPER)
    if WK=='torn': # 外翻的蒙皮
        for i in range(17):
            a=2*PI*i/17+G_.uniform(-.1,.1);r0=WR*.98;w=G_.uniform(.013,.022);l=G_.uniform(.014,.034);c_,s_=math.cos(a),math.sin(a);z0=.012;P=lambda r,o,z:(WC[0]+r*c_-o*s_,WC[1]+r*s_+o*c_,z);k=G_.uniform(.25,.75)
            v=[P(r0+.012,-w,z0-.002),P(r0+.012,w,z0-.002),P(r0-.004,w*.8,z0+l*.45*k),P(r0-.004,-w*.8,z0+l*.45*k),P(r0+l*.4,w*G_.uniform(-.4,.4),z0+l*k)];mesh('pt',v,[(0,1,2,3),(3,2,4)],PAINT if i%3 else STEEL,mw=X)
    # 擦伤内部与出口外翻
    sg=1 if SD=='front' else -1
    lb(.085,YC,ZC,.012,.24,.10,BLK)
    for i in range(5):lb(.098,YC-.048+i*.024,ZC,.006,.004,.05,STEEL)
    for i in range(9):
        a=-PI/2+PI*i/8;y=YC-sg*(.048+.022*math.cos(a));z=ZC+.028*math.sin(a);l=G_.uniform(.016,.032);w=.006;xo=.118-.10*abs(z-ZC)
        v=[(xo,y,z-w),(xo,y,z+w),(xo+l*.8,y-sg*l*.75,z+w*.3+.2*(z-ZC)),(xo+l*.5,y-sg*l*.5,z-w)];mesh('pt2',v,[(0,1,2,3)],STEEL,mw=X)
    # 舱盖与记录仪
    zt=.178
    for x_,y_,sx,sy in((-.0335,HC[1],.003,.07),(.0335,HC[1],.003,.07),(0,HC[1]-.0335,.07,.003),(0,HC[1]+.0335,.07,.003)):lb(x_,y_,.128,sx,sy,.085,DARK)
    lb(0,HC[1],.088,.07,.07,.004,DARK)
    for i in range(5):tube([tuple(X@Vector((-.028+i*.004,HC[1]-.030,.095))),tuple(X@Vector((-.026+i*.004,HC[1]-.022,.118+i*.003))),tuple(X@Vector((-.014,HC[1]-.012+i*.005,.128)))],.0014*S,(RED,COPPER,ICEP,GOLDP,STEEL)[i])
    ORG=surf('org',(.72,.17,.02),.38,0,grain=(200,.03),wear=.4,coat=.2);lb(.004,HC[1]+.002,0.1490,.038,.044,.030,ORG,bev=.003)
    for q in(-.013,.015):lb(.004,HC[1]+q,0.1645,.0384,.003,.0008,PAINT)
    for q in(-1,1):lb(.004+q*.012,HC[1]+.002,0.1680,.003,.003,.010,STEEL)
    lb(.004,HC[1]+.002,0.1735,.027,.004,.003,STEEL);lb(.018,HC[1]-.014,0.1652,.004,.004,.001,AMBR)
    th=(0,rad(50),rad(118))[HT];Hg=X@MT((-.036,HC[1],zt))@RT(-th,4,'Y')
    box(.072,.072,.005,(.036,0,0),P2,.0012,par=Hg);box(.060,.060,.002,(.036,0,.0035),PW,.0008,par=Hg);box(.055,.055,.003,(.036,0,-.004),DARK,.001,par=Hg)
    for q in(-.02,0,.02):box(.05,.004,.003,(.036,q,-.0065),STEEL,.0006,par=Hg)
    box(.006,.020,.004,(.064,0,.006),ORG,.001,par=Hg)
    for q in(-.022,.022):cyl(.003,.014,X@MT((-.036,HC[1]+q-.007,zt))@RT(-PI/2,4,'X'),STEEL,14)
    ringm=[lb(s_*.0395,HC[1],zt-.004,.005,.084,.006,DKS) for s_ in(-1,1)]+[lb(0,HC[1]+s_*.0395,zt-.004,.084,.005,.006,DKS) for s_ in(-1,1)]
    k={'dim':.42,'torch':.42,'wide':1}['wide' if SITE=='wide' else LIGHT]
    area((0,2,38),(8,12,4),18,14,9000*k,(.92,.96,1),spread=95);area((-20,50,26),(5,10,6),30,8,9000*k,(.85,.93,1));area((30,-40,30),(6,8,2),30,20,5000*k,(.4,.6,1))
if SITE=='wide':
    for i,p in enumerate((.12,.3,.5,.72,1)):moon(33,-36+i*17,6,p)
    ringf(8,8,29,29.6,MARK,a=rad(215),b=rad(330));ringf(8,8,31,33.4,MARK,a=rad(235),b=rad(318))
    for i in range(12):lamp(25.5,-46+i*8.5);lamp(-31.5,-46+i*8.5)
    cart(-9,-1,.5);cart(-15,20,-.8);cart(6,-24,1.9);drums(35,34);drums(-30,30,4);drums(24,-31,3);cart(33,6,2.6)
    stars();crescent((8,560,-34),24);cam((-19,-55,33),(0.5,8,6.2),23.5)
else:
    tg,of,lens,tl={'wing':((WC[0],WC[1],0),(-6.0,-9.5,10.5),36,(-9,3.5,3.2)),'side':((.115,YC-.02,ZC+.01),(-10,-8.0,3.6),31,(-5,-9,4.5)),'hatch':((0,HC[1],.15),(-3.0,-5.6,6.6),40,(3.5,-4,4.5))}[SITE]
    tg=X@Vector(tg);cam(tuple(tg+Vector(of)),tuple(tg),lens)
    if LIGHT=='torch':area(tuple(tg+Vector(tl)),tuple(tg),.5,.5,820 if SITE!='hatch' else 480,(1,.95,.86),spread=120)
if UV:
    WD.node_tree.nodes['Background'].inputs[1].default_value=0
    for m in bpy.data.materials:
        if m.name in('strip','stripw','eye','jetd','spk'):m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0
vl=sc.view_layers[0];vl.use_pass_mist=True;WD.mist_settings.start=60;WD.mist_settings.depth=260;WD.mist_settings.falloff='LINEAR'
f=sc.render.image_settings;f.file_format='OPEN_EXR_MULTILAYER';f.color_depth='16';sc.render.filepath=OUT;c.transparent_max_bounces=8;c.max_bounces=4;c.glossy_bounces=3
if BORDER:sc.render.use_border=True;sc.render.use_crop_to_border=True;sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=map(float,BORDER.split(','))
bpy.ops.render.render(write_still=True)
