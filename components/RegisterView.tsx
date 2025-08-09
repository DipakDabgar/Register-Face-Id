import React, { useState, useRef, useCallback, useEffect } from 'react';
import { User } from '../types';
import { validateFaceImage, ValidationResponse } from '../services/geminiService';
import Spinner from './Spinner';
import { CameraIcon, CheckCircleIcon, ExclamationTriangleIcon, UserIcon, EnvelopeIcon, PhoneIcon, DocumentTextIcon, ArrowPathIcon, UserPlusIcon, IdentificationIcon } from './icons';

interface RegisterViewProps {
  onRegister: (newUser: User) => void;
}

interface InputFieldProps {
  id: string;
  name: string;
  type: string;
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  icon: React.ReactNode;
  required?: boolean;
}

// Moved InputField outside of RegisterView to prevent re-rendering issues.
const InputField: React.FC<InputFieldProps> = ({ id, name, type, placeholder, value, onChange, icon, required }) => (
    <div className="relative">
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
        {icon}
      </div>
      <input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full rounded-md bg-slate-700/50 border-slate-600 py-2 pl-10 pr-4 text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors duration-200"
        required={required}
      />
    </div>
);

const RegisterView: React.FC<RegisterViewProps> = ({ onRegister }) => {
  const [formData, setFormData] = useState({ name: '', email: '', employeeId: '', phone: '', notes: '' });
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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

  const handleCapture = useCallback(() => {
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
        // Reset the transform to prevent it from affecting other canvas operations
        context.setTransform(1, 0, 0, 1, 0, 0);

        const dataUrl = canvas.toDataURL('image/jpeg');
        setCapturedImage(dataUrl.split(',')[1]); // Store only base64 part
        stopCamera();
      }
    }
  }, [stopCamera]);

  const handleRetake = () => {
    setCapturedImage(null);
    setError(null);
    setSuccessMessage(null);
    setIsCameraOn(true);
  };
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capturedImage) {
      setError("Please capture an image first.");
      return;
    }
    if(!formData.name || !formData.email) {
      setError("Name and Email are required fields.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    const result: ValidationResponse = await validateFaceImage(capturedImage);
    
    if (!result.isValid) {
      setIsLoading(false);
      if (result.error === 'API_KEY_MISSING') {
        setError("API Key not found. Please ensure it is configured correctly for your local environment.");
      } else if (result.error === 'API_CALL_FAILED') {
        setError("Could not communicate with the AI service. Please check the console for details.");
      } else {
        setError("Validation failed. Please provide a clearer, single-face image. The AI could not confirm a valid face.");
      }
      return;
    }

    const newUser: User = {
      id: `user-${Date.now()}`,
      ...formData,
      imageBase64: capturedImage,
    };
    onRegister(newUser);
    
    setSuccessMessage("Registration successful! You can now use the Recognize tab.");
    setFormData({ name: '', email: '', employeeId: '', phone: '', notes: '' });
    setCapturedImage(null);
    setIsLoading(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
      <div className="w-full flex flex-col items-center">
        <h3 className="text-lg font-bold text-sky-200 mb-4 tracking-tight">Step 1: Capture Your Face</h3>
        <div className="w-full aspect-square bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center relative shadow-inner border border-slate-700">
          {capturedImage ? (
            <img src={`data:image/jpeg;base64,${capturedImage}`} alt="Captured face" className="w-full h-full object-cover" />
          ) : (
            <video ref={videoRef} autoPlay playsInline muted className={`w-full h-full object-cover -scale-x-100 ${!isCameraOn && 'hidden'}`}></video>
          )}
          {!isCameraOn && !capturedImage && (
             <div className="text-center text-slate-400 p-4">
                <CameraIcon className="mx-auto h-12 w-12 text-slate-500" />
                <p className="mt-2 font-semibold">Camera is off</p>
                <p className="text-sm">Click "Start Camera" to begin.</p>
            </div>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden"></canvas>
        <div className="mt-4 flex space-x-4">
            {!isCameraOn && !capturedImage && (
                <button onClick={() => setIsCameraOn(true)} className="flex items-center gap-2 bg-sky-600 text-white px-4 py-2 rounded-lg font-semibold shadow hover:bg-sky-700 transition-all transform hover:-translate-y-0.5">
                    <CameraIcon className="h-5 w-5" />
                    Start Camera
                </button>
            )}
            {isCameraOn && !capturedImage && (
                 <button onClick={handleCapture} className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg font-semibold shadow hover:bg-green-700 transition-all transform hover:-translate-y-0.5">
                    <CameraIcon className="h-5 w-5" />
                    Capture
                </button>
            )}
            {capturedImage && (
                <button onClick={handleRetake} className="flex items-center gap-2 bg-slate-500 text-white px-4 py-2 rounded-lg font-semibold shadow hover:bg-slate-600 transition-all transform hover:-translate-y-0.5">
                    <ArrowPathIcon className="h-5 w-5" />
                    Retake
                </button>
            )}
        </div>
      </div>

      <div className="w-full">
        <h3 className="text-lg font-bold text-sky-200 mb-4 tracking-tight">Step 2: Enter Your Details</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <InputField id="name" name="name" type="text" placeholder="Full Name" value={formData.name} onChange={handleChange} icon={<UserIcon className="h-5 w-5 text-slate-400"/>} required />
          <InputField id="email" name="email" type="email" placeholder="Email Address" value={formData.email} onChange={handleChange} icon={<EnvelopeIcon className="h-5 w-5 text-slate-400"/>} required />
          <InputField id="employeeId" name="employeeId" type="text" placeholder="Employee ID" value={formData.employeeId} onChange={handleChange} icon={<IdentificationIcon className="h-5 w-5 text-slate-400"/>} />
          <InputField id="phone" name="phone" type="tel" placeholder="Phone Number" value={formData.phone} onChange={handleChange} icon={<PhoneIcon className="h-5 w-5 text-slate-400"/>} />
          <div className="relative">
             <div className="pointer-events-none absolute top-3 left-0 flex items-center pl-3">
                 <DocumentTextIcon className="h-5 w-5 text-slate-400" />
            </div>
            <textarea
              id="notes"
              name="notes"
              placeholder="Extra Info (e.g., department, role)"
              value={formData.notes}
              onChange={handleChange}
              rows={3}
              className="w-full rounded-md bg-slate-700/50 border-slate-600 py-2 pl-10 pr-4 text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors duration-200"
            />
          </div>
          <button
            type="submit"
            disabled={!capturedImage || isLoading}
            className="w-full flex items-center justify-center gap-2 bg-sky-600 text-white px-4 py-3 rounded-lg font-semibold shadow hover:bg-sky-700 transition-all transform hover:-translate-y-0.5 disabled:bg-slate-500 disabled:cursor-not-allowed"
          >
            {isLoading ? <Spinner /> : <UserPlusIcon className="h-5 w-5" />}
            {isLoading ? 'Processing...' : 'Register Profile'}
          </button>

          {error && (
            <div className="mt-4 p-3 bg-red-900/50 border border-red-700 text-red-300 rounded-lg flex items-center gap-3">
              <ExclamationTriangleIcon className="h-5 w-5"/> <span>{error}</span>
            </div>
          )}
          {successMessage && (
            <div className="mt-4 p-3 bg-green-900/50 border border-green-700 text-green-300 rounded-lg flex items-center gap-3">
              <CheckCircleIcon className="h-5 w-5"/> <span>{successMessage}</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

export default RegisterView;