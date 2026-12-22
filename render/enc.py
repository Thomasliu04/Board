# 把 room.py layers 的 EXR 编码成网页底图：y=(x/(1+x))^(1/2.2)
import bpy,sys,numpy as np
from PIL import Image
D,O=sys.argv[1:3]
for g in('scr','mon','cool','warm'):
    i=bpy.data.images.load(f'{D}/{g}0001.exr');w,h=i.size;p=np.empty(w*h*4,np.float32);i.pixels.foreach_get(p);p=np.maximum(p.reshape(h,w,4)[::-1,:,:3],0)
    print(g,p.mean((0,1)),p.max());y=(p/(1+p))**(1/2.2);y=y*255+np.random.rand(h,w,1);Image.fromarray(np.clip(y,0,255).astype(np.uint8)).save(f'{O}/plate-{g}.jpg',quality=90,subsampling=0)
m=Image.open(f'{D}/mask.png').convert('RGB');a=np.asarray(m).astype(int);a[...,2]=0;a=np.where(a<10,0,np.where(a>238,255,(a+8)//17*17)).astype(np.uint8);Image.fromarray(a).save(f'{O}/mask.png',optimize=True)
