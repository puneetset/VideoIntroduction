
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AppState, FeedbackData, CandidateInfo } from './types';
import { Layout } from './components/Layout';
import { analyzeIntroduction } from './services/geminiService';

const App: React.FC = () => {
  const [step, setStep] = useState<AppState>(AppState.WELCOME);
  const [candidate, setCandidate] = useState<CandidateInfo>({ name: '', role: '' });
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [timer, setTimer] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);

  const startStream = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 1280, height: 720, facingMode: 'user' }, 
        audio: true 
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setStep(AppState.RECORDING);
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Please allow camera and microphone access to proceed.");
    }
  };

  const startRecording = () => {
    if (!stream) return;
    chunksRef.current = [];
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      setRecordedBlob(blob);
      setVideoUrl(URL.createObjectURL(blob));
      setStep(AppState.REVIEW);
    };

    recorder.start();
    setIsRecording(true);
    setTimer(0);
    timerIntervalRef.current = window.setInterval(() => {
      setTimer(prev => prev + 1);
    }, 1000);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    }
  };

  const captureFrames = (videoElement: HTMLVideoElement): string[] => {
    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth;
    canvas.height = videoElement.videoHeight;
    const ctx = canvas.getContext('2d');
    const frames: string[] = [];

    if (ctx) {
      // Capture 3 frames at different points
      for (let i = 0; i < 3; i++) {
        ctx.drawImage(videoElement, 0, 0);
        frames.push(canvas.toDataURL('image/jpeg', 0.8));
      }
    }
    return frames;
  };

  const handleAnalyze = async () => {
    if (!videoRef.current) return;
    setIsAnalyzing(true);
    setStep(AppState.ANALYSIS);
    
    try {
      const frames = captureFrames(videoRef.current);
      const result = await analyzeIntroduction(frames, "Video introduction for candidate: " + candidate.name);
      setFeedback(result);
    } catch (err) {
      console.error("Analysis failed:", err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderWelcome = () => (
    <div className="flex flex-col items-center text-center space-y-6 animate-fadeIn">
      <div className="w-20 h-20 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      </div>
      <h2 className="text-3xl font-bold text-slate-800">Record Your Introduction</h2>
      <p className="text-slate-600 max-w-lg leading-relaxed">
        Let our clients get to know you! Record a short (up to 2-minute) video introduction. Our AI will help you review your performance before you submit.
      </p>
      
      <div className="w-full max-w-sm space-y-4">
        <div className="text-left">
          <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name</label>
          <input 
            type="text" 
            placeholder="John Doe" 
            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
            value={candidate.name}
            onChange={(e) => setCandidate({ ...candidate, name: e.target.value })}
          />
        </div>
        <div className="text-left">
          <label className="block text-sm font-semibold text-slate-700 mb-1">Role Applying For</label>
          <input 
            type="text" 
            placeholder="Senior Developer" 
            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
            value={candidate.role}
            onChange={(e) => setCandidate({ ...candidate, role: e.target.value })}
          />
        </div>
      </div>

      <button 
        disabled={!candidate.name || !candidate.role}
        onClick={startStream}
        className="w-full max-w-xs bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold py-4 rounded-xl shadow-lg shadow-blue-500/20 transition-all transform hover:-translate-y-1"
      >
        Start Camera
      </button>
    </div>
  );

  const renderRecording = () => (
    <div className="space-y-6">
      <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video shadow-2xl ring-4 ring-slate-100">
        <video 
          ref={videoRef} 
          autoPlay 
          muted 
          playsInline 
          className="w-full h-full object-cover"
        />
        
        {isRecording && (
          <div className="absolute top-4 right-4 flex items-center space-x-2 bg-red-600 text-white px-3 py-1 rounded-full text-sm font-bold animate-pulse">
            <span className="w-2 h-2 bg-white rounded-full"></span>
            <span>{formatTime(timer)}</span>
          </div>
        )}
      </div>

      <div className="flex justify-center space-x-4">
        {!isRecording ? (
          <button 
            onClick={startRecording}
            className="bg-red-600 hover:bg-red-700 text-white px-8 py-4 rounded-full font-bold shadow-xl shadow-red-500/30 flex items-center space-x-2 transition-all transform hover:scale-105"
          >
            <span className="w-4 h-4 bg-white rounded-full"></span>
            <span>Record Introduction</span>
          </button>
        ) : (
          <button 
            onClick={stopRecording}
            className="bg-slate-800 hover:bg-slate-900 text-white px-8 py-4 rounded-full font-bold shadow-xl flex items-center space-x-2 transition-all transform hover:scale-105"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clipRule="evenodd" />
            </svg>
            <span>Stop Recording</span>
          </button>
        )}
      </div>
    </div>
  );

  const renderReview = () => (
    <div className="space-y-6">
      <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video shadow-2xl">
        <video 
          src={videoUrl || undefined} 
          controls 
          className="w-full h-full object-cover"
        />
      </div>

      <div className="flex flex-col md:flex-row justify-center items-center space-y-4 md:space-y-0 md:space-x-4">
        <button 
          onClick={() => {
            setRecordedBlob(null);
            setVideoUrl(null);
            setStep(AppState.RECORDING);
          }}
          className="w-full md:w-auto px-8 py-4 rounded-xl border-2 border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-colors"
        >
          Retake Video
        </button>
        <button 
          onClick={handleAnalyze}
          className="w-full md:w-auto bg-blue-600 hover:bg-blue-700 text-white px-10 py-4 rounded-xl font-bold shadow-xl shadow-blue-500/20 transition-all transform hover:-translate-y-1 flex items-center justify-center space-x-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
          <span>AI Feedback & Submit</span>
        </button>
      </div>
    </div>
  );

  const renderAnalysis = () => (
    <div className="flex flex-col items-center justify-center py-12 space-y-8 text-center">
      {isAnalyzing ? (
        <>
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <div className="space-y-2">
            <h3 className="text-2xl font-bold text-slate-800">Analyzing Your Intro</h3>
            <p className="text-slate-500">Our AI recruiter is reviewing your delivery and clarity...</p>
          </div>
        </>
      ) : feedback ? (
        <div className="w-full space-y-8 animate-fadeIn">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-blue-50 p-6 rounded-2xl text-left border border-blue-100">
              <h4 className="text-blue-900 font-bold mb-2 flex items-center">
                <span className="mr-2 italic">Summary</span>
              </h4>
              <p className="text-blue-800 leading-relaxed">{feedback.summary}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col items-center justify-center shadow-sm">
                <span className="text-4xl font-black text-blue-600">{feedback.confidenceScore}/10</span>
                <span className="text-xs font-bold text-slate-400 uppercase mt-2">Confidence</span>
              </div>
              <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col items-center justify-center shadow-sm">
                <span className="text-4xl font-black text-green-600">{feedback.clarityScore}/10</span>
                <span className="text-xs font-bold text-slate-400 uppercase mt-2">Clarity</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
            <div className="space-y-3">
              <h5 className="font-bold text-slate-700">Key Highlights</h5>
              <ul className="space-y-2">
                {feedback.keyPoints.map((point, i) => (
                  <li key={i} className="flex items-start space-x-2 text-slate-600">
                    <span className="text-green-500 mt-1">✓</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-3">
              <h5 className="font-bold text-slate-700">Recruiter Suggestions</h5>
              <ul className="space-y-2">
                {feedback.suggestions.map((sug, i) => (
                  <li key={i} className="flex items-start space-x-2 text-slate-600">
                    <span className="text-blue-500 mt-1">→</span>
                    <span>{sug}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-100 flex justify-center space-x-4">
             <button 
              onClick={() => setStep(AppState.REVIEW)}
              className="px-6 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold"
            >
              Go Back
            </button>
            <button 
              onClick={() => setStep(AppState.SUCCESS)}
              className="bg-blue-600 text-white px-10 py-3 rounded-xl font-bold shadow-lg"
            >
              Confirm & Submit to Recruiter
            </button>
          </div>
        </div>
      ) : (
        <p>Something went wrong. Please try again.</p>
      )}
    </div>
  );

  const renderSuccess = () => (
    <div className="flex flex-col items-center text-center space-y-6 py-12 animate-fadeIn">
      <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <h2 className="text-4xl font-black text-slate-800">Application Submitted!</h2>
      <p className="text-slate-600 max-w-md">
        Thanks, {candidate.name}! Your video introduction for the {candidate.role} role has been successfully shared with our hiring team.
      </p>
      <div className="pt-6">
        <button 
          onClick={() => window.location.reload()}
          className="text-blue-600 font-bold hover:underline"
        >
          Back to Careers Page
        </button>
      </div>
    </div>
  );

  return (
    <Layout title={step === AppState.RECORDING ? "Live Recording" : step === AppState.ANALYSIS ? "AI Recruiter" : "Video Application"}>
      {step === AppState.WELCOME && renderWelcome()}
      {step === AppState.RECORDING && renderRecording()}
      {step === AppState.REVIEW && renderReview()}
      {step === AppState.ANALYSIS && renderAnalysis()}
      {step === AppState.SUCCESS && renderSuccess()}
    </Layout>
  );
};

export default App;
