import React, { useState, useEffect, useRef } from 'react';
import { IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonImg, IonSelect, IonSelectOption, IonItem, IonLabel, IonModal, IonThumbnail, IonList, IonRange } from '@ionic/react';
import './camera.css';

const Camera: React.FC = () => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [videoQuality, setVideoQuality] = useState<'low' | 'medium' | 'high'>('medium');
  const [isBlackAndWhite, setIsBlackAndWhite] = useState(false);
  const [isARMode, setIsARMode] = useState(false);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [photos, setPhotos] = useState<{ url: string, timestamp: Date, size: number }[]>([]);
  const [videos, setVideos] = useState<{ url: string, thumbnail: string, timestamp: Date, size: number }[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [selectedVideoUrl, setSelectedVideoUrl] = useState<string | null>(null);
  const [isVideoPreviewOpen, setIsVideoPreviewOpen] = useState(false);
  const [flipHorizontal, setFlipHorizontal] = useState(false);
  const [flipVertical, setFlipVertical] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordedChunks, setRecordedChunks] = useState<Blob[]>([]);
  const [recordingTimer, setRecordingTimer] = useState<any>(null);
  const [maxRecordingTime] = useState(30); // em segundos
  const [recordingStartTime, setRecordingStartTime] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [timerInterval, setTimerInterval] = useState<any>(null);
  const [photoFormat, setPhotoFormat] = useState<'png' | 'jpeg'>('png');
  const [videoFormat, setVideoFormat] = useState<'mp4' | 'webm'>('mp4');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const qualitySettings = {
    low: { width: 640, height: 480, frameRate: 30 },
    medium: { width: 1280, height: 720, frameRate: 30 },
    high: { width: 1920, height: 1080, frameRate: 30 }
  };

  useEffect(() => {
    const savedPhotos = localStorage.getItem('photos');
    if (savedPhotos) {
      const parsedPhotos = JSON.parse(savedPhotos);
      setPhotos(parsedPhotos.map((photo: { url: string, timestamp: string, size?: number }) => ({
        url: photo.url,
        timestamp: new Date(photo.timestamp),
        size: photo.size || 0
      })));
    }
    const savedVideos = localStorage.getItem('videos');
    if (savedVideos) {
      const parsedVideos = JSON.parse(savedVideos);
      setVideos(parsedVideos.map((video: { url: string, thumbnail: string, timestamp: string, size?: number }) => ({
        url: video.url,
        thumbnail: video.thumbnail,
        timestamp: new Date(video.timestamp),
        size: video.size || 0
      })));
    }
    const savedSettings = localStorage.getItem('cameraSettings');
    if (savedSettings) {
      const { flipHorizontal, flipVertical, zoomLevel, selectedDeviceId, photoFormat, videoFormat } = JSON.parse(savedSettings);
      setFlipHorizontal(flipHorizontal);
      setFlipVertical(flipVertical);
      setZoomLevel(zoomLevel);
      setSelectedDeviceId(selectedDeviceId || '');
      setPhotoFormat(photoFormat || 'png');
      setVideoFormat(videoFormat || 'mp4');
    }
    loadVideoDevices();
  }, []);

  useEffect(() => {
    const adjustCanvasSize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', adjustCanvasSize);
    adjustCanvasSize();
    return () => window.removeEventListener('resize', adjustCanvasSize);
  }, []);

  const loadVideoDevices = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setVideoDevices(devices.filter(device => device.kind === 'videoinput'));
    } catch (error) {
      console.error('Error enumerating devices:', error);
    }
  };

  const savePhotosToStorage = () => localStorage.setItem('photos', JSON.stringify(photos));
  const saveVideosToStorage = () => localStorage.setItem('videos', JSON.stringify(videos));
  const saveSettingsToStorage = () => {
    const settings = { flipHorizontal, flipVertical, zoomLevel, selectedDeviceId, photoFormat, videoFormat };
    localStorage.setItem('cameraSettings', JSON.stringify(settings));
  };

  const startCamera = async () => {
    if (stream) stopCamera();
    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode,
          width: { ideal: qualitySettings[videoQuality].width },
          height: { ideal: qualitySettings[videoQuality].height },
          frameRate: { ideal: qualitySettings[videoQuality].frameRate },
          deviceId: selectedDeviceId ? { exact: selectedDeviceId } : undefined
        },
        audio: false
      };
      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(newStream);
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        videoRef.current.onloadedmetadata = () => {
          const render = () => {
            if (canvasRef.current && videoRef.current) {
              const ctx = canvasRef.current.getContext('2d');
              if (ctx) {
                const zoom = zoomLevel;
                const srcWidth = videoRef.current.videoWidth / zoom;
                const srcHeight = videoRef.current.videoHeight / zoom;
                const srcX = (videoRef.current.videoWidth - srcWidth) / 2;
                const srcY = (videoRef.current.videoHeight - srcHeight) / 2;
                ctx.save();
                if (flipHorizontal) {
                  ctx.scale(-1, 1);
                  ctx.translate(-canvasRef.current.width, 0);
                }
                if (flipVertical) {
                  ctx.scale(1, -1);
                  ctx.translate(0, -canvasRef.current.height);
                }
                ctx.drawImage(videoRef.current, srcX, srcY, srcWidth, srcHeight, 0, 0, canvasRef.current.width, canvasRef.current.height);
                ctx.restore();
                requestAnimationFrame(render);
              }
            }
          };
          render();
        };
      }
    } catch (error) {
      console.error('Failed to start camera:', error);
      if (videoQuality !== 'low') {
        setVideoQuality('low');
        startCamera();
      }
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
      if (videoRef.current) videoRef.current.srcObject = null;
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    }
  };

  const toggleCamera = async () => {
    setFacingMode(facingMode === 'user' ? 'environment' : 'user');
    if (stream) await startCamera();
  };

  const toggleBlackAndWhite = () => setIsBlackAndWhite(!isBlackAndWhite);

  const takePhoto = async () => {
    if (!stream || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (ctx) {
      if (isBlackAndWhite) {
        const imageData = ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);
        const data = imageData.data;
        for (let i = 0; i < data.length; i += 4) {
          const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
          data[i] = data[i + 1] = data[i + 2] = avg;
        }
        ctx.putImageData(imageData, 0, 0);
      }
      const mimeType = photoFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
      const quality = photoFormat === 'jpeg' ? 0.8 : 1.0;
      const photoUrl = canvasRef.current.toDataURL(mimeType, quality);
      const blob = await (await fetch(photoUrl)).blob();
      setPhotos(prev => [...prev, { url: photoUrl, timestamp: new Date(), size: blob.size }]);
      savePhotosToStorage();
    }
  };

  const getSupportedMimeType = () => {
    const mimeTypes = [`video/${videoFormat};codecs=H.264`, `video/${videoFormat}`, 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    return mimeTypes.find(mimeType => MediaRecorder.isTypeSupported(mimeType)) || `video/${videoFormat}`;
  };

  const startRecording = () => {
    if (!stream) return;
    setIsRecording(true);
    setIsPaused(false);
    setRecordedChunks([]);
    setRecordingStartTime(Date.now());
    setElapsedTime(0);
    const mimeType = getSupportedMimeType();
    const mediaRecorder = new MediaRecorder(stream, { mimeType });
    mediaRecorderRef.current = mediaRecorder;
    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) setRecordedChunks(prev => [...prev, event.data]);
    };
    mediaRecorder.onstop = () => {
      const blobType = mimeType.startsWith('video/mp4') ? 'video/mp4' : 'video/webm';
      const blob = new Blob(recordedChunks, { type: blobType });
      const url = URL.createObjectURL(blob);
      const thumbnail = generateThumbnail();
      setVideos(prev => [...prev, { url, thumbnail, timestamp: new Date(), size: blob.size }]);
      saveVideosToStorage();
      stopTimer();
    };
    mediaRecorder.start();
    startTimer();
  };

  const togglePauseRecording = () => {
    if (isRecording) isPaused ? resumeRecording() : pauseRecording();
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && isRecording && !isPaused) {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      stopTimer();
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && isRecording && isPaused) {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      setRecordingStartTime(Date.now() - elapsedTime);
      startTimer();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsPaused(false);
      stopTimer();
    }
  };

  const startTimer = () => {
    setRecordingTimer(setTimeout(() => stopRecording(), (maxRecordingTime * 1000) - elapsedTime));
    setTimerInterval(setInterval(() => {
      if (!isPaused) setElapsedTime(Date.now() - recordingStartTime);
    }, 100));
  };

  const stopTimer = () => {
    clearTimeout(recordingTimer);
    clearInterval(timerInterval);
    setElapsedTime(0);
  };

  const formatRecordingTime = () => formatTime(Math.floor(elapsedTime / 1000));
  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const generateThumbnail = () => canvasRef.current ? canvasRef.current.toDataURL('image/png') : 'https://via.placeholder.com/150';

  const openGallery = () => setIsGalleryOpen(true);
  const closeGallery = () => setIsGalleryOpen(false);

  const openPreview = (index: number) => {
    if (index >= 0 && index < photos.length) {
      setSelectedPhoto(photos[index].url);
      setIsPreviewOpen(true);
    }
  };
  const closePreview = () => {
    setIsPreviewOpen(false);
    setSelectedPhoto(null);
  };

  const openVideoPreview = (index: number) => {
    if (index >= 0 && index < videos.length) {
      setSelectedVideoUrl(videos[index].url);
      setIsVideoPreviewOpen(true);
    }
  };
  const closeVideoPreview = () => {
    setIsVideoPreviewOpen(false);
    setSelectedVideoUrl(null);
  };

  const savePhoto = (index: number) => {
    const photo = photos[index];
    const link = document.createElement('a');
    link.href = photo.url;
    link.download = `photo_${photo.timestamp.toISOString()}.${photoFormat}`;
    link.click();
  };

  const copyPhoto = async (index: number) => {
    const photo = photos[index];
    const response = await fetch(photo.url);
    const blob = await response.blob();
    const mimeType = photoFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
    await navigator.clipboard.write([new ClipboardItem({ [mimeType]: blob })]);
  };

  const deletePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    savePhotosToStorage();
  };

  const downloadVideo = (index: number) => {
    const video = videos[index];
    const link = document.createElement('a');
    link.href = video.url;
    link.download = `video_${video.timestamp.toISOString()}.${videoFormat}`;
    link.click();
  };

  const copyVideo = async (index: number) => {
    const video = videos[index];
    const response = await fetch(video.url);
    const blob = await response.blob();
    const mimeType = `video/${videoFormat}`;
    await navigator.clipboard.write([new ClipboardItem({ [mimeType]: blob })]);
  };

  const deleteVideo = (index: number) => {
    setVideos(prev => prev.filter((_, i) => i !== index));
    saveVideosToStorage();
  };

  const openSettings = () => setIsSettingsOpen(true);
  const closeSettings = () => {
    saveSettingsToStorage();
    setIsSettingsOpen(false);
  };

  const toggleFlipHorizontal = () => setFlipHorizontal(prev => { const newVal = !prev; saveSettingsToStorage(); return newVal; });
  const toggleFlipVertical = () => setFlipVertical(prev => { const newVal = !prev; saveSettingsToStorage(); return newVal; });
  const onZoomChange = (e: any) => { setZoomLevel(e.detail.value); saveSettingsToStorage(); };
  const onPhotoFormatChange = (e: any) => { setPhotoFormat(e.detail.value); saveSettingsToStorage(); };
  const onVideoFormatChange = (e: any) => { setVideoFormat(e.detail.value); saveSettingsToStorage(); if (stream) startCamera(); };
  const onDeviceChange = (e: any) => { setSelectedDeviceId(e.detail.value); saveSettingsToStorage(); if (stream) startCamera(); };
  const resetSettings = () => {
    setFlipHorizontal(false);
    setFlipVertical(false);
    setZoomLevel(1);
    setSelectedDeviceId('');
    setPhotoFormat('png');
    setVideoFormat('mp4');
    saveSettingsToStorage();
    if (stream) startCamera();
  };
  const Iniciarar = () => console.log('Iniciar AR clicado');

  const formatTimestamp = (timestamp: Date) => {
    const day = String(timestamp.getDate()).padStart(2, '0');
    const month = String(timestamp.getMonth() + 1).padStart(2, '0');
    const year = timestamp.getFullYear();
    const hours = String(timestamp.getHours()).padStart(2, '0');
    const minutes = String(timestamp.getMinutes()).padStart(2, '0');
    const seconds = String(timestamp.getSeconds()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
  };

  return (
    <>
      <IonHeader translucent>
        <IonToolbar>
          <IonTitle>camera</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={openGallery}>
              <IonImg src="https://iili.io/Ff9Dgwl.png" style={{ width: '24px', height: '24px' }} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent fullscreen className="ion-padding">
        {!isARMode && (
          <div className={`video-container ${isRecording ? 'recording' : ''}`}>
            <video id="video" ref={videoRef} autoPlay playsInline style={{ display: 'none' }} />
            <canvas id="canvas" ref={canvasRef} className={isBlackAndWhite ? 'black-and-white' : ''} />
            {!stream && (
              <div className="camera-placeholder">
                <img src="https://iili.io/FnpuvIf.png" alt="Camera Icon" className="placeholder-icon" />
                <p className="placeholder-text">Clique em iniciar vídeo para abrir a câmera</p>
              </div>
            )}
          </div>
        )}
        {!isARMode && (
          <div className="button-container">
            <IonButton onClick={startCamera}>Iniciar Câmera</IonButton>
            <IonButton onClick={stopCamera}>Parar Câmera</IonButton>
<IonButton onClick={toggleCamera}>Trocar para {facingMode === 'user' ? 'Câmera Traseira' : 'Selfie'}</IonButton>            <IonButton onClick={toggleBlackAndWhite}>Filtro {isBlackAndWhite ? 'Colorido' : 'Preto e Branco'}</IonButton>
            <IonButton color="warning" onClick={takePhoto}>Tirar foto</IonButton>
            <IonItem>
              <IonLabel>Qualidade do Vídeo</IonLabel>
              <IonSelect value={videoQuality} onIonChange={(e) => setVideoQuality(e.detail.value)}>
                <IonSelectOption value="low">Baixa (480p)</IonSelectOption>
                <IonSelectOption value="medium">Média (720p)</IonSelectOption>
                <IonSelectOption value="high">Alta (1080p)</IonSelectOption>
              </IonSelect>
            </IonItem>
            <IonButton color="tertiary" className="settings-button" onClick={openSettings}>Configurações</IonButton>
          </div>
        )}
        <IonButton className="iniciarar" onClick={Iniciarar}>Iniciar AR</IonButton>
        <div className="recording-controls">
          {isRecording && (
            <div className={`recording-timer ${isPaused ? 'blinking' : ''}`}>
              {formatRecordingTime()} / {formatTime(maxRecordingTime)}
            </div>
          )}
          <IonButton color="success" onClick={startRecording} disabled={isRecording || !stream}>Iniciar Gravação</IonButton>
          <IonButton color="warning" onClick={togglePauseRecording} disabled={!isRecording}>
            {isPaused ? 'Despausar Gravação' : 'Pausar Gravação'}
          </IonButton>
          <IonButton color="danger" onClick={stopRecording} disabled={!isRecording}>Encerrar Gravação</IonButton>
        </div>
      </IonContent>

      <IonModal isOpen={isGalleryOpen} onDidDismiss={closeGallery}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Galeria</IonTitle>
            <IonButtons slot="end">
              <IonButton onClick={closeGallery}>Fechar</IonButton>
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">
          <IonList>
            {photos.map((photo, index) => (
              <IonItem key={index}>
                <IonThumbnail slot="start" onClick={() => openPreview(index)}>
                  <img src={photo.url} alt="Photo" />
                  <div className="content-type-icon">
                    <img src="https://iili.io/FukVMH7.png" alt="Photo Icon" />
                  </div>
                </IonThumbnail>
                <IonLabel>
                  <h2>Foto {index + 1}</h2>
                  <p className="photo-timestamp">{formatTimestamp(photo.timestamp)}</p>
                  <p className="photo-size">{formatSize(photo.size)}</p>
                </IonLabel>
                <IonButton slot="end" color="primary" onClick={() => savePhoto(index)}>Baixar</IonButton>
                <IonButton slot="end" color="medium" onClick={() => copyPhoto(index)}>Copiar</IonButton>
                <IonButton slot="end" color="danger" onClick={() => deletePhoto(index)}>Deletar</IonButton>
              </IonItem>
            ))}
            {videos.map((video, index) => (
              <IonItem key={index}>
                <IonThumbnail slot="start" onClick={() => openVideoPreview(index)}>
                  <img src={video.thumbnail} alt="Video Thumbnail" />
                  <div className="content-type-icon">
                    <img src="https://iili.io/Fukjzss.png" alt="Video Icon" />
                  </div>
                </IonThumbnail>
                <IonLabel>
                  <h2>Vídeo {index + 1}</h2>
                  <p className="photo-timestamp">{formatTimestamp(video.timestamp)}</p>
                  <p className="photo-size">{formatSize(video.size)}</p>
                </IonLabel>
                <IonButton slot="end" color="primary" onClick={() => downloadVideo(index)}>Baixar</IonButton>
                <IonButton slot="end" color="medium" onClick={() => copyVideo(index)}>Copiar</IonButton>
                <IonButton slot="end" color="danger" onClick={() => deleteVideo(index)}>Deletar</IonButton>
              </IonItem>
            ))}
          </IonList>
        </IonContent>
      </IonModal>

      <IonModal isOpen={isPreviewOpen} onDidDismiss={closePreview}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Visualizar Foto</IonTitle>
            <IonButtons slot="end">
              <IonButton onClick={closePreview}>Fechar</IonButton>
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
            <img src={selectedPhoto || ''} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} alt="Selected Photo" />
          </div>
        </IonContent>
      </IonModal>

      <IonModal isOpen={isVideoPreviewOpen} onDidDismiss={closeVideoPreview}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Reproduzir Vídeo</IonTitle>
            <IonButtons slot="end">
              <IonButton onClick={closeVideoPreview}>Fechar</IonButton>
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent>
          <video controls src={selectedVideoUrl || ''} style={{ width: '100%', height: 'auto' }} />
        </IonContent>
      </IonModal>

      <IonModal isOpen={isSettingsOpen} onDidDismiss={closeSettings}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Configurações da Câmera</IonTitle>
            <IonButtons slot="end">
              <IonButton onClick={closeSettings}>Fechar</IonButton>
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">
          <IonList>
            <IonItem>
              <IonLabel>Formato de Baixar (Foto)</IonLabel>
              <IonSelect value={photoFormat} onIonChange={onPhotoFormatChange}>
                <IonSelectOption value="png">PNG</IonSelectOption>
                <IonSelectOption value="jpeg">JPEG</IonSelectOption>
              </IonSelect>
            </IonItem>
            <IonItem>
              <IonLabel>Formato de Baixar (Vídeo)</IonLabel>
              <IonSelect value={videoFormat} onIonChange={onVideoFormatChange}>
                <IonSelectOption value="mp4">MP4</IonSelectOption>
                <IonSelectOption value="webm">WEBM</IonSelectOption>
              </IonSelect>
            </IonItem>
            <IonItem>
              <IonLabel>Inverter Horizontalmente</IonLabel>
              <div className="switch">
                <input type="checkbox" className="checkbox" checked={flipHorizontal} onChange={toggleFlipHorizontal} style={{ display: 'none' }} />
                <div className="slider" onClick={toggleFlipHorizontal}></div>
              </div>
            </IonItem>
            <IonItem>
              <IonLabel>Inverter Verticalmente</IonLabel>
              <div className="switch">
                <input type="checkbox" className="checkbox" checked={flipVertical} onChange={toggleFlipVertical} style={{ display: 'none' }} />
                <div className="slider" onClick={toggleFlipVertical}></div>
              </div>
            </IonItem>
            <IonItem>
              <IonLabel>Zoom</IonLabel>
              <IonRange min={1} max={3} step={0.1} value={zoomLevel} onIonChange={onZoomChange} />
            </IonItem>
            <IonItem>
              <IonLabel>Selecionar Dispositivo de Câmera</IonLabel>
              <IonSelect value={selectedDeviceId} onIonChange={onDeviceChange}>
                <IonSelectOption value="">Automático</IonSelectOption>
                {videoDevices.map((device, idx) => (
                  <IonSelectOption key={device.deviceId} value={device.deviceId}>
                    {device.label || `Câmera ${idx + 1}`}
                  </IonSelectOption>
                ))}
              </IonSelect>
            </IonItem>
            <IonButton expand="block" color="medium" onClick={resetSettings}>Restaurar Padrões</IonButton>
          </IonList>
        </IonContent>
      </IonModal>
    </>
  );
};

export default Camera;