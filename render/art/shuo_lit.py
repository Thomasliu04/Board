# 朔：没有太阳的行星。唯一的光来自第五座灯
from lib import *
sc=setup(S=48,exp=.3);haze(sc,.8,.7,.5)
sky(((.003,.006,.014),(.010,.018,.04),(.05,.07,.12)),.4,band=((.35,.25,1),.30,.09,(.55,.68,1)),stars=.9,seed=(.3,.1,.2))
R=10;
th=np.linspace(0,1.45,1000)[:,None];ph=np.linspace(0,2*math.pi,1800)[None]   # 只建朝向相机的球冠
ax=np.array(Vector((-.1,-.97,.24)).normalized());e1=np.cross(ax,[0,0,1]);e1/=np.linalg.norm(e1);e2=np.cross(e1,ax)
P=grid(R*(np.cos(th)[...,None]*ax+(np.sin(th)*np.cos(ph))[...,None]*e1+(np.sin(th)*np.sin(ph))[...,None]*e2))
m,n=mat('p');P.data.materials.append(m);m.displacement_method='BOTH'
g=n.a('TexCoord').outputs['Object'];g=n.v('SCALE',g,scale=.1);w=n.warp(g,3,.12)
ridge=n.m('SUBTRACT',1,n.m('ABSOLUTE',n.m('MULTIPLY_ADD',n.noise(w,5.5,12,.56,.5),2,-1)))
ridge=n.m('POWER',ridge,3.2)
cr=n.vor(n.warp(g,9,.03),7);cr=n.ramp(cr,[(0,.12),(.20,.16),(.27,.62),(.34,.42),(.6,.42)])
fine=n.noise(g,60,10,.62)
H=n.m('ADD',n.m('ADD',n.m('MULTIPLY',ridge,.13),n.m('MULTIPLY',cr,.10)),n.m('MULTIPLY',fine,.03))
dp=n.a('Displacement',i_Midlevel=.2,i_Scale=1.0);n.l(H,dp.inputs[0])
b=n.a('BsdfPrincipled',i_Roughness=.8);n.l(n.ramp(n.noise(w,8,10,.6),[(.35,.10,.11,.13),(.5,.20,.21,.23),(.68,.42,.43,.46)]),b.inputs['Base Color']);n.out(b.outputs[0],None,dp.outputs[0])
# 灯的位置（球面朝相机偏左上）
L=Vector((-.36,-.80,.48)).normalized();T=L.cross(Vector((0,0,1))).normalized();B=L.cross(T)
point(L*(R+.62),30,(1,.56,.24),.03)
lm=pbr('lamp',(0,0,0),em=(1,.72,.42),es=260);o=ball(.032,L*(R+.62),32,False);o.data.materials.append(lm)
rm=pbr('tw',(.03,.03,.034),.4,.8)      # 三道缺口圆环围着灯，与“筑灯者的灯”同一标志；不用塔杆，远看会像圆点加尾巴
q=(Vector((-4.5,-30,8.5))-L*R).normalized().to_track_quat('Z','Y')
for k,(rr,g0) in enumerate(((.17,40),(.29,165),(.42,285))):
    cu=bpy.data.curves.new('ring','CURVE');cu.dimensions='3D';cu.bevel_depth=.017+.003*k;cu.bevel_resolution=3;sp=cu.splines.new('POLY');sp.points.add(95)
    for i,p in enumerate(sp.points):
        a=math.radians(g0+25+310*i/95);v=L*(R+.62)+q@Vector((rr*math.cos(a),rr*math.sin(a),0));p.co=(*v,1)
    o=bpy.data.objects.new('ring',cu);sc.collection.objects.link(o);cu.materials.append(rm);o.visible_shadow=False
# 小城：灯座旁一小片暖光
random.seed(5);cm=pbr('city',(0,0,0),em=(1,.74,.45),es=16)
C=[]
for i in range(170):
    a=random.gauss(2.3,.5);r=.35+abs(random.gauss(0,.55));C.append((L+(T*math.cos(a)+B*math.sin(a))*r/R).normalized()*(R+.13))
cubes(C,[random.uniform(.010,.020) for _ in C],cm)
sun((.86,-.20,.46),3.0,(.62,.80,1),.03)   # 极弱的星光
cam((-4.5,-30,8.5),(1.0 if BD else 3.6,0,1.2),40)
if os.environ.get('PATCH'):       # 只重渲染灯附近
    r=sc.render;r.use_border=True;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=380/2560,980/2560,1-560/1071,1-160/1071
sc.render.resolution_x=int(3840*Q);sc.render.resolution_y=int(1113*Q);render(sc,'shuo-lit')
