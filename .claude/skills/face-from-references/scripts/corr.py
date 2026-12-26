import cv2,sys; from core import *
import mediapipe as mp; from mediapipe.tasks.python import vision,BaseOptions
V,VT,F,FT,names,B=build(); T=np.array([t for q in F for t in ([q[0],q[1],q[2]],[q[0],q[2],q[3]])]);TU=np.array([t for q in FT for t in ([q[0],q[1],q[2]],[q[0],q[2],q[3]])])
top=V[:13380,1].max();keep=(V[T][:,:,1].min(1)>top-3.6);T=T[keep];TU=TU[keep];print('verts',len(V),'tris',len(T),'targets',len(names),'top',top, 'head box',V[np.unique(T)].min(0),V[np.unique(T)].max(0))
skin=[p for p in glob.glob(str(K/'work/mhassets/**/*male*diffuse*.png'),recursive=True)+glob.glob(str(K/'work/mhassets/**/skins/**/*male*.png'),recursive=True) if 'female' not in p and '/skins/' in p];print(skin[:4])
tex=cv2.imread([p for p in skin if 'young' in p][0]);H,W=tex.shape[:2]
det=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path='model/face_landmarker.task'),num_faces=1,min_face_detection_confidence=.3))
c=np.array([0,top-1.3,0.]);S=900;acc={i:[] for i in range(478)}
for yaw in (-40,-25,-12,0,12,25,40):
  for pit in (-15,0,15):
    P=proj(V,np.radians(yaw),np.radians(pit),c,12,2600,S/2,S/2);Z,I,Bc=raster(P,T,S,S);m=I>=0;uv=(VT[TU[I[m]]]*Bc[m][:,:,None]).sum(1);N=vnormal(V,T);n=(N[T[I[m]]]*Bc[m][:,:,None]).sum(1)@rot(np.radians(yaw),np.radians(pit)).T
    col=tex[np.clip(((1-uv[:,1])*H).astype(int),0,H-1),np.clip((uv[:,0]*W).astype(int),0,W-1)]*(.35+.65*np.clip(n@np.array([-.3,.4,.86]),0,1))[:,None];im=np.full((S,S,3),40,np.uint8);im[m]=col
    r=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(im[:,:,::-1])))
    if yaw==0 and pit==0:base=im.copy()
    if not r.face_landmarks:print('none',yaw,pit);continue
    for i,p in enumerate(r.face_landmarks[0]):
        x,y=int(round(p.x*S)),int(round(p.y*S))
        if 0<=x<S and 0<=y<S and I[y,x]>=0:
            t=I[y,x];nn=n_=N[T[t]].mean(0)@rot(np.radians(yaw),np.radians(pit)).T
            if nn[2]>.35:acc[i].append((V[T[t]]*Bc[y,x][:,None]).sum(0))
idx=[];bt=[];bb=[];sd=[]
C=V[T]
for i,a in acc.items():
    if len(a)<5:continue
    a=np.array(a);p=np.median(a,0);sd.append(np.linalg.norm(a-p,axis=1).mean());import trimesh
    idx.append(i);bt.append(p)
m=trimesh.Trimesh(V,T,process=False);cp,ds,ti=trimesh.proximity.closest_point(m,np.array(bt));bb=trimesh.triangles.points_to_barycentric(V[T[ti]],cp)
np.savez('corr.npz',idx=idx,tri=T[ti],bary=bb,sd=sd,T=T,TU=TU);print('landmarks tied',len(idx),'spread',np.mean(sd),'units (head',np.ptp(V[np.unique(T)][:,1]),')')
q=proj(cp,0,0,c,12,2600,S/2,S/2)
for x,y,_ in q:cv2.circle(base,(int(x),int(y)),3,(0,255,0),-1)
cv2.imwrite('out/corr.jpg',base)
