# 行星专用的逐像素渲染器：每个像素直接算地形、颜色、光照。比路径追踪快两个数量级，方便反复改稿
import numpy as np,math,os
from numba import njit,prange
from PIL import Image
from scipy.ndimage import gaussian_filter,zoom
Q=float(os.environ.get('Q','1'));SS=1 if Q<.6 else 2
BD=bool(os.environ.get('BOARD'))
W0,RAT=(3840,3840/1113) if BD else (2560,2.39)
if BD:SS=1
@njit(cache=True,inline='always')
def hsh(x,y,z):
    h=np.uint32(x)*np.uint32(374761393)+np.uint32(y)*np.uint32(668265263)+np.uint32(z)*np.uint32(2147483647-1274126177)
    h=(h^(h>>np.uint32(13)))*np.uint32(1274126177);h=(h^(h>>np.uint32(16)))*np.uint32(2246822519);return h^(h>>np.uint32(13))
@njit(cache=True,inline='always')
def gr(h,x,y,z):
    h=h&np.uint32(15);u=x if h<8 else y;v=y if h<4 else (x if h==12 or h==14 else z);return(u if h&1==0 else -u)+(v if h&2==0 else -v)
@njit(cache=True,fastmath=True)
def pn(x,y,z):
    X=math.floor(x);Y=math.floor(y);Z=math.floor(z);x-=X;y-=Y;z-=Z;X=int(X);Y=int(Y);Z=int(Z)
    u=x*x*x*(x*(x*6-15)+10);v=y*y*y*(y*(y*6-15)+10);w=z*z*z*(z*(z*6-15)+10);r=0.
    for i in range(2):
        for j in range(2):
            for k in range(2):r+=(u if i else 1-u)*(v if j else 1-v)*(w if k else 1-w)*gr(hsh(X+i,Y+j,Z+k),x-i,y-j,z-k)
    return r
@njit(cache=True,fastmath=True)
def fbm1(x,y,z,o,g):
    a=1.;s=0.;t=0.
    for i in range(o):s+=a*pn(x,y,z);t+=a;a*=g;x=x*2.03+17.1;y=y*2.03+3.7;z=z*2.03+9.2
    return s/t*1.0
@njit(cache=True,parallel=True,fastmath=True)
def fbm(P,sc,o,g,sx,sy,sz):
    n=P.shape[0];r=np.empty(n,np.float32)
    for i in prange(n):r[i]=fbm1(P[i,0]*sc+sx,P[i,1]*sc+sy,P[i,2]*sc+sz,o,g)
    return r
@njit(cache=True,parallel=True,fastmath=True)
def ridg(P,sc,o,g,sx,sy,sz):
    n=P.shape[0];r=np.empty(n,np.float32)
    for i in prange(n):
        x=P[i,0]*sc+sx;y=P[i,1]*sc+sy;z=P[i,2]*sc+sz;a=1.;s=0.;t=0.;w=1.
        for k in range(o):
            v=1-abs(pn(x,y,z))*1.6;v=max(v,0.);v*=v*w;w=min(max(v*1.6,0.),1.);s+=a*v;t+=a;a*=g;x=x*2.03+17.1;y=y*2.03+3.7;z=z*2.03+9.2
        r[i]=s/t
    return r
@njit(cache=True,parallel=True,fastmath=True)
def vor(P,sc,sx):
    """返回 F1、到边界距离、格子随机数 a,b"""
    n=P.shape[0];r=np.empty((n,4),np.float32)
    for i in prange(n):
        x=P[i,0]*sc+sx;y=P[i,1]*sc+sx*1.3;z=P[i,2]*sc+sx*.7;X=int(math.floor(x));Y=int(math.floor(y));Z=int(math.floor(z));b=9.;bx=by=bz=0.;hh=np.uint32(0)
        for a in range(-1,2):
            for c in range(-1,2):
                for d in range(-1,2):
                    h=hsh(X+a,Y+c,Z+d);qx=X+a+(h&np.uint32(1023))/1023.-x;qy=Y+c+((h>>np.uint32(10))&np.uint32(1023))/1023.-y;qz=Z+d+((h>>np.uint32(20))&np.uint32(1023))/1023.-z;D=qx*qx+qy*qy+qz*qz
                    if D<b:b=D;bx=qx;by=qy;bz=qz;hh=h
        e=9.
        for a in range(-2,3):
            for c in range(-2,3):
                for d in range(-2,3):
                    h=hsh(X+a,Y+c,Z+d);qx=X+a+(h&np.uint32(1023))/1023.-x;qy=Y+c+((h>>np.uint32(10))&np.uint32(1023))/1023.-y;qz=Z+d+((h>>np.uint32(20))&np.uint32(1023))/1023.-z
                    ux=qx-bx;uy=qy-by;uz=qz-bz;l=ux*ux+uy*uy+uz*uz
                    if l>1e-6:
                        l=math.sqrt(l);v=((qx+bx)*ux+(qy+by)*uy+(qz+bz)*uz)*.5/l
                        if v<e:e=v
        k=hsh(int(hh&np.uint32(65535)),7,3);r[i,0]=math.sqrt(b);r[i,1]=e;r[i,2]=(k&np.uint32(4095))/4095.;r[i,3]=((k>>np.uint32(12))&np.uint32(4095))/4095.
    return r
F=lambda P,sc,o=8,g=.55,s=(0,0,0):fbm(P,sc,o,g,*map(float,s))+.5
RG=lambda P,sc,o=8,g=.5,s=(0,0,0):ridg(P,sc,o,g,*map(float,s))
def warp(P,sc,am,o=5,s=0):return (P+am*np.stack([fbm(P,sc,o,.52,s+a,s+b,s+c) for a,b,c in((0,0,0),(31.4,7.7,2.1),(5.2,51.3,19.9))],1)).astype(np.float32)
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def ramp(x,st):
    xs=[s[0] for s in st];c=np.array([s[1] if isinstance(s[1],(tuple,list)) else (s[1],)*3 for s in st],np.float32);return np.stack([np.interp(x,xs,c[:,k]) for k in range(3)],-1).astype(np.float32)
nz=lambda v:np.asarray(v,np.float32)/np.linalg.norm(v)
def swirl(P,V):
    """V: (中心, 半径, 角度)；在球面上绕中心旋转，中心紧、外围松"""
    for c,r,a in V:
        c=nz(c);d=np.linalg.norm(P-c,axis=1);t=a*np.exp(-(d/r)**2)/(.35+d/r)*.6;k=t[:,None];co=np.cos(k);si=np.sin(k);P=P*co+np.cross(np.broadcast_to(c,P.shape),P)*si+c*(P@c)[:,None]*(1-co)
    return P.astype(np.float32)
class Cam:
    def __init__(s,cx=0,cy=0,fov=54.*(RAT/2.39),D=60.,W=W0,rat=RAT):
        if BD:cx*=.35   # 看板两侧留给读数，行星居中
        s.w=int(W*Q)*SS;s.h=round(W*Q/rat)*SS;x=((np.arange(s.w)+.5)/s.w-.5)*fov;y=-((np.arange(s.h)+.5)/s.h-.5)*fov*s.h/s.w
        X,Y=np.meshgrid(x-cx,y-cy);s.X,s.Y,s.D,s.fov=X.astype(np.float32),Y.astype(np.float32),D,fov;s.px=fov/s.w
    def hit(s,R):
        # 镜头在 (cx,-D,cy) 一侧，经过物平面 y=0 上的点；近似透视
        d=np.stack([s.X,np.full_like(s.X,s.D),s.Y],-1);o=np.array([0,-s.D,0],np.float32);l=np.linalg.norm(d,axis=-1,keepdims=True);d/=l
        b=(d@o);c=s.D**2-R*R;q=b*b-c;m=q>0;t=-b-np.sqrt(np.maximum(q,0));p=o+d*t[...,None];s.b=np.sqrt(np.maximum(s.D**2-b*b,0));s.d=d
        # 边缘像素覆盖率，用来抗锯齿
        return m,p/R,d
def shade_grad(P2,H,m,k):
    """由屏幕空间高度差求地表梯度，返回扰动后的法线（P2 单位球位置图，H 高度图，单位=半径）"""
    H=np.where(m,H,0);N=P2;dx=np.gradient(P2,axis=1);dy=np.gradient(P2,axis=0);hx=np.gradient(H,axis=1);hy=np.gradient(H,axis=0)
    r1=np.cross(dy,N);r2=np.cross(N,dx);det=(dx*r1).sum(-1);det=np.where(np.abs(det)<1e-12,1e-12,det);g=(hx[...,None]*r1+hy[...,None]*r2)/det[...,None]
    l=np.linalg.norm(g*k,axis=-1,keepdims=True);g=g*k*np.minimum(1,2.2/np.maximum(l,1e-6));n=N-g;return n/np.linalg.norm(n,axis=-1,keepdims=True)
def sky(c,neb,seed=0,amt=1.,stars=1.,band=None):
    h,w=c.X.shape;q=4;xs=c.X[::q,::q]/c.fov*2.2;ys=c.Y[::q,::q]/c.fov*2.2;P=np.stack([xs.ravel(),np.full(xs.size,seed,np.float32),ys.ravel()],1).astype(np.float32)
    a=F(warp(P,1.6,.5,5),2.3,9,.56);b=F(P,1.1,4,.5,(9,2,5));col=ramp(a,[(.40,0),(.55,neb[0]),(.68,neb[1]),(.85,neb[2])])*sm(b,.42,.72)[:,None]*amt
    if band:
        an,of,wd,st,bc=band;d=np.abs(P[:,2]*math.cos(an)-P[:,0]*math.sin(an)-of+.10*(F(P,2.2,6,.55,(4,4,1))-.5));f=np.clip(1-d/wd,0,1)**1.7;du=sm(F(warp(P,2.5,.4,6,3),3.2,10,.6),.36,.75)
        col+=(f*du*st)[:,None]*np.array(bc,np.float32)
    im=np.stack([zoom(col.reshape(*xs.shape,3)[...,k],(h/xs.shape[0],w/xs.shape[1]),order=1) for k in range(3)],-1).astype(np.float32)
    r=np.random.default_rng(int(seed*97)+3);n=int(2600*stars);x=r.random(n)*w;y=r.random(n)*h;mag=r.pareto(1.5,n)*.028+.012;mag=np.minimum(mag,2.0);t=r.random(n)
    cc=np.stack([.75+.45*t,np.full(n,.92),1.25-.5*t],1);rad=(.62+.35*np.minimum(mag,1.4))*w/2560*(1 if Q>=.6 else 1.6);rad=np.maximum(rad,.55);
    for i in range(n):
        s=rad[i];k=int(3*s)+1;X=int(x[i]);Y=int(y[i])
        if X<k or Y<k or X>=w-k-1 or Y>=h-k-1:continue
        yy,xx=np.mgrid[-k:k+1,-k:k+1];im[Y-k:Y+k+1,X-k:X+k+1]+=(np.exp(-((xx-x[i]+X)**2+(yy-y[i]+Y)**2)/(2*s*s))*mag[i])[...,None]*cc[i]
    return im
def agx(x,ev=0.,sat=1.18,power=1.18):
    """AgX 近似，与 Blender 渲染的控制室样张同一套影调"""
    M=np.array([[.842479,.0423283,.0423757],[.0784336,.878469,.0784336],[.0792237,.0791661,.879143]],np.float32);I=np.array([[1.19688,-.0528969,-.0529716],[-.0980209,1.1519,-.0980435],[-.0990297,-.0989612,1.15107]],np.float32)
    v=np.maximum(x*2**ev,0)@M;v=np.clip((np.log2(np.maximum(v,1e-10))+12.47393)/(12.47393+4.026069),0,1);v2=v*v;v4=v2*v2
    v=15.5*v4*v2-40.14*v4*v+31.96*v4-6.868*v2*v+.4298*v2+.1191*v-.00232;v=np.maximum(v,0)**power;L=(v@np.array([.2126,.7152,.0722],np.float32))[...,None];v=L+(v-L)*sat;return np.clip(v@I,0,1)
def finish(im,name,ev=0.,bloom=.12,th=.8,sat=1.18,power=1.18,vig=.18,grain=.004):
    h,w=im.shape[:2]
    if SS==2:im=im[:h//2*2,:w//2*2].reshape(h//2,2,w//2,2,3).mean((1,3))
    h,w=im.shape[:2]
    if bloom:
        q=im[:h//4*4,:w//4*4].reshape(h//4,4,w//4,4,3).mean((1,3));q=np.maximum(q-th,0);q=np.minimum(q,12);g=sum(np.stack([gaussian_filter(q[...,k],s*w/2560/4) for k in range(3)],-1)*a for s,a in((8,.5),(30,.3),(110,.2)))
        im=im.copy();G=np.stack([zoom(g[...,k],(h/g.shape[0],w/g.shape[1]),order=1) for k in range(3)],-1);im+=G*bloom*8
    y,x=np.mgrid[0:h,0:w];r=((x/w-.5)**2*1.0+(y/h-.5)**2*.8);im=im*(1-vig*2*r)[...,None]
    v=agx(im.astype(np.float32),ev,sat,power);v+=np.random.default_rng(1).normal(0,grain,(h,w,1));Image.fromarray((np.clip(v,0,1)*255+.5).astype(np.uint8)).save(('/tmp/w/f/bg-%s.png' if BD else '/tmp/w/o/%s.png')%name,compress_level=2);print(name,w,h)
def air(c,R,S,col,st=1.,th=.05,wide=1.,soft=(-.12,.55),inner=.55):
    """大气：盘面内一层薄雾，边缘外指数衰减；S 太阳方向"""
    b=c.b/R;l=np.maximum(np.linalg.norm(np.stack([c.X,c.Y],-1),axis=-1),1e-4);zz=np.sqrt(np.maximum(1-np.minimum(b,1)**2,0));N=np.stack([c.X/l*np.minimum(b,1),-zz,c.Y/l*np.minimum(b,1)],-1);s=N@S.astype(np.float32);lit=sm(s,*soft)
    a=np.where(b<1,inner*np.exp(-np.maximum(1-b,0)/(.16*wide))+.45*np.exp(-np.maximum(1-b,0)/(.030*wide)),(inner+.45)*np.exp(-np.maximum(b-1,0)/(th*.30)));return (a*lit*st)[...,None]*np.array(col,np.float32)
def ball(c,im,p,r,S,seed=1,col=(.34,.35,.37),st=3.):
    """小卫星"""
    X=(c.X-p[0])/r;Y=(c.Y-p[1])/r;d=X*X+Y*Y;ys,xs=np.where(d<1.1);a,b,e,f=ys.min(),ys.max()+1,xs.min(),xs.max()+1;X,Y=X[a:b,e:f],Y[a:b,e:f];d=X*X+Y*Y;m=d<1;P=np.stack([X,-np.sqrt(np.maximum(1-d,0)),Y],-1);V=P.reshape(-1,3).astype(np.float32)
    v=vor(V,2.4,seed*3.1);H=(F(V,2,9,.6,(seed,0,0))*.10-(1-sm(v[:,0],.18,.34))*.05).reshape(m.shape);n=shade_grad(P,H,m,1.);L=np.maximum(n@S.astype(np.float32),0)*sm(P@S.astype(np.float32),-.05,.1);al=F(V,3,8,.6,(seed,5,0)).reshape(m.shape)
    im[a:b,e:f]=np.where(m[...,None],(L*st*(.5+al))[...,None]*np.array(col,np.float32),im[a:b,e:f])
