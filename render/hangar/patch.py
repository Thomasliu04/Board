# 把局部重渲染的区域贴回整张 EXR。用法 patch.py 整图 局部 x0 y1(均为 0-1，y 自下而上) 输出
import OpenEXR,sys
F,Pz,x0,y1,O=sys.argv[1:];a=OpenEXR.File(F,separate_channels=True);b=OpenEXR.File(Pz,separate_channels=True)
for pa,pb in zip(a.parts,b.parts):
    for k,c in pa.channels.items():
        q=pb.channels[k].pixels;H,W=c.pixels.shape;h,w=q.shape;X=round(float(x0)*W);Y=H-round(float(y1)*H);c.pixels[Y:Y+h,X:X+w]=q
a.write(O)
