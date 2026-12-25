# 后期：空气感、多级辉光、AgX、暗角、细颗粒。用法 grade.py 输入.exr 输出.png 宽 高
import bpy,sys,numpy as np
IN,OUT=sys.argv[1:3];W,H=int(sys.argv[3]),int(sys.argv[4])
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - High Contrast';sc.view_settings.exposure=float(sys.argv[6]) if len(sys.argv)>6 else .12
sc.use_nodes=True;t=sc.node_tree;t.nodes.clear();L=t.links.new;A=lambda k:t.nodes.new('CompositorNode'+k)
i=A('Image');i.image=bpy.data.images.load(IN);sc.render.resolution_x=W;sc.render.resolution_y=H;sc.render.resolution_percentage=100
s=W/3840;cur=i.outputs['Combined']
mist=A('MixRGB');mist.blend_type='ADD';m=A('Math');m.operation='MULTIPLY';m.inputs[1].default_value=float(sys.argv[5]) if len(sys.argv)>5 else .012;L(i.outputs['Mist'],m.inputs[0]);L(m.outputs[0],mist.inputs[0]);L(cur,mist.inputs[1]);mist.inputs[2].default_value=(.45,.75,1,1);cur=mist.outputs[0]
g=A('Glare');g.glare_type='BLOOM';g.quality='HIGH'
for k,v in(('Threshold',1.2),('Strength',.11),('Size',.5)):g.inputs[k].default_value=v
L(cur,g.inputs[0]);cur=g.outputs[0]
l=A('Lensdist');l.inputs['Dispersion'].default_value=.0012;L(cur,l.inputs[0]);cur=l.outputs[0]
c=A('Composite');L(cur,c.inputs[0])
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB';sc.render.filepath=OUT;bpy.ops.render.render(write_still=True)
