import cv2,numpy as np,mediapipe as mp; from mediapipe.tasks.python import vision,BaseOptions
S='out/';det=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path='model/face_landmarker.task'),num_faces=1,min_face_detection_confidence=.3))
for n,k in(('v1/0001.png',3),('v1/0010.png',3),('v2/0001.png',3),('ref_close.png',1),(S+'a0.jpg',1),(S+'c0.jpg',1)):
    im=cv2.imread(n);im=cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC);r=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(im,cv2.COLOR_BGR2RGB)))
    if not r.face_landmarks:print(n,'none');continue
    h,w=im.shape[:2];L=np.array([[p.x*w,p.y*h] for p in r.face_landmarks[0]]);d=lambda a,b:np.linalg.norm(L[a]-L[b]);print(n[-12:],'eye opening/width',round(d(159,145)/d(33,133),3),round(d(386,374)/d(362,263),3),'iris/width',round(d(469,471)/d(33,133),3))
