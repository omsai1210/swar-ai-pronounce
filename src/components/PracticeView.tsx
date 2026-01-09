import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Feedback, PracticePhrase, Language } from '../types';
import { analyzePronunciation, generateTextToSpeech } from '../services/geminiService';
import { ListenIcon, MicIcon, StopIcon, AnalyzeIcon, LoadingIcon, BackIcon } from './icons';

type Difficulty = 'all' | 'easy' | 'medium' | 'hard';

interface PracticeViewProps {
  phrase: PracticePhrase;
  onAnalysisComplete: (feedback: Feedback, practicedPhrase: PracticePhrase) => void;
  language: Language;
  onGoHome: () => void;
  difficultyFilter: Difficulty;
  onDifficultyChange: (difficulty: Difficulty) => void;
}

const difficultyLevels: {key: Difficulty, label: string}[] = [
    {key: 'all', label: 'All'},
    {key: 'easy', label: 'Easy'},
    {key: 'medium', label: 'Medium'},
    {key: 'hard', label: 'Hard'},
];

// --- Audio Decoding Utilities ---
// Decodes a base64 string into a Uint8Array.
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Decodes raw PCM audio data into an AudioBuffer for playback.
async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}


export const PracticeView: React.FC<PracticeViewProps> = ({ phrase, onAnalysisComplete, language, onGoHome, difficultyFilter, onDifficultyChange }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);

  const canRecord = !!phrase;
  const ttsGender = language.accents[0]?.ttsGender;

  // Initialize AudioContext on first user interaction (or component mount)
  useEffect(() => {
    if (!audioContextRef.current) {
      try {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      } catch (e) {
        console.error("AudioContext not supported", e);
        setError("Audio playback is not supported on this browser.");
      }
    }
    // Cleanup on unmount
    return () => {
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
    };
  }, []);

  const handleListen = async () => {
    if (!ttsGender) {
      setError("Text-to-speech is not available for this language.");
      return;
    }
    if (!audioContextRef.current) {
        setError("Audio context not initialized.");
        return;
    }
    setError(null);
    setIsListening(true);
    
    try {
        const base64Audio = await generateTextToSpeech(phrase.text, language.code, ttsGender);
        // Gemini TTS returns raw PCM data at 24000Hz, mono.
        const audioBuffer = await decodeAudioData(decode(base64Audio), audioContextRef.current, 24000, 1);
        
        const source = audioContextRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContextRef.current.destination);
        source.start();
        source.onended = () => {
            setIsListening(false);
        };
    } catch (err: any) {
        setError(err.message || "Could not play audio.");
        setIsListening(false);
    }
  };


  const startRecording = async () => {
    setError(null);
    setAudioBlob(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };
      mediaRecorderRef.current.onstop = () => {
        const completeBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(completeBlob);
        audioChunksRef.current = [];
        // Stop all tracks to turn off the mic indicator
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
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleAnalyze = useCallback(async () => {
    if (!audioBlob) return;
    setIsLoading(true);
    setError(null);
    try {
      const feedback = await analyzePronunciation(audioBlob, phrase.text, language.name);
      onAnalysisComplete(feedback, phrase);
    } catch (err: any) {
      setError(err.message || "An unknown error occurred during analysis.");
    } finally {
      setIsLoading(false);
    }
  }, [audioBlob, onAnalysisComplete, language.name, phrase]);

  // Cleanup media recorder on unmount
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.stream) {
        mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Reset audio blob when phrase changes
  useEffect(() => {
    setAudioBlob(null);
    setIsRecording(false);
    setError(null);
  }, [phrase]);

  return (
    <div className="flex flex-col items-center justify-center text-center h-full relative animate-fade-in">
        <div className="mb-6 flex justify-center p-1 bg-slate-200 rounded-lg" role="group" aria-label="Select difficulty">
          {difficultyLevels.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => onDifficultyChange(key)}
              className={`px-3 py-1 text-xs sm:text-sm font-semibold rounded-md transition-colors ${
                difficultyFilter === key
                  ? 'bg-white shadow text-slate-800'
                  : 'text-slate-600'
              }`}
              aria-pressed={difficultyFilter === key}
            >
              {label}
            </button>
          ))}
        </div>

      {phrase ? (
        <div className="w-full p-6 bg-slate-100/60 rounded-lg shadow-lg border border-slate-200">
            <p className="text-sm font-semibold text-sky-500 uppercase tracking-wider">Practice Phrase</p>
            <p className="text-2xl sm:text-3xl font-light my-2 text-slate-900">{phrase.text}</p>
            {phrase.meaning && (
                <p className="text-base sm:text-lg italic text-slate-500 mb-2">"{phrase.meaning}"</p>
            )}
            {phrase.pronunciation && (
                <p className="text-lg sm:text-xl font-mono text-cyan-600/80 mb-4 tracking-tight">{phrase.pronunciation}</p>
            )}
            <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                phrase.difficulty === 'easy' ? 'bg-green-500/20 text-green-600' :
                phrase.difficulty === 'medium' ? 'bg-yellow-500/20 text-yellow-600' : 
                'bg-red-500/20 text-red-600'
            }`}>
                {phrase.difficulty.charAt(0).toUpperCase() + phrase.difficulty.slice(1)}
            </span>
        </div>
      ) : (
        <div className="w-full p-6 bg-slate-100/60 rounded-lg shadow-lg border border-slate-200">
            <p className="text-lg text-slate-500">No phrases found for this difficulty.</p>
            <p className="text-sm text-slate-400">Please select another level.</p>
        </div>
      )}

      <div className="mt-8 flex items-center justify-center gap-4 w-full">
            <button onClick={handleListen} disabled={isLoading || isRecording || !canRecord || !ttsGender || isListening} className="flex flex-col items-center justify-center p-4 bg-slate-200 hover:bg-slate-300 rounded-full w-24 h-24 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed relative">
              {isListening ? <LoadingIcon /> : <ListenIcon />}
              <span className="text-xs mt-2 uppercase font-semibold">Listen</span>
            </button>
            
            {!isRecording ? (
              <button onClick={startRecording} disabled={isLoading || !canRecord} className="flex flex-col items-center justify-center p-4 bg-sky-500 hover:bg-sky-600 text-white rounded-full w-24 h-24 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed transform scale-110 shadow-lg shadow-sky-400/30">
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

      {!ttsGender && <p className="text-xs text-slate-400 mt-2">"Listen" feature not available for this language.</p>}


      {audioBlob && !isLoading && (
         <div className="mt-8 w-full flex flex-col items-center">
            <p className="text-green-600 mb-4">Recording complete! Ready to analyze.</p>
            <button onClick={handleAnalyze} className="flex items-center justify-center px-8 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-lg transition-all duration-200 shadow-lg shadow-green-400/30">
              <AnalyzeIcon />
              <span className="ml-2">Analyze Pronunciation</span>
            </button>
         </div>
      )}

      {isLoading && (
        <div className="mt-8 flex flex-col items-center text-slate-600">
            <LoadingIcon />
            <p className="mt-2 text-lg animate-pulse">Analyzing your speech...</p>
            <p className="text-sm text-slate-500">This may take a moment.</p>
        </div>
      )}

      {error && <p className="mt-6 text-red-600 bg-red-200/50 p-3 rounded-lg">{error}</p>}
      
      <div className="mt-12 w-full flex justify-center">
        <button 
          onClick={onGoHome} 
          className="flex items-center gap-2 px-6 py-2 bg-slate-500 hover:bg-slate-600 text-white font-bold rounded-lg transition-colors"
          aria-label="Go back to home"
        >
          <BackIcon />
          Back to Home
        </button>
      </div>
    </div>
  );
};