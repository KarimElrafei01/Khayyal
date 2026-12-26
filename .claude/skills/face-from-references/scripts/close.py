import cv2,torch,mediapipe as mp; from core import *; from mediapipe.tasks.python import vision,BaseOptions
torch.set_default_dtype(torch.float64);SC='out/'
im=cv2.imread('ref_close.png');k=1000/max(im.shape[:2]) if max(im.shape[:2])>1500 else 1.;print(im.shape)
det=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path='model/face_landmarker.task'),num_faces=1,min_face_detection_confidence=.3));r_=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(im,cv2.COLOR_BGR2RGB)));H,W=im.shape[:2];L=np.array([[p.x*W,p.y*H] for p in r_.face_landmarks[0]])
F=np.load('final.npz');X=F['X'];C=np.load('corr.npz');T=np.load('refined3.npz')['T'];used=np.load('refined3.npz')['used'];re=-np.ones(int(used.max())+1,int);re[used]=range(len(used));tr=re[C['tri']];bb=C['bary'];ix=C['idx'];P=(X[tr]*bb[...,None]).sum(1)
OV=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];g=np.array([i not in OV and i<468 for i in ix]);P_=torch.tensor(P[g]);Lt=torch.tensor(L[ix][g])
q=torch.tensor([0.,0.,0.,np.log(W/4.6),W/2,H/2,np.log(9.)],requires_grad=True);o=torch.optim.Adam([{'params':[q],'lr':.02}]);c0=torch.tensor([0,8.35,.9])
def cam(X,q):
    y,p,r=q[0],q[1],q[2];Q=X-c0;x=torch.cos(y)*Q[:,0]+torch.sin(y)*Q[:,2];z=-torch.sin(y)*Q[:,0]+torch.cos(y)*Q[:,2];v=torch.cos(p)*Q[:,1]-torch.sin(p)*z;zz=torch.sin(p)*Q[:,1]+torch.cos(p)*z;a=torch.cos(r)*x-torch.sin(r)*v;b=torch.sin(r)*x+torch.cos(r)*v;d=torch.exp(q[6]);s=torch.exp(q[3])*d/(d-zz);return torch.stack([q[4]*1.+s*a,q[5]-s*b,d-zz],1)
sc=torch.tensor([1,1,1,1,60.,60.,1.])
qq=q.detach().clone();dq=torch.zeros(7,requires_grad=True);o=torch.optim.Adam([dq],lr=.03)
for i in range(900):
    o.zero_grad();e=cam(P_,qq+dq*sc)[:,:2]-Lt;l=(torch.sqrt(1+(e**2).sum(1)/36)-1).mean()+.02*(dq[6])**2;l.backward();o.step()
    if i==600:o.param_groups[0]['lr']=.005
Q=(qq+dq*sc).detach();e=(cam(P_,Q)[:,:2]-Lt).norm(dim=1);print('angles',np.degrees(Q[:3].numpy()).round(1),'dist',float(torch.exp(Q[6])),'error px median',float(e.median()),'95%',float(e.quantile(.95)));np.savez('close.npz',q=Q.numpy(),L=L)
Pq=cam(torch.tensor(X),Q).numpy();Z,I,b=raster(Pq,T,W,H);m=I>=0;N=vnormal(X,T);n=(N[T[I[m]]]*b[m][...,None]).sum(1);y=Q.numpy();n=n@rot(y[0],y[1],y[2]).T;g_=np.zeros_like(im)+40;g_[m]=(40+200*np.clip(n@np.array([-.35,.45,.82]),0,1))[:,None];o_=im.copy();cs,_=cv2.findContours(m.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);cv2.drawContours(o_,cs,-1,(0,255,0),2)
for a in cam(P_,Q).numpy():cv2.circle(o_,(int(a[0]),int(a[1])),2,(255,255,0),-1)
v=np.hstack([im,o_,g_]);cv2.imwrite(SC+'close_fit.jpg',cv2.resize(v,None,fx=2400/v.shape[1],fy=2400/v.shape[1],interpolation=cv2.INTER_AREA))
