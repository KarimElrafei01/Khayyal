# Skin colour with the video's light taken out: colour = skin x light(direction it faces the camera); solved over all frames at once
import cv2; from core import *; exec(open('refine2.py').read().split("tex,wm=bake();FR=[]")[0].rsplit("for it in range(6):",1)[0])
r=np.load('refined3.npz');X=r['X'];yaw=r['yaw'];pit=r['pit']
for q in('cen','ld','ls','pc'):cam[q]=r[q]
N=vnormal(X,T);Q=(X[T[It[tm]]]*Bt_[tm][...,None]).sum(1);nq=(N[T[It[tm]]]*Bt_[tm][...,None]).sum(1);nq/=np.linalg.norm(nq,axis=1,keepdims=True);M=len(Q)
SM=np.zeros((n,M,3),np.float32);WT=np.zeros((n,M),np.float32);NC=np.zeros((n,M,3),np.float32)
def smp(i):
    im=IM[i];H,W=im.shape[:2];p=P_(Q,i);Z,I,b=raster(P_(X,i),T,W,H);v=vid[i];co=np.array([0,0,np.exp(cam['ld'][v])])@rot(yaw[i],pit[i])+cam['cen'][v]-Q;co/=np.linalg.norm(co,axis=1,keepdims=True);c=(nq*co).sum(1);xi=np.clip(np.round(p[:,0]).astype(int),0,W-1);yi=np.clip(np.round(p[:,1]).astype(int),0,H-1)
    jump=cv2.dilate(np.where(Z>1e20,50,Z).astype(np.float32),np.ones((3,3)))-cv2.erode(np.where(Z>1e20,50,Z).astype(np.float32),np.ones((3,3)));lim=.3;ok=(c>.22)&(p[:,2]<Z[yi,xi]+.05)&(MK[i][yi,xi]>0)&(jump[yi,xi]<lim)&(p[:,0]>1)&(p[:,0]<W-2)&(p[:,1]>1)&(p[:,1]<H-2)
    SM[i]=rm(im,p[:,0],p[:,1],cv2.INTER_CUBIC);WT[i]=ok*np.clip(c,0,1);NC[i]=nq@rot(yaw[i],pit[i]).T
list(pool.map(smp,range(n)));print('sampled',M,n,round(time.time()-t0),'s')
sh=lambda a:np.stack([np.ones(a.shape[:-1]),a[...,0],a[...,1],a[...,2],a[...,0]*a[...,1],a[...,1]*a[...,2],a[...,0]*a[...,2],a[...,0]**2-a[...,1]**2,3*a[...,2]**2-1],-1)
sub=np.random.RandomState(0).choice(M,30000,False);S=np.log(np.clip(SM[:,sub],2,255));W=WT[:,sub]**2;Bn=sh(NC[:,sub].astype(np.float64));coef=np.zeros((2,9,3))
for it in range(14):
    L=np.stack([Bn[i]@coef[vid[i]] for i in range(n)]);R=S-L;wr=W[...,None]/(1+(((R-0)-np.nan_to_num((W[...,None]*R).sum(0)/np.maximum(W.sum(0),1e-6)[:,None]))/.15)**2);A=(wr*R).sum(0)/np.maximum(wr.sum(0),1e-6)
    for v in(0,1):
        s=vid==v;b=Bn[s].reshape(-1,9);y=(S[s]-A[None]).reshape(-1,3);w=wr[s].reshape(-1,3)
        for c in range(3):coef[v,:,c]=np.linalg.solve((b*w[:,c:c+1]).T@b+1e-2*len(b)*1e-3*np.eye(9),(b*w[:,c:c+1]).T@y[:,c])
    coef[:,0]-=coef[0,0]
print('light spread (log) mean',np.abs(coef[0,1:]).max(0))
sh0=sh(np.array([[0,0,1.]]));gain=np.exp(sh0@coef[0])[0]
acc=[np.zeros((M,3)) for _ in range(2)];ws=[np.zeros(M) for _ in range(2)];med=np.zeros((M,3));C_=np.zeros_like(SM)
def corr_(i):C_[i]=np.log(np.clip(SM[i],2,255))-sh(NC[i].astype(np.float64))@coef[vid[i]]
list(pool.map(corr_,range(n)))
for a in range(0,M,100000):
    c=C_[:,a:a+100000];w=WT[:,a:a+100000]**2;l=c.mean(2);o=np.argsort(l,0);cs=np.cumsum(np.take_along_axis(w,o,0),0);h=np.argmax(cs>=cs[-1]*.45,0);med[a:a+100000]=np.take_along_axis(c,np.take_along_axis(o,h[None],0)[0][None,:,None].repeat(3,2),0)[0]
def blend(pw):
    ac=np.zeros((M,3));w_=np.zeros(M)
    for i in range(n):
        d=np.abs(C_[i]-med).mean(1);w=WT[i]**pw/(1+(d/.2)**4);ac+=C_[i]*w[:,None];w_+=w
    return ac/np.maximum(w_,1e-9)[:,None],w_
lo_t,wl=blend(3);hi_t,wh=blend(14)
def img(a):o=np.zeros((TS,TS,3),np.float32);o[tm]=a;return o
have=np.zeros((TS,TS),np.float32);have[tm]=(WT.max(0)>.22);bl=lambda a,s:cv2.GaussianBlur(a*have[...,None],(0,0),s)/np.maximum(cv2.GaussianBlur(have,(0,0),s),1e-3)[...,None]
Lo,Hi=img(lo_t),img(hi_t);res=bl(Lo,6)+(Hi-bl(Hi,6));res=np.exp(res)*gain;res=np.clip(res,0,255)*have[...,None]
np.savez('skin.npz',skin=res.astype(np.float32),have=have,tm=tm);cv2.imwrite('skin.png',res.astype(np.uint8))
cv2.imwrite(SC+'skin3.jpg',np.rot90(res[320:1770,1300:2048].astype(np.uint8)));print(round(time.time()-t0),'s')
