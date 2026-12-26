import cv2,torch,time; from core import *
torch.set_default_dtype(torch.float64);torch.set_num_threads(6);t0=time.time()
def rm(im,x,y,mode):
    n=len(x);k=16384;r=-(-n//k);px=np.zeros((r,k),np.float32)-9;py=px.copy();px.ravel()[:n]=x;py.ravel()[:n]=y;return cv2.remap(im,px,py,mode).reshape((r*k,)+im.shape[2:])[:n]
SC='out/'
f=np.load('fit.npz');C=np.load('corr.npz');T=f['T'];X=np.load('refined.npz')['X'].copy();used=f['used'];_,VT,_,_,_,_=build();TU=C['TU'];Nv=len(X)
fr=[(('v1','v2')[v],int(k),float(y),float(p),int(v)) for k,v,y,p in zip(f['fid'],f['vid'],f['yaw'],f['pit'])]+[('v1',int(k),float(y),float(p),0) for k,y,p in zip(f['ks'],f['yaw2'],f['pit2'])]
fr=[a for a in fr if a[0]=='v1' or a[1]<56 or a[1]>212]
from concurrent.futures import ThreadPoolExecutor;pool=ThreadPoolExecutor(6)
IM=[cv2.imread(f'{a}/{k:04d}.png') for a,k,*_ in fr];n=len(fr);vid=np.array([a[4] for a in fr])
def mask(im,v):
    if v==0:
        d=np.abs(im.astype(int)-np.array([30,32,32])).max(2);m=(d>14).astype(np.uint8);m[:,328:]=0
    else:
        d=im.astype(int);m=((d.max(2)-d.min(2)>14)|(d.max(2)>75)).astype(np.uint8);m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((15,15)))
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3)));c,l,s,_=cv2.connectedComponentsWithStats(m);return cv2.erode((l==1+np.argmax(s[1:,4])).astype(np.uint8),np.ones((3,3)))
MK=[mask(i,v) for i,v in zip(IM,vid)]
# head uv window
hv=X[T].mean(1)[:,1]>6.9;u=VT[TU[hv]].reshape(-1,2);lo,hi=u.min(0)-.004,u.max(0)+.004;print('uv window',lo,hi)
UV=(VT-lo)/(hi-lo);TS=2048;asp=(hi-lo)[0]/(hi-lo)[1]
Zt,It,Bt_=raster(np.column_stack([UV[TU].reshape(-1,3,2).reshape(-1,2)*[TS,-TS]+[0,TS],np.ones(len(TU)*3)]),np.arange(len(TU)*3).reshape(-1,3),TS,TS);tm=It>=0
cam=dict(cen=f['cen'].copy(),ld=f['ld'].copy(),ls=f['ls'].copy(),pc=f['pc'].copy());yaw=np.array([a[2] for a in fr]);pit=np.array([a[3] for a in fr])
def P_(Q,i):v=vid[i];d=np.exp(cam['ld'][v]);return proj(Q,yaw[i],pit[i],cam['cen'][v],d,np.exp(cam['ls'][v])*d,*cam['pc'][v])
def bake(skip=None,pw=3,ret=False):
    N=vnormal(X,T);Q=(X[T[It[tm]]]*Bt_[tm][...,None]).sum(1);nq=(N[T[It[tm]]]*Bt_[tm][...,None]).sum(1);nq/=np.linalg.norm(nq,axis=1,keepdims=True);acc=np.zeros((len(Q),3));ws=np.zeros(len(Q))
    def one(i):
        im=IM[i];H,W=im.shape[:2];p=P_(Q,i);Z,I,b=raster(P_(X,i),T,W,H);v=vid[i];co=np.array([0,0,np.exp(cam['ld'][v])])@rot(yaw[i],pit[i])+cam['cen'][v]-Q;co/=np.linalg.norm(co,axis=1,keepdims=True);c=(nq*co).sum(1)
        xi=np.clip(np.round(p[:,0]).astype(int),0,W-1);yi=np.clip(np.round(p[:,1]).astype(int),0,H-1);ok=(c>.25)&(p[:,2]<cv2.erode(np.where(Z>1e20,0,Z).astype(np.float32),np.ones((3,3)))[yi,xi]*0+Z[yi,xi]+.05)&(MK[i][yi,xi]>0)&(p[:,0]>1)&(p[:,0]<W-2)&(p[:,1]>1)&(p[:,1]<H-2)
        s=rm(im,p[:,0],p[:,1],cv2.INTER_CUBIC).astype(float);w=ok*c**pw;return s*w[:,None],w
    for a_,w_ in pool.map(one,range(n)):acc+=a_;ws+=w_
    tex=np.zeros((TS,TS,3));tex[tm]=acc/np.maximum(ws,1e-6)[:,None];wm=np.zeros((TS,TS));wm[tm]=ws;return tex,wm
def render(i,tex,wm):
    H,W=IM[i].shape[:2];Z,I,b=raster(P_(X,i),T,W,H);m=I>=0;uv=(UV[TU[I[m]]]*b[m][...,None]).sum(1);x=(uv[:,0]*TS).astype(np.float32);y=((1-uv[:,1])*TS).astype(np.float32);o=IM[i].copy()*0+30;o[m]=np.clip(rm(tex.astype(np.float32),x,y,cv2.INTER_LINEAR),0,255);k=np.zeros((H,W),bool);k[m]=rm(wm.astype(np.float32),x,y,cv2.INTER_NEAREST)>.05;return o,k,I,b,Z
def norm(im,m):
    g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32);m=m.astype(np.float32);bl=lambda a:cv2.GaussianBlur(a,(0,0),9);w=bl(m)+1e-3;mu=bl(g*m)/w;sd=np.sqrt(np.maximum(bl(g*g*m)/w-mu**2,0))+4;return np.clip((g-mu)/sd*45*m+128,0,255).astype(np.uint8)
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM);dis.setFinestScale(0)
E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0);EE=np.concatenate([E,E[:,::-1]]);deg=np.bincount(E.ravel(),minlength=Nv);Lap=torch.sparse_coo_tensor(torch.tensor(EE.T.copy()),torch.tensor(1/deg[EE[:,0]]),(Nv,Nv)).coalesce();tt=lambda a:torch.tensor(np.asarray(a),dtype=torch.float64)

r=np.load('refined.npz')
for i in range(n):
    j=[q for q in range(len(r['k'])) if r['k'][q]==fr[i][1] and r['vid'][q]==vid[i]][0];yaw[i]=r['yaw'][j];pit[i]=r['pit'][j]
for q in('cen','ld','ls','pc'):cam[q]=r[q]
side=[i for i in range(n) if vid[i]==0 and fr[i][1] in set(int(k) for k in f['ks'])];good=[i for i in range(n) if i not in side]
def bakes(idx,pw=3):
    global n
    sv=(list(IM),list(MK),vid.copy(),yaw.copy(),pit.copy());return None
def bake_i(idx):
    N=vnormal(X,T);Q=(X[T[It[tm]]]*Bt_[tm][...,None]).sum(1);nq=(N[T[It[tm]]]*Bt_[tm][...,None]).sum(1);nq/=np.linalg.norm(nq,axis=1,keepdims=True);acc=np.zeros((len(Q),3));ws=np.zeros(len(Q))
    def one(i):
        im=IM[i];H,W=im.shape[:2];p=P_(Q,i);Z,I,b=raster(P_(X,i),T,W,H);v=vid[i];co=np.array([0,0,np.exp(cam['ld'][v])])@rot(yaw[i],pit[i])+cam['cen'][v]-Q;co/=np.linalg.norm(co,axis=1,keepdims=True);c=(nq*co).sum(1);xi=np.clip(np.round(p[:,0]).astype(int),0,W-1);yi=np.clip(np.round(p[:,1]).astype(int),0,H-1);ok=(c>.2)&(p[:,2]<Z[yi,xi]+.05)&(MK[i][yi,xi]>0)&(p[:,0]>1)&(p[:,0]<W-2)&(p[:,1]>1)&(p[:,1]<H-2);w=ok*c**4;return rm(im,p[:,0],p[:,1],cv2.INTER_LINEAR).astype(float)*w[:,None],w
    for a_,w_ in pool.map(one,idx):acc+=a_;ws+=w_
    tex=np.zeros((TS,TS,3));tex[tm]=acc/np.maximum(ws,1e-6)[:,None];wm=np.zeros((TS,TS));wm[tm]=ws;return tex,wm
def score(i,y,p,tex,wm):
    H,W=IM[i].shape[:2];v=vid[i];d=np.exp(cam['ld'][v]);Z,I,b=raster(proj(X,y,p,cam['cen'][v],d,np.exp(cam['ls'][v])*d,*cam['pc'][v]),T,W,H);m=I>=0;uv=(UV[TU[I[m]]]*b[m][...,None]).sum(1);x=uv[:,0]*TS;yv=(1-uv[:,1])*TS;o=np.zeros_like(IM[i]);o[m]=np.clip(rm(tex.astype(np.float32),x,yv,cv2.INTER_LINEAR),0,255);k=np.zeros((H,W),bool);k[m]=rm(wm.astype(np.float32),x,yv,cv2.INTER_NEAREST)>.03;k[340:]=0;ref=MK[i].copy();ref[340:]=0;q=k&(ref>0)
    if q.sum()<4000:return -1
    A=norm(o,q).astype(float)[q]-128;B=norm(IM[i],q).astype(float)[q]-128;m2=m.copy();m2[230:]=0;r2=ref>0;r2=r2.copy();r2[230:]=0;iou=(m2&r2).sum()/(m2|r2).sum();return (A*B).mean()/np.sqrt((A*A).mean()*(B*B).mean())+2*iou
side=sorted(side,key=lambda i:fr[i][1]);lo_,hi_=0,len(side)-1;gl=[i for i in good if vid[i]==0 and fr[i][1]<100];gh=[i for i in good if vid[i]==0 and 395<fr[i][1]<460];yl=min(yaw[i] for i in gl);yh=yaw[min(gh,key=lambda i:fr[i][1])];yh-=2*np.pi if yh>0 else 0;stl=sth=np.radians(5);pl=ph=.03;print('ends',np.degrees(yl),np.degrees(yh))
while lo_<=hi_:
    tex,wm=bake_i(good);js=[(side[lo_],-1)]+([(side[hi_],1)] if hi_>lo_ else [])
    for i,sg in js:
        c0=yl if sg<0 else yh;p0=pl if sg<0 else ph;ys=c0+sg*np.radians(np.arange(0,31,2.));sc=list(pool.map(lambda y:score(i,y,p0,tex,wm),ys));y=ys[int(np.argmax(sc))];cand=[(y+np.radians(a),p0+np.radians(b)) for a in(-1.5,-.75,0,.75,1.5) for b in(-3,-1.5,0,1.5,3)];sc2=list(pool.map(lambda q:score(i,*q,tex,wm),cand));b_=int(np.argmax(sc2));yaw[i],pit[i]=cand[b_];good.append(i);print(fr[i][1],round(np.degrees(yaw[i])),round(np.degrees(pit[i]),1),round(sc2[b_],2),end=' | ',flush=True)
        if sg<0:yl,pl=yaw[i],pit[i]
        else:yh,ph=yaw[i],pit[i]
    lo_+=1;hi_-=1
np.savez('side.npz',k=[fr[i][1] for i in side],yaw=[yaw[i] for i in side],pit=[pit[i] for i in side]);print(round(time.time()-t0),'s')
