# 涟的海底：左边是深处，灯沉在那里；右边是浅海的台地。灯体另画一张透明图，这里只画它照亮的地方。
# LAMP=deep 或 shoal，决定暖光在哪里
from lib import *
from pn import fbm,ridg
AT=os.environ.get('LAMP','deep');sc=setup(S=36,exp=.1);haze(sc,.8,.7,.3);sc.cycles.max_bounces=3
X,Y=np.meshgrid(np.linspace(-330,330,1700),np.concatenate([np.linspace(-190,60,640),np.linspace(61,900,420)]));sh=X.shape;P=np.stack([X.ravel(),Y.ravel(),0*X.ravel()],1).astype(np.float32)
F=lambda s,o,k=0.,g=.5:fbm(P,s,o,g,k,0.,0.).reshape(sh);sm=lambda a,b,x:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
wob=F(.02,4,7.)*22;shelf=sm(2,24,X+wob+Y*.05)
Z=2.2+shelf*(10.5+F(.03,4,2.)*3)-sm(-70,-130,X)*6+F(.035,6,1.)*3.2+F(.28,6,5.,.6)*1.0
Z+=ridg(P,.010,8,.5,2.,0.,0.).reshape(sh)*(6*shelf*(1-shelf)*4)                     # 台地边缘是断崖
far=sm(70,420,Y);Z+=ridg(P,.0060,8,.5,9.,0.,0.).reshape(sh)*92*far-far*10
Z-=sm(-40,-190,Y)*14                                                                   # 近处压低，不挡灯
O=grid(np.stack([X,Y,Z],-1),'bed');m,n=mat('bed');O.data.materials.append(m)
ge=n.a('NewGeometry');t=ge.outputs['Position'];b=n.a('BsdfPrincipled',i_Roughness=.85);x=n.noise(t,.16,12,.66)
n.l(n.ramp(x,[(.34,.055,.07,.07),(.52,.16,.18,.16),(.7,.34,.34,.28)]),b.inputs['Base Color']);bp=n.a('Bump',i_Strength=.75,i_Distance=.7);n.l(n.noise(t,1.0,10,.66),bp.inputs['Height']);n.l(bp.outputs[0],b.inputs['Normal'])
# 水面漏下来的光网，越深越弱
sx=n.a('SeparateXYZ');n.l(t,sx.inputs[0]);nz=n.a('SeparateXYZ');n.l(ge.outputs['Normal'],nz.inputs[0]);cs=n.vor(n.warp(t,.12,3.),.17,'SMOOTH_F1');ca=n.m('MULTIPLY',n.ramp(cs,[(.45,0),(.62,.35),(.85,1)]),n.ramp(n.m('DIVIDE',sx.outputs[2],24),[(.1,.05),(.5,.5),(1,1)]))
b.inputs['Emission Color'].default_value=h(.05,.30,.32);n.l(n.m('MULTIPLY',n.m('MULTIPLY',ca,n.m('MAXIMUM',nz.outputs[2],0)),.22),b.inputs['Emission Strength'])
# 水：按距离雾化，雾色上亮下暗，带几道斜光
w=n.a('TexCoord').outputs['Window'];wx=n.a('SeparateXYZ');n.l(w,wx.inputs[0]);mp=n.a('Mapping');mp.inputs['Scale'].default_value=(9,.45,1);mp.inputs['Rotation'].default_value=(0,0,.10);n.l(w,mp.inputs[0])
ray=n.ramp(n.noise(mp.outputs[0],1.6,3,.5),[(.30,.80),(.70,1.28)]);base=n.ramp(wx.outputs[1],[(0,.0010,.0050,.0085),(.30,.0025,.016,.023),(.62,.007,.050,.062),(1,.016,.105,.120)])
wa=n.mix(n.ramp(wx.outputs[1],[(.2,0),(.9,1)]),(1,1,1),ray);fog=n.mix(1,base,wa,'MULTIPLY');em=n.a('Emission');n.l(fog,em.inputs[0]);em.inputs[1].default_value=1.0
f=n.m('SUBTRACT',1,n.m('EXPONENT',n.m('MULTIPLY',n.m('MAXIMUM',n.m('SUBTRACT',n.a('CameraData').outputs['View Distance'],225),0),-.0052)));q=n.a('MixShader');n.l(f,q.inputs[0]);n.l(b.outputs[0],q.inputs[1]);n.l(em.outputs[0],q.inputs[2]);n.out(q.outputs[0])
wo=bpy.data.worlds.new('w');sc.world=wo;wo.use_nodes=True;wo.node_tree.nodes.clear();k=N(wo.node_tree);bg=k.a('Background');bg.inputs[0].default_value=h(.02,.16,.19);bg.inputs[1].default_value=.12;ow=k.a('OutputWorld');k.l(bg.outputs[0],ow.inputs[0])
W=grid(np.array([[[-900,905,-60],[-900,905,400]],[[900,905,-60],[900,905,400]]],float),'back');m2,n=mat('wat');W.data.materials.append(m2)
w=n.a('TexCoord').outputs['Window'];wx=n.a('SeparateXYZ');n.l(w,wx.inputs[0]);mp=n.a('Mapping');mp.inputs['Scale'].default_value=(9,.45,1);mp.inputs['Rotation'].default_value=(0,0,.10);n.l(w,mp.inputs[0]);ray=n.ramp(n.noise(mp.outputs[0],1.6,3,.5),[(.30,.80),(.70,1.28)]);base=n.ramp(wx.outputs[1],[(0,.0010,.0050,.0085),(.30,.0025,.016,.023),(.62,.007,.050,.062),(1,.016,.105,.120)]);em=n.a('Emission');n.l(n.mix(1,base,n.mix(n.ramp(wx.outputs[1],[(.2,0),(.9,1)]),(1,1,1),ray),'MULTIPLY'),em.inputs[0]);n.out(em.outputs[0])
sun((.25,-.35,1),.55,(.25,.85,.95),.6)
L=(-30.5,-3,9.5) if AT=='deep' else (35,-3,20.5)
point(L,14000,(1,.60,.28),1.6);point((L[0],L[1]-16,L[2]+4),2600,(1,.62,.32),3)
# 灯座旁的断块
random.seed(5);C_=[];S_=[];R_=[]
for i in range(46):
    x_=-30+random.gauss(0,9);y_=random.gauss(2,7);i0=np.argmin(np.abs(X[0]-x_));j0=np.argmin(np.abs(Y[:,0]-y_));s=min(3.2,random.paretovariate(1.6)*.5);C_.append((x_,y_,Z[j0,i0]+s*.15));S_.append((s*random.uniform(.6,2),s,s*random.uniform(.5,1.2)));R_.append(np.array(Euler([random.gauss(0,.3),random.gauss(0,.3),random.uniform(0,6)]).to_matrix()))
cubes(C_,S_,m,'deb',np.array(R_))
o=cam((0,-300,22),(0,0,22),1);o.data.sensor_width=36;o.data.lens=18/math.tan(math.radians(20))
m3,n=mat('halo');ge=n.a('NewGeometry');r=n.v('DISTANCE',ge.outputs['Position'],(L[0],14,L[2]));em=n.a('Emission');em.inputs[0].default_value=h(1,.58,.26);n.l(n.m('MULTIPLY',n.m('POWER',n.ramp(n.m('DIVIDE',r,46),[(0,1),(.25,.42),(.6,.10),(1,0)]),1.4),.34),em.inputs[1]);ad=n.a('AddShader');tr=n.a('BsdfTransparent');n.l(em.outputs[0],ad.inputs[0]);n.l(tr.outputs[0],ad.inputs[1]);n.out(ad.outputs[0])
H=grid(np.array([[[L[0]-60,14,L[2]-60],[L[0]-60,14,L[2]+60]],[[L[0]+60,14,L[2]-60],[L[0]+60,14,L[2]+60]]],float),'halo');H.data.materials.append(m3);H.visible_diffuse=H.visible_shadow=False
render(sc,'lian-'+AT)
