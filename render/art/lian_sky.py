# 涟的夜海：游戏里作远景，前面的海面由 lian.js 实时画。取自 chao.py，去掉水山和无人机
from lib import *
from pn import fbm,ridg
sc=setup(S=28,exp=.25);haze(sc,.8,.65,.4);sc.cycles.max_bounces=5
# 天空：低处一线冷光，两颗月亮
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes.clear();n=N(w.node_tree)
g=n.a('TexCoord').outputs['Generated'];sx=n.a('SeparateXYZ');n.l(g,sx.inputs[0]);z=sx.outputs[2]
base=n.ramp(z,[(0,.050,.085,.110),(.035,.030,.056,.080),(.12,.010,.021,.036),(.45,.003,.006,.012)])
m=n.a('Mapping');m.inputs['Scale'].default_value=(1,1,5);n.l(g,m.inputs[0]);cl=n.noise(n.warp(m.outputs[0],2,.5),2.2,12,.6,.4)
base=n.mix(n.m('MULTIPLY',n.ramp(cl,[(.42,0),(.7,1)]),.55),base,(.055,.085,.11))
# 地平线上偏左的亮处：月亮刚落
d=n.v('DISTANCE',g,tuple(Vector((-.13,1,.05)).normalized()));base=n.v('ADD',base,n.v('SCALE',n.ramp(d,[(0,.34,.39,.42),(.045,.13,.17,.20),(.16,.035,.05,.065),(.5,0,0,0)]),scale=1.0))
bg=n.a('Background');n.l(base,bg.inputs[0]);bg.inputs[1].default_value=.85;o=n.a('OutputWorld');n.l(bg.outputs[0],o.inputs[0])
# 海面：极坐标网格，近密远疏
r=6*np.power(5000/6,np.linspace(0,1,1500))[:,None];a=np.linspace(math.radians(38),math.radians(142),1700)[None]
X=r*np.cos(a);Y=r*np.sin(a);sh=X.shape;P=np.stack([X.ravel(),Y.ravel(),np.zeros(X.size)],1).astype(np.float32)
C=np.array([26,250.]);d=np.hypot(X-C[0],(Y-C[1])*.86)
hill=0*d
rg=0*d
def nn(sc_,o_,g_,s=0,ax=(1,1,1)):return fbm(P*np.array(ax,np.float32),sc_,o_,g_,s,0.,0.).reshape(sh)
flow=1
k=np.clip(1-r/1500,.0,1)
Z=hill+rg+flow*k*(nn(.018,3,.5,3,(1,1.8,1))*7+nn(.07,4,.5,9,(1,1.7,1))*2.3+nn(.30,5,.52,5,(1,1.6,1))*.62)+k*nn(1.4,3,.5,2)*.07
O=grid(np.stack([X,Y,Z],-1),'sea')
m,n=mat('w');O.data.materials.append(m);t=n.a('NewGeometry').outputs['Position']
b=n.a('BsdfPrincipled',i_Roughness=.10);b.inputs['IOR'].default_value=1.33;b.inputs['Base Color'].default_value=h(.003,.018,.026)
nm=n.noise(t,.9,8,.62);bp=n.a('Bump',i_Strength=.22,i_Distance=.5);n.l(nm,bp.inputs['Height']);n.l(bp.outputs[0],b.inputs['Normal'])
n.out(b.outputs[0])
cam((-4,0,15),(16,250,4.5),30)
render(sc,'lian-sky')
