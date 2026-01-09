import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { FluencyFeedback } from '../types';
import { analyzeFluency, generatePracticeText } from '../services/geminiService';
import { MicIcon, StopIcon, AnalyzeIcon, LoadingIcon, BackIcon, RetryIcon } from './icons';

interface FluencyViewProps {
  onGoHome: () => void;
  language: string;
  languageName: string;
}

const FALLBACK_TRANSCRIPT = "The sun is a star at the center of the Solar System. It is by far the most important source of energy for life on Earth.";

const FeedbackDisplay: React.FC<{ feedback: FluencyFeedback }> = ({ feedback }) => (
    <div className="w-full space-y-4 text-left">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-center">
            <div className="p-3 bg-slate-200/50 rounded-lg">
                <p className="text-sm text-slate-500 uppercase">Overall Score</p>
                <p className="text-2xl font-bold text-sky-500">{feedback.overallScore}</p>
            </div>
            <div className="p-3 bg-slate-200/50 rounded-lg">
                <p className="text-sm text-slate-500 uppercase">WPM</p>
                <p className="text-2xl font-bold text-green-500">{feedback.wordsPerMinute}</p>
            </div>
            <div className="p-3 bg-slate-200/50 rounded-lg">
                <p className="text-sm text-slate-500 uppercase">Unnatural Pauses</p>
                <p className="text-2xl font-bold text-yellow-500">{feedback.unnaturalPauses}</p>
            </div>
        </div>
        
        <div className="p-4 bg-slate-100/60 rounded-lg border border-slate-200">
          <h4 className="font-semibold text-sky-500 mb-2">Rhythm & Flow</h4>
          <p className="text-sm text-slate-700">{feedback.rhythmAndFlowFeedback}</p>
        </div>

        {feedback.mispronouncedWords.length > 0 && (
            <div className="p-4 bg-slate-100/60 rounded-lg border border-slate-200">
                <h4 className="font-semibold text-red-500 mb-2">Words to Practice</h4>
                <ul className="list-disc list-inside space-y-1 text-sm">
                    {feedback.mispronouncedWords.map((item, index) => (
                        <li key={index} className="text-slate-700">
                            <strong className="font-semibold">{item.word}:</strong> {item.feedback}
                        </li>
                    ))}
                </ul>
            </div>
        )}

        {feedback.fillerWords.length > 0 && (
            <div className="p-4 bg-slate-100/60 rounded-lg border border-slate-200">
                <h4 className="font-semibold text-yellow-500 mb-2">Filler Words Detected</h4>
                <div className="flex flex-wrap gap-2">
                    {feedback.fillerWords.map((word, index) => (
                        <span key={index} className="px-2 py-1 bg-yellow-500/20 text-yellow-700 text-xs font-mono rounded-md">{word}</span>
                    ))}
                </div>
            </div>
        )}
    </div>
);


export const FluencyView: React.FC<FluencyViewProps> = ({ onGoHome, language, languageName }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FluencyFeedback | null>(null);
  const [transcript, setTranscript] = useState('');
  const [isTranscriptLoading, setIsTranscriptLoading] = useState(true);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const fetchTranscript = async () => {
        setIsTranscriptLoading(true);
        setError(null);
        setFeedback(null);
        setAudioBlob(null);
        try {
            const topic = "science and nature"; // Can be randomized in the future
            const generatedText = await generatePracticeText(topic, languageName);
            setTranscript(generatedText);
        } catch (err: any) {
            setError(`Could not load a new text: ${err.message}. Using a default.`);
            setTranscript(FALLBACK_TRANSCRIPT);
        } finally {
            setIsTranscriptLoading(false);
        }
    };
    fetchTranscript();
  }, [languageName, language]);

  const startRecording = async () => {
    setError(null);
    setAudioBlob(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      mediaRecorderRef.current.ondataavailable = (event) => audioChunksRef.current.push(event.data);
      mediaRecorderRef.current.onstop = () => {
        const completeBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(completeBlob);
        audioChunksRef.current = [];
        stream.getTracks().forEach(track => track.stop());
      };
      audioChunksRef.current = [];
      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setError("Could not access microphone. Please grant permission and try again.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleAnalyze = useCallback(async () => {
    if (!audioBlob) return;
    setIsLoading(true);
    setError(null);
    try {
      const result = await analyzeFluency(audioBlob, transcript, languageName);
      setFeedback(result);
    } catch (err: any) {
      setError(err.message || "An unknown error occurred during analysis.");
    } finally {
      setIsLoading(false);
    }
  }, [audioBlob, transcript, languageName]);
  
  const handleReset = () => {
    setFeedback(null);
    setAudioBlob(null);
    setError(null);
  };

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stream?.getTracks().forEach(track => track.stop());
    };
  }, []);

  return (
    <div className="flex flex-col items-center justify-center text-center h-full relative animate-fade-in">
      <h2 className="text-2xl font-bold text-sky-500 mb-4">Fluency Check</h2>
      
      {!feedback ? (
        <>
          {isTranscriptLoading ? (
             <div className="flex flex-col items-center text-slate-600">
                <LoadingIcon />
                <p className="mt-2 text-lg">Generating a practice text...</p>
             </div>
          ) : (
            <div className="w-full p-6 bg-slate-100/60 rounded-lg shadow-inner border border-slate-200 mb-6">
              <p className="text-sm font-semibold text-sky-500 uppercase tracking-wider mb-2">Read the text below</p>
              <p className="text-lg text-slate-800 text-left leading-relaxed">{transcript}</p>
            </div>
          )}

          {!isTranscriptLoading && (
            <>
              <div className="flex items-center justify-center space-x-4 w-full">
                {!isRecording ? (
                  <button onClick={startRecording} disabled={isLoading} className="flex flex-col items-center justify-center p-4 bg-sky-500 hover:bg-sky-600 text-white rounded-full w-24 h-24 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed transform scale-110 shadow-lg shadow-sky-400/30">
                    <MicIcon />
                    <span className="text-xs mt-2 uppercase font-semibold">Record</span>
                  </button>
                ) : (
                  <button onClick={stopRecording} disabled={isLoading} className="flex flex-col items-center justify-center p-4 bg-red-500 hover:bg-red-600 text-white rounded-full w-24 h-24 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed transform scale-110 shadow-lg shadow-red-400/30 animate-pulse">
                    <StopIcon />
                    <span className="text-xs mt-2 uppercase font-semibold">Stop</span>
                  </button>
                )}
              </div>

              {audioBlob && !isLoading && (
                <div className="mt-6 w-full flex flex-col items-center">
                    <p className="text-green-600 mb-4">Recording complete! Ready to analyze.</p>
                    <button onClick={handleAnalyze} className="flex items-center justify-center px-8 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-lg transition-all duration-200 shadow-lg shadow-green-400/30">
                      <AnalyzeIcon />
                      <span className="ml-2">Analyze Fluency</span>
                    </button>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <div className="w-full flex flex-col items-center">
            <h3 className="text-xl font-bold mb-4">Your Fluency Report</h3>
            <FeedbackDisplay feedback={feedback} />
            <button onClick={handleReset} className="mt-6 flex items-center justify-center px-6 py-2 bg-slate-500 hover:bg-slate-600 text-white font-bold rounded-lg transition-colors">
                <RetryIcon />
                <span className="ml-2">Practice Again</span>
            </button>
        </div>
      )}

      {isLoading && (
        <div className="mt-8 flex flex-col items-center text-slate-600">
            <LoadingIcon />
            <p className="mt-2 text-lg animate-pulse">Analyzing your fluency...</p>
        </div>
      )}
      
      {error && <p className="mt-6 text-red-600 bg-red-200/50 p-3 rounded-lg">{error}</p>}
      
      <div className="mt-12 w-full flex justify-center border-t border-slate-200 pt-6">
        <button onClick={onGoHome} className="flex items-center gap-2 px-6 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg transition-colors" aria-label="Go back to home">
          <BackIcon />
          Back to Home
        </button>
      </div>
    </div>
  );
};