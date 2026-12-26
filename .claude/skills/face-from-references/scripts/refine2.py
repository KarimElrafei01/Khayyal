import cv2,torch,time; from core import *
torch.set_default_dtype(torch.float64);torch.set_num_threads(6);t0=time.time()
def rm(im,x,y,mode):
    n=len(x);k=16384;r=-(-n//k);px=np.zeros((r,k),np.float32)-9;py=px.copy();px.ravel()[:n]=x;py.ravel()[:n]=y;return cv2.remap(im,px,py,mode).reshape((r*k,)+im.shape[2:])[:n]
SC='out/'
f=np.load('fit.npz');C=np.load('corr.npz');T=f['T'];X=f['X'].copy();used=f['used'];_,VT,_,_,_,_=build();TU=C['TU'];Nv=len(X)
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
for it in range(6):
    tex,wm=bake();FR=[];TR=[];BB=[];Q0=[];WW=[];mg=[]
    def two(i):
        dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM);dis.setFinestScale(0)
        o,k,I,b,Z=render(i,tex,wm);m=k&(MK[i]>0);A,Bi=norm(o,m),norm(IM[i],m);U=np.dstack([cv2.resize(A,None,fx=2,fy=2),cv2.resize(Bi,None,fx=2,fy=2)]);fl=dis.calc(U[...,0],U[...,1],None);bf=dis.calc(U[...,1],U[...,0],None);h,w=fl.shape[:2];gx,gy=np.meshgrid(np.arange(w),np.arange(h));back=cv2.remap(bf,(gx+fl[...,0]).astype(np.float32),(gy+fl[...,1]).astype(np.float32),cv2.INTER_LINEAR);cons=np.linalg.norm(fl+back,axis=2)[::2,::2];F_=fl[::2,::2]/2
        gr=cv2.GaussianBlur(np.abs(cv2.Sobel(Bi,cv2.CV_32F,1,0))+np.abs(cv2.Sobel(Bi,cv2.CV_32F,0,1)),(0,0),2);g=cv2.erode(m.astype(np.uint8),np.ones((5,5)))>0;g&=(cons<1)&(gr>25)&(np.linalg.norm(F_,axis=2)<8);yy,xx=np.nonzero(g);s=np.random.RandomState(it*100+i).permutation(len(yy))[:1800];yy,xx=yy[s],xx[s];t=I[yy,xx];return np.linalg.norm(F_[yy,xx],axis=1).mean() if len(s) else 0,np.full(len(s),i),T[t],b[yy,xx],np.stack([xx,yy],1)+F_[yy,xx]
    for a_ in pool.map(two,range(n)):
        for L_,q_ in zip((mg,FR,TR,BB,Q0),a_):L_.append(q_)
    FR=torch.tensor(np.concatenate(FR));TR=torch.tensor(np.concatenate(TR));BB=tt(np.concatenate(BB));Q0=tt(np.concatenate(Q0));V_=torch.tensor(vid)[FR];X0=tt(X)
    D=torch.zeros((Nv,3),requires_grad=True);dy=torch.zeros(n,requires_grad=True);dp=torch.zeros(n,requires_grad=True);dt=torch.zeros((n,2),requires_grad=True);dc=torch.zeros((2,3),requires_grad=True);yt,pt_=tt(yaw),tt(pit);lam=[600,300,200,120,90,90][it]
    opt=torch.optim.Adam([{'params':[D],'lr':.004},{'params':[dy,dp],'lr':.004},{'params':[dc],'lr':.004}])
    def loss():
        Q=((X0+D)[TR]*BB[...,None]).sum(1)-tt(cam['cen'])[V_]-dc[V_];y=(yt+dy)[FR];p=(pt_+dp)[FR];cy,sy,cp,sp=torch.cos(y),torch.sin(y),torch.cos(p),torch.sin(p);x=cy*Q[:,0]+sy*Q[:,2];z=-sy*Q[:,0]+cy*Q[:,2];yy=cp*Q[:,1]-sp*z;zz=sp*Q[:,1]+cp*z;d=tt(np.exp(cam['ld']))[V_];s=tt(np.exp(cam['ls']))[V_]*d/(d-zz);pc=tt(cam['pc'])[V_];r=torch.stack([pc[:,0]+s*x,pc[:,1]-s*yy],1)-Q0;e=(torch.sqrt(1+(r**2).sum(1))-1)
        return 3*e.mean()+lam*.1*((D-torch.sparse.mm(Lap,D))**2).sum()+.05*(D**2).sum(),r
    for s in range(120):
        opt.zero_grad();l,r=loss();l.backward();opt.step()
        if s==85:
            for g in opt.param_groups:g['lr']*=.2
    X=(X0+D).detach().numpy();yaw=yaw+dy.detach().numpy();pit=pit+dp.detach().numpy();cam['cen']=cam['cen']+dc.detach().numpy();print(it,'mean disagreement px before',round(float(np.mean(mg)),2),'worst frame',round(float(np.max(mg)),2),'left',round(float(r.detach().norm(dim=1).median()),2),'moved max',round(float(D.detach().norm(dim=1).max()),3),round(time.time()-t0),'s',flush=True)
np.savez('refined.npz',src=[a[0] for a in fr],X=X,T=T,TU=TU,UV=UV,lo=lo,hi=hi,used=used,yaw=yaw,pit=pit,vid=vid,k=[a[1] for a in fr],**cam)
tex,wm=bake(pw=6);cv2.imwrite('bake0.png',tex.astype(np.uint8));N=vnormal(X,T);cols=[]
for i in [0,6,9,n-20,n-15,n-10,n-4,min(range(int((vid==0).sum())),key=lambda j:pit[j])]:
    o,k,I,b,Z=render(i,tex,wm);m=I>=0;g=np.full(IM[i].shape,30.);nn=(N[T[I[m]]]*b[m][...,None]).sum(1)@rot(yaw[i],pit[i]).T;g[m]=(40+200*np.clip(nn@np.array([-.35,.45,.82]),0,1))[:,None];c=lambda a:cv2.resize(a[90:400,50:330].astype(np.uint8),None,fx=1.2,fy=1.2);cols.append(np.vstack([c(IM[i]),c(o),c(g)]))
cv2.imwrite(SC+'ref.jpg',np.hstack(cols));cv2.imwrite(SC+'bake.jpg',tex.astype(np.uint8))
