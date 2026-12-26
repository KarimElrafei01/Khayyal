import cv2, numpy as np, mediapipe as mp, glob, json
from mediapipe.tasks.python import vision, BaseOptions
det=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path='model/face_landmarker.task'),num_faces=1,min_face_detection_confidence=.3,output_facial_transformation_matrixes=True))
from scipy.spatial.transform import Rotation as Ro
for v in ('v1','v2'):
    out={}
    for f in sorted(glob.glob(v+'/*.png')):
        im=cv2.imread(f); k=3; big=cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC)
        if v=='v1': big[:, 330*k:]=(31,32,30)
        r=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(big,cv2.COLOR_BGR2RGB)))
        if r.face_landmarks:
            h,w=im.shape[:2]; P=np.array([[p.x*w,p.y*h,p.z*w] for p in r.face_landmarks[0]]); M=np.array(r.facial_transformation_matrixes[0]); out[f[-8:-4]]=(P,Ro.from_matrix(M[:3,:3]).as_euler('YXZ',degrees=True))
    np.savez(f'land_{v}.npz',ids=np.array(list(out)),P=np.array([a[0] for a in out.values()]),E=np.array([a[1] for a in out.values()]))
    print(v,len(out)); ks=list(out)
    for k in ks[::max(1,len(ks)//24)]: print(k,np.round(out[k][1],1),end=' | ')
    print()
