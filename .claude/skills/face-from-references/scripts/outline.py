# last pass: hold the refined face, pull the outline onto the video's in every frame
import cv2,torch,time; from core import *; from scipy.spatial import cKDTree
torch.set_default_dtype(torch.float64);src=open('fit.py').read();exec(src[src.index("def contour(k):"):src.index("w=torch.zeros(nb")])
r=np.load('refined.npz');X=r['X'].copy();T=r['T'];yaw,pit=r['yaw'].copy(),r['pit'].copy();ix=[i for i in range(len(yaw)) if r['vid'][i]==0];cc={i:contour(int(r['k'][i])) for i in ix};Nv=len(X);tt=lambda a:torch.tensor(np.asarray(a),dtype=torch.float64)
E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0);EE=np.concatenate([E,E[:,::-1]]);deg=np.bincount(E.ravel(),minlength=Nv);Lap=torch.sparse_coo_tensor(torch.tensor(EE.T.copy()),torch.tensor(1/deg[EE[:,0]]),(Nv,Nv)).coalesce();cen=r['cen'][0];d=float(np.exp(r['ld'][0]));s0=float(np.exp(r['ls'][0]));pc=r['pc'][0];X0=X.copy()
for it in range(6):
    fr=[];tr=[];bb=[];q0=[];nn=[];er=[]
    for i in ix:
        P=proj(X,yaw[i],pit[i],cen,d,s0*d,*pc);Z,I,b=raster(P,T,392,530);m=(I>=0).astype(np.uint8);e=m&(cv2.erode(m,np.ones((3,3)),borderValue=1)==0);yy,xx=np.nonzero(e);t=I[yy,xx];bc=b[yy,xx];Y=(X[T[t]]*bc[...,None]).sum(1)[:,1];g=(Y>7.0)&(xx<322);_,q,nr=cc[i];p=np.stack([xx,yy],1).astype(float);a,j=cKDTree(q).query(p);u=g&(a<5);er.append(a[u].mean());fr+=[i]*u.sum();tr.append(T[t[u]]);bb.append(bc[u]);q0.append(q[j[u]]);nn.append(nr[j[u]])
    fr=np.array(fr);TR=torch.tensor(np.concatenate(tr));BB=tt(np.concatenate(bb));Q0=tt(np.concatenate(q0));NN=tt(np.concatenate(nn));D=torch.zeros((Nv,3),requires_grad=True);dy=torch.zeros(len(yaw),requires_grad=True);opt=torch.optim.Adam([{'params':[D],'lr':.003},{'params':[dy],'lr':.001}]);F_=torch.tensor(fr)
    for s in range(100):
        opt.zero_grad();Q=((tt(X)+D)[TR]*BB[...,None]).sum(1)-tt(cen);y=(tt(yaw)+dy)[F_];p=tt(pit)[F_];cy,sy,cp,sp=torch.cos(y),torch.sin(y),torch.cos(p),torch.sin(p);x=cy*Q[:,0]+sy*Q[:,2];z=-sy*Q[:,0]+cy*Q[:,2];v=cp*Q[:,1]-sp*z;zz=sp*Q[:,1]+cp*z;k=s0*d/(d-zz);e=((torch.stack([pc[0]+k*x,pc[1]-k*v],1)-Q0)*NN).sum(1);l=2*(torch.sqrt(1+e**2)-1).mean()+90*((D-torch.sparse.mm(Lap,D))**2).sum()+.02*((tt(X-X0)+D)**2).sum();l.backward();opt.step()
    X=X+D.detach().numpy();yaw=yaw+dy.detach().numpy();print(it,'outline error px',round(float(np.mean(er)),2),'worst view',round(float(np.max(er)),2),'max move',round(float(np.linalg.norm(X-X0,axis=1).max()),3))
o={k:r[k] for k in r.files};o['X']=X;o['yaw']=yaw;np.savez('refined3.npz',**o)
