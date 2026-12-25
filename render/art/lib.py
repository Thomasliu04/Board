# 公共部分：节点小工具、星空、太阳、大气壳、相机、渲染设置
import bpy,math,sys,random
from mathutils import Vector,Euler
import os
Q=float(os.environ.get('Q','1'))      # 预览倍率：Q=.35 出小图
BD=bool(os.environ.get('BOARD'))
def setup(W=2560,ratio=2.39,S=24,look='AgX - Medium High Contrast',exp=0):
    if BD:W,ratio=2880,3840/1113
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene;sc.render.engine='CYCLES';c=sc.cycles;c.samples=max(4,int(S*float(os.environ.get('SM','1'))));c.use_denoising=True;c.device='CPU'
    c.max_bounces=6;c.transparent_max_bounces=16;c.use_adaptive_sampling=True;c.adaptive_threshold=.02
    sc.render.resolution_x=int(W*Q);sc.render.resolution_y=int(W*Q/ratio);sc.render.resolution_percentage=100
    sc.view_settings.view_transform='AgX';sc.view_settings.look=look;sc.view_settings.exposure=exp
    return sc
class N:
    def __init__(s,t):s.t=t
    def a(s,k,**p):
        n=s.t.nodes.new('ShaderNode'+k)
        for q,v in p.items():
            if q.startswith('i_'):
                i=q[2:];n.inputs[int(i) if i.isdigit() else i.replace('_',' ')].default_value=v
            else:setattr(n,q,v)
        return n
    def l(s,a,b):s.t.links.new(a,b)
    def ramp(s,src,st,mode='LINEAR'):
        n=s.a('ValToRGB');n.color_ramp.interpolation=mode;e=n.color_ramp.elements
        while len(e)>1:e.remove(e[0])
        e[0].position=st[0][0];e[0].color=h(*st[0][1:]) if len(st[0])==4 else h(st[0][1],st[0][1],st[0][1])
        for q in st[1:]:x=e.new(q[0]);x.color=h(*q[1:]) if len(q)==4 else h(q[1],q[1],q[1])
        s.l(src,n.inputs[0]);return n.outputs[0]
    def m(s,op,a,b=None,c=None,clamp=False):
        n=s.a('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is None:continue
            if isinstance(v,(int,float)):n.inputs[i].default_value=v
            else:s.l(v,n.inputs[i])
        return n.outputs[0]
    def v(s,op,a,b=None,c=None,scale=None):
        n=s.a('VectorMath',operation=op)
        for i,v in enumerate((a,b,c)):
            if v is None:continue
            if isinstance(v,(tuple,list)):n.inputs[i].default_value=v
            else:s.l(v,n.inputs[i])
        if scale is not None:
            if isinstance(scale,(int,float)):n.inputs['Scale'].default_value=scale
            else:s.l(scale,n.inputs['Scale'])
        return n.outputs['Value'] if op in('DISTANCE','LENGTH','DOT_PRODUCT') else n.outputs[0]
    def noise(s,vec,sc,det=8,ro=.55,di=0,out=0):
        n=s.a('TexNoise',i_Scale=sc,i_Detail=det,i_Roughness=ro,i_Distortion=di)
        if vec is not None:s.l(vec,n.inputs['Vector'])
        return n.outputs[out]
    def vor(s,vec,sc,feature='F1',out='Distance',rnd=1):
        n=s.a('TexVoronoi',feature=feature,i_Scale=sc,i_Randomness=rnd);s.l(vec,n.inputs['Vector']);return n.outputs[out]
    def mix(s,f,a,b,mode='MIX'):
        n=s.a('MixRGB',blend_type=mode)
        for i,v in enumerate((f,a,b)):
            if isinstance(v,(int,float)):n.inputs[i].default_value=v if i==0 else h(v,v,v)
            elif isinstance(v,(tuple,list)):n.inputs[i].default_value=h(*v)
            else:s.l(v,n.inputs[i])
        return n.outputs[0]
    def warp(s,vec,sc,am,det=6):
        c=s.noise(vec,sc,det,.55,0,1);return s.v('MULTIPLY_ADD',s.v('SUBTRACT',c,(.5,.5,.5)),(am,)*3,vec)
    def out(s,sh,vol=None,disp=None):
        o=s.a('OutputMaterial')
        if sh:s.l(sh,o.inputs[0])
        if vol:s.l(vol,o.inputs[1])
        if disp:s.l(disp,o.inputs[2])
def h(r,g,b,a=1):return(r,g,b,a)
def mat(nm):
    m=bpy.data.materials.new(nm);m.use_nodes=True;m.node_tree.nodes.clear();return m,N(m.node_tree)
def pbr(nm,col,ro=.5,me=0,em=None,es=0,bump=0,bs=8):
    m,n=mat(nm);b=n.a('BsdfPrincipled',i_Roughness=ro,i_Metallic=me);b.inputs['Base Color'].default_value=h(*col)
    if em:b.inputs['Emission Color'].default_value=h(*em);b.inputs['Emission Strength'].default_value=es
    if bump:
        t=n.a('TexCoord').outputs['Object'];x=n.noise(t,bs,10,.65);bp=n.a('Bump',i_Strength=bump,i_Distance=.1);n.l(x,bp.inputs['Height']);n.l(bp.outputs[0],b.inputs['Normal'])
        n.l(n.ramp(x,[(.3,*[c*.55 for c in col]),(.7,*[min(1,c*1.35) for c in col])]),b.inputs['Base Color'])
        n.l(n.ramp(x,[(.3,min(1,ro*1.25)),(.7,ro*.7)]),b.inputs['Roughness'])
    n.out(b.outputs[0]);return m
def sky(neb=((.004,.016,.04),(.02,.075,.15),(.12,.22,.34)),amt=1,band=None,stars=1,seed=(0,0,0),light=0):
    sc=bpy.context.scene;w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes.clear();n=N(w.node_tree)
    g=n.v('ADD',n.a('TexCoord').outputs['Generated'],seed)
    a=n.noise(g,5.5,12,.62,.9);b=n.noise(g,2.3,6,.55,.4)
    c=n.mix(1,n.ramp(a,[(.38,0),(.55,*neb[0]),(.68,*neb[1]),(.82,*neb[2])]),n.ramp(b,[(.40,0),(.62,1)]),'MULTIPLY')
    c=n.v('SCALE',c,scale=amt)
    if band:   # 银河：绕某条轴的亮带
        ax,wd,st,col=band;L=Vector(ax).normalized()
        d=n.m('ABSOLUTE',n.v('DOT_PRODUCT',n.v('NORMALIZE',n.warp(n.a('TexCoord').outputs['Generated'],2.5,.16,8)),tuple(L)))
        f=n.m('POWER',n.m('SUBTRACT',1,n.m('DIVIDE',d,wd),clamp=True),1.6)
        du=n.ramp(n.noise(g,7,14,.66,1.2),[(.40,.04),(.52,.45),(.72,1.5)])
        c=n.v('ADD',c,n.v('SCALE',n.mix(1,du,col,'MULTIPLY'),scale=n.m('MULTIPLY',f,st)))
    for s_,th,col in((330,.045,(5,6,8)),(130,.026,(16,14,11)),(620,.07,(1.1,1.3,1.7))):
        v=n.a('TexVoronoi',i_Scale=s_);n.l(g,v.inputs['Vector']);r=n.ramp(v.outputs[0],[(0,1),(th,0)])
        k=n.a('SeparateColor');n.l(v.outputs['Color'],k.inputs[0])
        c=n.v('ADD',c,n.v('SCALE',n.mix(1,n.v('SCALE',r,scale=n.m('POWER',k.outputs[0],5)),col,'MULTIPLY'),scale=stars))
    bg=n.a('Background');n.l(c,bg.inputs[0]);cr=n.a('LightPath').outputs['Is Camera Ray']
    n.l(n.m('MAXIMUM',cr,light) if light else cr,bg.inputs[1]);o=n.a('OutputWorld');n.l(bg.outputs[0],o.inputs[0]);sc.world.cycles.sampling_method='MANUAL';sc.world.cycles.sample_map_resolution=256
    return n
def sun(d,e=5,col=(1,.93,.84),ang=.01):
    d=Vector(d).normalized();l=bpy.data.lights.new('s','SUN');l.energy=e;l.angle=ang;l.color=col;o=bpy.data.objects.new('s',l);bpy.context.scene.collection.objects.link(o)
    o.rotation_euler=d.to_track_quat('Z','Y').to_euler();return o
def point(p,e,col=(1,.7,.4),r=.05):
    l=bpy.data.lights.new('p','POINT');l.energy=e;l.color=col;l.shadow_soft_size=r;o=bpy.data.objects.new('p',l);bpy.context.scene.collection.objects.link(o);o.location=p;return o
def ball(r,loc=(0,0,0),seg=512,shadow=True):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=seg,ring_count=seg//2,location=loc);o=bpy.context.object;bpy.ops.object.shade_smooth();o.visible_shadow=shadow;return o
def air(R,S,col,st=1.5,thick=1.055,wide=1,soft=(0,.12,.45,.9)):
    """大气边缘光；S 太阳方向；R 行星半径"""
    A=ball(R*thick,shadow=False);A.visible_diffuse=A.visible_glossy=False;m,n=mat('air');A.data.materials.append(m);ge=n.a('NewGeometry')
    d=n.v('DOT_PRODUCT',ge.outputs['Normal'],tuple(Vector(S).normalized()))
    lit=n.ramp(d,[(soft[0],0),(soft[1],.06),(soft[2],.6),(soft[3],1)])
    # 视线到球心的最近距离 b（以壳半径为 1）= sqrt(1-cos^2)
    co=n.m('ABSOLUTE',n.v('DOT_PRODUCT',ge.outputs['Normal'],ge.outputs['Incoming']));b=n.m('SQRT',n.m('SUBTRACT',1,n.m('MULTIPLY',co,co)))
    e=1/thick
    rim=n.ramp(b,[(e-.42*wide,0),(e-.12*wide,.10),(e-.004,.55),(e+.001,.62),(e+(1-e)*.3,.2),(e+(1-e)*.65,.04),(1,0)])
    em=n.a('Emission');em.inputs[0].default_value=h(*col);n.l(n.m('MULTIPLY',n.mix(1,lit,rim,'MULTIPLY'),st),em.inputs[1])
    tr=n.a('BsdfTransparent');bf=n.a('MixShader');n.l(ge.outputs['Backfacing'],bf.inputs[0]);n.l(em.outputs[0],bf.inputs[1])
    ad=n.a('AddShader');n.l(bf.outputs[0],ad.inputs[0]);n.l(tr.outputs[0],ad.inputs[1]);n.out(ad.outputs[0]);return A
def cam(loc,tgt,lens=40,shift=(0,0),dof=None,fstop=2.8):
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);sc=bpy.context.scene;sc.collection.objects.link(o);sc.camera=o;o.location=loc;c.lens=lens*(2.39*1113/3840 if BD else 1);c.shift_x,c.shift_y=shift;c.clip_end=1e5
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if dof:c.dof.use_dof=True;c.dof.focus_distance=dof;c.dof.aperture_fstop=fstop
    return o
def haze(sc,th=1.0,size=.6,st=.35):
    """合成器辉光"""
    sc.use_nodes=True;t=sc.node_tree;t.nodes.clear();r=t.nodes.new('CompositorNodeRLayers');g=t.nodes.new('CompositorNodeGlare');o=t.nodes.new('CompositorNodeComposite')
    g.glare_type='BLOOM'
    for k,v in(('Threshold',th),('Size',size),('Strength',st)):
        if k in g.inputs:g.inputs[k].default_value=v
    t.links.new(r.outputs[0],g.inputs[0]);t.links.new(g.outputs[0],o.inputs[0])
def render(sc,name):
    sc.render.filepath=('/tmp/w/f/bg-%s.png' if BD else '/tmp/w/o/%s.png')%name;sc.render.image_settings.compression=15;bpy.ops.render.render(write_still=True)

import numpy as np
def mesh(nm,V,F,m=None,smooth=False):
    """一次性建网格；F 为 (n,k) 数组"""
    V=np.asarray(V,np.float32);F=np.asarray(F,np.int32);k=F.shape[1];me=bpy.data.meshes.new(nm)
    me.vertices.add(len(V));me.vertices.foreach_set('co',V.ravel());me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.ravel())
    me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(0,F.size,k,dtype=np.int32));me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth',np.full(len(F),smooth))   # 新网格默认平滑，盒子要显式关掉
    o=bpy.data.objects.new(nm,me);bpy.context.scene.collection.objects.link(o)
    if m:me.materials.append(m)
    return o
def grid(P,nm='g',m=None):
    a,b=P.shape[:2];i=np.arange(a*b).reshape(a,b);F=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4);return mesh(nm,P.reshape(-1,3),F,m,True)
def cubes(C,S,m=None,nm='c',R=None):
    """许多盒子合成一个网格；C 中心 (n,3)，S 尺寸 (n,3)，R 可选 (n,3,3)"""
    C=np.asarray(C,float);S=np.asarray(S,float)
    if S.ndim==1:S=np.repeat(S[:,None],3,1)
    u=np.array([[x,y,z] for x in(-.5,.5) for y in(-.5,.5) for z in(-.5,.5)]);p=u[None]*S[:,None]
    if R is not None:p=np.einsum('nij,nkj->nki',R,p)
    f=np.array([[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]);return mesh(nm,(p+C[:,None]).reshape(-1,3),(f[None]+np.arange(len(C))[:,None,None]*8).reshape(-1,4),m)
