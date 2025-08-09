import React, { useState, useRef, useCallback, useEffect } from 'react';
import { User } from '../types';
import { findMatchingFace, RecognitionResponse } from '../services/geminiService';
import Spinner from './Spinner';
import { CameraIcon, FaceIdIcon, UserIcon, EnvelopeIcon, PhoneIcon, DocumentTextIcon, ArrowPathIcon, QuestionMarkCircleIcon, XCircleIcon, ExclamationTriangleIcon, IdentificationIcon } from './icons';

interface RecognizeViewProps {
  registeredUsers: User[];
}

const RecognizeView: React.FC<RecognizeViewProps> = ({ registeredUsers }) => {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<'idle' | 'not_found' | 'spoof_detected' | User>('idle');
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startCamera = useCallback(async () => {
    setError(null);
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { aspectRatio: 1, facingMode: 'user' } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing camera: ", err);
        setError("Could not access the camera. Please check permissions and try again.");
        setIsCameraOn(false); // Reset state on failure
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  }, []);
  
  useEffect(() => {
    if (isCameraOn) {
      startCamera();
    }
    // Cleanup function that runs when component unmounts or isCameraOn becomes false
    return () => {
        if (videoRef.current && videoRef.current.srcObject) {
            const stream = videoRef.current.srcObject as MediaStream;
            stream.getTracks().forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }
    };
  }, [isCameraOn, startCamera]);


  const handleCaptureAndRecognize = useCallback(async () => {
    setError(null);
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (context) {
        // Flip the context horizontally to counteract the video's mirror effect
        context.translate(canvas.width, 0);
        context.scale(-1, 1);
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        // Reset the transform
        context.setTransform(1, 0, 0, 1, 0, 0);

        const dataUrl = canvas.toDataURL('image/jpeg');
        const base64Image = dataUrl.split(',')[1];
        setCapturedImage(base64Image);
        stopCamera();

        if (registeredUsers.length === 0) {
            setResult('not_found');
            return;
        }

        setIsLoading(true);
        const recognitionResult: RecognitionResponse = await findMatchingFace(base64Image, registeredUsers);
        setIsLoading(false);

        if (recognitionResult.error) {
            if (recognitionResult.error === 'API_KEY_MISSING') {
                setError("API Key not found. Please ensure it is configured correctly for your local environment.");
            } else {
                setError("Recognition failed. Could not communicate with the AI service.");
            }
            setResult('idle'); // Reset result state on error
            return;
        }

        if (recognitionResult.matchIndex === -2) {
          setResult('spoof_detected');
        } else if (recognitionResult.matchIndex >= 0 && recognitionResult.matchIndex < registeredUsers.length) {
          setResult(registeredUsers[recognitionResult.matchIndex]);
        } else {
          setResult('not_found');
        }
      }
    }
  }, [stopCamera, registeredUsers]);
  
  const handleReset = () => {
    setCapturedImage(null);
    setResult('idle');
    setError(null);
    setIsCameraOn(true);
  };
  
  const UserDetailRow = ({ icon, label, value }: {icon: React.ReactNode, label: string, value: string}) => (
    <div className="flex items-start py-3 border-b border-slate-700 last:border-b-0">
        <div className="text-sky-500 mr-4 mt-1 flex-shrink-0">{icon}</div>
        <div>
            <p className="text-sm font-semibold text-slate-400">{label}</p>
            <p className="text-md text-slate-100">{value || 'N/A'}</p>
        </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
      <div className="w-full flex flex-col items-center">
        <h3 className="text-lg font-bold text-sky-200 mb-4 tracking-tight">Scan Your Face for Recognition</h3>
        <div className="w-full aspect-square bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center relative shadow-inner border border-slate-700">
           {capturedImage ? (
            <img src={`data:image/jpeg;base64,${capturedImage}`} alt="Captured face for recognition" className="w-full h-full object-cover" />
          ) : (
            <video ref={videoRef} autoPlay playsInline muted className={`w-full h-full object-cover -scale-x-100 ${!isCameraOn && 'hidden'}`}></video>
          )}
          {!isCameraOn && !capturedImage && (
             <div className="text-center text-slate-400 p-4">
                <CameraIcon className="mx-auto h-12 w-12 text-slate-500" />
                <p className="mt-2 font-semibold">Ready to Scan</p>
                <p className="text-sm">Position your face in the frame and start the camera.</p>
            </div>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden"></canvas>
        <div className="mt-4 flex flex-col items-center gap-2">
             <div className="flex space-x-4">
                {result === 'idle' || result === 'spoof_detected' || result === 'not_found' ? (
                    isCameraOn ? (
                        <button onClick={handleCaptureAndRecognize} disabled={isLoading} className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg font-semibold shadow hover:bg-green-700 transition-all transform hover:-translate-y-0.5 disabled:bg-slate-500">
                            <FaceIdIcon className="h-5 w-5" />
                            Recognize
                        </button>
                    ) : (
                        <button onClick={() => setIsCameraOn(true)} className="flex items-center gap-2 bg-sky-600 text-white px-4 py-2 rounded-lg font-semibold shadow hover:bg-sky-700 transition-all transform hover:-translate-y-0.5">
                            <CameraIcon className="h-5 w-5" />
                            Start Camera
                        </button>
                    )
                ) : (
                    <button onClick={handleReset} className="flex items-center gap-2 bg-slate-500 text-white px-4 py-2 rounded-lg font-semibold shadow hover:bg-slate-600 transition-all transform hover:-translate-y-0.5">
                        <ArrowPathIcon className="h-5 w-5" />
                        Scan Again
                    </button>
                )}
             </div>
             {error && (
                <div className="mt-2 p-3 bg-red-900/50 border border-red-700 text-red-300 rounded-lg flex items-center gap-3 text-sm">
                  <ExclamationTriangleIcon className="h-5 w-5"/> <span>{error}</span>
                </div>
              )}
        </div>
      </div>
      
      <div className="w-full">
         <h3 className="text-lg font-bold text-sky-200 mb-4 tracking-tight">Recognition Result</h3>
         <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-6 min-h-[300px] flex items-center justify-center shadow-sm">
            {isLoading && (
                <div className="text-center text-slate-300">
                    <Spinner />
                    <p className="mt-4 font-semibold">Analyzing... Please wait.</p>
                </div>
            )}
            {!isLoading && result === 'idle' && (
                <div className="text-center text-slate-400">
                    <QuestionMarkCircleIcon className="mx-auto h-12 w-12 text-slate-500"/>
                    <p className="mt-2 font-semibold">Awaiting Scan</p>
                    <p className="text-sm">Your details will appear here once you are recognized.</p>
                </div>
            )}
            {!isLoading && result === 'spoof_detected' && (
                <div className="text-center text-orange-400">
                    <ExclamationTriangleIcon className="mx-auto h-12 w-12"/>
                    <p className="mt-2 font-semibold">Liveness Check Failed</p>
                    <p className="text-sm text-slate-400">Please use a live camera view, not a photograph or screen.</p>
                </div>
            )}
            {!isLoading && result === 'not_found' && (
                <div className="text-center text-red-400">
                    <XCircleIcon className="mx-auto h-12 w-12"/>
                    <p className="mt-2 font-semibold">Match Not Found</p>
                    <p className="text-sm text-slate-400">We couldn't find a matching profile. Please try again or register.</p>
                </div>
            )}
            {!isLoading && typeof result === 'object' && result !== null && (
                <div className="w-full">
                     <UserDetailRow icon={<UserIcon className="h-5 w-5" />} label="Name" value={result.name} />
                     <UserDetailRow icon={<IdentificationIcon className="h-5 w-5" />} label="Employee ID" value={result.employeeId} />
                     <UserDetailRow icon={<EnvelopeIcon className="h-5 w-5" />} label="Email" value={result.email} />
                     <UserDetailRow icon={<PhoneIcon className="h-5 w-5" />} label="Phone" value={result.phone} />
                     <UserDetailRow icon={<DocumentTextIcon className="h-5 w-5" />} label="Extra Info" value={result.notes} />
                </div>
            )}
         </div>
      </div>
    </div>
  );
};

export default RecognizeView;