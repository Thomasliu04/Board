# 涟海底的灯：三道缺口圆环，环心亮着。透明底，游戏里可以被拖动
from lib import *
sc=setup(W=1200,ratio=1,S=48,exp=.1);sc.render.film_transparent=True;sc.cycles.max_bounces=4
wo=bpy.data.worlds.new('w');sc.world=wo;wo.use_nodes=True;b=wo.node_tree.nodes['Background'];b.inputs[0].default_value=h(.02,.12,.15);b.inputs[1].default_value=.35
m,n=mat('stone');t=n.a('TexCoord').outputs['Object'];x=n.noise(t,.10,13,.66);y=n.vor(n.warp(t,.05,2.),.09,'DISTANCE_TO_EDGE');b=n.a('BsdfPrincipled',i_Metallic=.35);seam=n.ramp(y,[(0,1),(.02,0)])
n.l(n.mix(n.m('MULTIPLY',seam,.6),n.ramp(x,[(.34,.045,.055,.055),(.52,.13,.14,.13),(.70,.30,.28,.22)]),(.01,.01,.012)),b.inputs['Base Color']);b.inputs['Roughness'].default_value=.5
bp=n.a('Bump',i_Strength=.7,i_Distance=1.6);n.l(n.m('SUBTRACT',x,n.m('MULTIPLY',seam,.35)),bp.inputs['Height']);n.l(bp.outputs[0],b.inputs['Normal']);n.out(b.outputs[0]);ST=m
C=Vector((0,0,0));AX=Vector((.42,-.90,.12)).normalized();U=AX.cross(Vector((0,0,1))).normalized();W_=U.cross(AX)
def ring(R,th,dp,off,gap,ga):
    prof=[(-th*.5,-dp*.5),(-th*.5,dp*.5),(-th*.18,dp*.5),(-th*.10,dp*.36),(th*.10,dp*.36),(th*.18,dp*.5),(th*.5,dp*.42),(th*.5,-dp*.42),(th*.18,-dp*.5),(th*.10,-dp*.36),(-th*.10,-dp*.36),(-th*.18,-dp*.5)]
    A=np.linspace(ga+gap/2,ga+2*math.pi-gap/2,220);K=len(prof);c=C+AX*off;V=[c+(U*math.cos(q)+W_*math.sin(q))*(R+p)+AX*d for q in A for p,d in prof]
    mesh('r',V,[(i*K+k,i*K+(k+1)%K,(i+1)*K+(k+1)%K,(i+1)*K+k) for i in range(len(A)-1) for k in range(K)],ST);bm=[]
    for e in(0,len(A)-1):bm+=[tuple(e*K+q for q in(0,1,2,11)),tuple(e*K+q for q in(3,4,9,10)),tuple(e*K+q for q in(5,6,7,8))]
    mesh('cap',V,bm,ST)
g=math.radians(58);ring(104,17,30,0,.62,g);ring(70,11,22,20,.62,g);ring(43,7.5,16,36,.62,g)
M=np.array([AX[:],U[:],W_[:]]).T;P_=[];S_=[]
for sd in(-1,1):
    for k in range(5):P_.append(np.array(AX)*(-8+k*3.2)+np.array(U)*sd*(6.4+k*1.5));S_.append((7,3.0,58-k*9))
P_.append(-np.array(AX)*14);S_.append((6,22,92));cubes(P_,S_,ST,'core',np.repeat(M[None],len(P_),0))
cubes([np.array(AX)*-6],[(2,8,48)],pbr('em',(0,0,0),em=(1,.66,.34),es=14),'slit',M[None])
point(AX*26,2.6e5,(1,.60,.28),9);point(AX*150+Vector((0,0,20)),1.6e5,(1,.70,.42),20);sun((-.4,-.2,1),.9,(.35,.9,1),.5)
o=cam(AX*40+Vector((-150,-560,90)),(0,0,0),1);o.data.lens=18/math.tan(math.radians(12.6))
render(sc,'lian-lamp')
