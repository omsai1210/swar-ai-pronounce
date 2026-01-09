import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { VoiceTwinFeedback } from '../types';
import { analyzeVoiceForTwin, generatePracticeText, generateSpokenFeedback, generateTextToSpeech } from '../services/geminiService';
import { MicIcon, StopIcon, LoadingIcon, BackIcon, RetryIcon, ListenIcon } from './icons';
import { LANGUAGES_CONFIG } from '../constants';

// FIX: Added missing interface definition for component props.
interface VoiceTwinViewProps {
  onGoHome: () => void;
  language: string;
  languageName: string;
  userName: string;
}

const MIN_RECORDING_SEC = 45;
const MAX_RECORDING_SEC = 90;
const FALLBACK_TRANSCRIPT = "To create a voice twin, the system needs to understand the unique characteristics of your speech. Please read the following text clearly and at a natural pace. This sample will be used to analyze your pitch, rhythm, and intonation.";

// FIX: Replaced incorrect WAV audio decoder with a PCM decoder to correctly handle Gemini TTS output.
// --- Audio Decoding Utilities ---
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


export const VoiceTwinView: React.FC<VoiceTwinViewProps> = ({ onGoHome, language, languageName, userName }) => {
  const [viewState, setViewState] = useState<'initial' | 'recording' | 'analyzing' | 'complete'>('initial');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<VoiceTwinFeedback | null>(null);
  const [transcript, setTranscript] = useState('');
  const [isTranscriptLoading, setIsTranscriptLoading] = useState(true);
  const [spokenFeedback, setSpokenFeedback] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Initialize AudioContext
  useEffect(() => {
    if (!audioContextRef.current) {
      try {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      } catch (e) {
        console.error("AudioContext not supported", e);
        setError("Audio playback is not supported on this browser.");
      }
    }
    return () => {
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
    };
  }, []);
  
  const cleanupRecorder = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.stream) {
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  };
  
  useEffect(() => {
    const fetchTranscript = async () => {
        setIsTranscriptLoading(true);
        setError(null);
        setAudioBlob(null);
        setFeedback(null);
        setSpokenFeedback('');
        try {
            const topic = "self-introduction and daily life";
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
  }, [languageName]);

  const startRecording = async () => {
    setError(null);
    setAudioBlob(null);
    setRecordingTime(0);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      mediaRecorderRef.current.ondataavailable = (event) => audioChunksRef.current.push(event.data);
      mediaRecorderRef.current.onstop = () => {
        const completeBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(completeBlob);
        audioChunksRef.current = [];
        cleanupRecorder();
      };
      audioChunksRef.current = [];
      mediaRecorderRef.current.start();
      setViewState('recording');
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err) {
      setError("Could not access microphone. Please grant permission.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setViewState('initial');
  };

  const handleAnalyze = useCallback(async () => {
    if (!audioBlob) return;
    setViewState('analyzing');
    setError(null);
    try {
      const result = await analyzeVoiceForTwin(audioBlob, languageName);
      setFeedback(result);
      const spokenMsg = await generateSpokenFeedback(result, userName, languageName);
      setSpokenFeedback(spokenMsg);
      // view state will be set to 'complete' by useEffect when spokenFeedback is set
    } catch (err: any) {
      setError(err.message || "An unknown error occurred.");
      setViewState('initial');
    }
  }, [audioBlob, languageName, userName]);

  const playAudioFromText = useCallback(async (text: string) => {
      if (isSpeaking || !audioContextRef.current) return;
      setIsSpeaking(true);
      setError(null);
      try {
          const langConfig = LANGUAGES_CONFIG.find(l => l.name === languageName);
          const langCode = langConfig?.code || 'en';
          const ttsGender = langConfig?.accents[0]?.ttsGender || 'female';
          const base64Audio = await generateTextToSpeech(text, langCode, ttsGender);
          // FIX: Used the correct PCM decoder with the appropriate sample rate and channel count.
          const audioBuffer = await decodeAudioData(decode(base64Audio), audioContextRef.current, 24000, 1);
          const source = audioContextRef.current.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(audioContextRef.current.destination);
          source.start();
          source.onended = () => setIsSpeaking(false);
      } catch (err: any) {
          setError(err.message || "Could not play audio.");
          setIsSpeaking(false);
      }
  }, [isSpeaking, languageName]);

  const playVoiceTwin = () => {
    playAudioFromText(transcript);
  };

  const handleReset = () => {
    setViewState('initial');
    setAudioBlob(null);
    setFeedback(null);
    setError(null);
    setRecordingTime(0);
    setSpokenFeedback('');
  };
  
  useEffect(() => {
    // Auto-stop recording
    if (viewState === 'recording' && recordingTime >= MAX_RECORDING_SEC) {
      stopRecording();
    }
    // Speak feedback when it arrives and move to complete view
    if (spokenFeedback && viewState !== 'complete') {
        setViewState('complete');
        playAudioFromText(spokenFeedback);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewState, recordingTime, spokenFeedback]);

  // Cleanup effect on unmount
  useEffect(() => {
    return cleanupRecorder;
  }, []);

  const renderContent = () => {
    switch(viewState) {
        case 'analyzing':
            return (
                <div className="flex flex-col items-center text-slate-600">
                    <LoadingIcon />
                    <p className="mt-2 text-lg animate-pulse">Building your Voice Twin...</p>
                    <p className="text-sm text-slate-500">This may take a few moments.</p>
                </div>
            );
        case 'complete':
            return (
                feedback && audioBlob && (
                    <div className="w-full flex flex-col items-center gap-4 text-left">
                        <h3 className="text-xl font-bold text-center">Your Voice Analysis</h3>
                        
                        {spokenFeedback && (
                          <div className="w-full p-4 bg-fuchsia-100 rounded-lg border border-fuchsia-300 flex items-center justify-between">
                              <div>
                                <h4 className="font-semibold text-fuchsia-600 mb-1">AI Coach Message</h4>
                                <p className="text-sm italic text-slate-700">"{spokenFeedback}"</p>
                              </div>
                              <button onClick={() => playAudioFromText(spokenFeedback)} disabled={isSpeaking} className="p-2 rounded-full hover:bg-fuchsia-200/50 disabled:opacity-50 transition-colors">
                                  {isSpeaking ? <LoadingIcon className="h-6 w-6 text-fuchsia-600" /> : <ListenIcon className="h-6 w-6 text-fuchsia-600" />}
                              </button>
                          </div>
                        )}

                        <div className="w-full p-4 grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-100/60 rounded-lg border border-slate-200">
                            <div>
                                <p className="font-semibold mb-2">Your Recording</p>
                                <audio controls src={URL.createObjectURL(audioBlob)} className="w-full"></audio>
                            </div>
                            <div>
                                <p className="font-semibold mb-2">Your Voice Twin</p>
                                <button onClick={playVoiceTwin} disabled={isSpeaking} className="w-full flex items-center justify-center px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white font-bold rounded-lg transition-colors disabled:opacity-50">
                                    {isSpeaking ? <LoadingIcon className="h-6 w-6" /> : <ListenIcon className="h-6 w-6" />} <span className="ml-2">Play Perfect Pronunciation</span>
                                </button>
                                <p className="text-xs text-slate-400 mt-1">Uses a standard native voice for comparison.</p>
                            </div>
                        </div>

                        <div className="w-full p-4 bg-slate-100/60 rounded-lg border border-slate-200">
                            <h4 className="font-semibold text-sky-500 mb-2">Key Areas for Improvement</h4>
                            <ul className="list-disc list-inside space-y-1 text-sm">
                                {feedback.keyAreasForImprovement.map((tip, i) => <li key={i} className="text-slate-700">{tip}</li>)}
                            </ul>
                        </div>

                        <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="p-3 bg-slate-100/60 rounded-lg border border-slate-200">
                                <h4 className="font-semibold text-sky-500 mb-1">Pitch</h4>
                                <p className="text-sm text-slate-700">{feedback.pitchAnalysis}</p>
                            </div>
                            <div className="p-3 bg-slate-100/60 rounded-lg border border-slate-200">
                                <h4 className="font-semibold text-sky-500 mb-1">Speed</h4>
                                <p className="text-sm text-slate-700">{feedback.speedAnalysis}</p>
                            </div>
                            <div className="p-3 bg-slate-100/60 rounded-lg border border-slate-200">
                                <h4 className="font-semibold text-sky-500 mb-1">Intonation</h4>
                                <p className="text-sm text-slate-700">{feedback.intonationAnalysis}</p>
                            </div>
                        </div>

                        <button onClick={handleReset} className="mt-4 flex items-center justify-center px-6 py-2 bg-slate-500 hover:bg-slate-600 text-white font-bold rounded-lg transition-colors">
                            <RetryIcon /> <span className="ml-2">Start Over</span>
                        </button>
                    </div>
                )
            );
        case 'initial':
        case 'recording':
        default:
            const progress = Math.min((recordingTime / MIN_RECORDING_SEC) * 100, 100);
            return (
                <>
                    {isTranscriptLoading ? (
                        <div className="flex flex-col items-center text-slate-600">
                            <LoadingIcon />
                            <p className="mt-2 text-lg">Generating a practice text...</p>
                        </div>
                    ) : (
                      <>
                        <div className="w-full p-6 bg-slate-100/60 rounded-lg shadow-inner border border-slate-200 mb-6">
                            <p className="text-sm font-semibold text-sky-500 uppercase tracking-wider mb-2">Read the text below for at least {MIN_RECORDING_SEC} seconds</p>
                            <p className="text-base text-slate-800 text-left leading-relaxed max-h-40 overflow-y-auto">{transcript}</p>
                        </div>
                        
                        {viewState === 'recording' && (
                            <div className="w-full my-4">
                                <div className="w-full bg-slate-200 rounded-full h-2.5">
                                    <div className="bg-sky-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${progress}%` }}></div>
                                </div>
                                <p className="text-center text-lg mt-2 font-mono">{recordingTime}s / {MIN_RECORDING_SEC}s (min)</p>
                            </div>
                        )}

                        <div className="flex items-center justify-center space-x-4 w-full">
                            {viewState !== 'recording' ? (
                            <button onClick={startRecording} className="flex flex-col items-center justify-center p-4 bg-sky-500 hover:bg-sky-600 text-white rounded-full w-24 h-24 transition-all duration-200 transform scale-110 shadow-lg">
                                <MicIcon /> <span className="text-xs mt-2 uppercase font-semibold">Record</span>
                            </button>
                            ) : (
                            <button onClick={stopRecording} disabled={recordingTime < MIN_RECORDING_SEC} className="flex flex-col items-center justify-center p-4 bg-red-500 hover:bg-red-600 text-white rounded-full w-24 h-24 transition-all duration-200 transform scale-110 shadow-lg animate-pulse disabled:opacity-50 disabled:cursor-not-allowed">
                                <StopIcon /> <span className="text-xs mt-2 uppercase font-semibold">Stop</span>
                            </button>
                            )}
                        </div>
                        
                        {audioBlob && viewState === 'initial' && (
                            <div className="mt-6 w-full flex flex-col items-center">
                                <p className="text-green-600 mb-2">Recording complete!</p>
                                <audio controls src={URL.createObjectURL(audioBlob)} className="mb-4 w-full max-w-sm"></audio>
                                <button onClick={handleAnalyze} className="px-8 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-lg transition-all shadow-lg">
                                    Build Voice Twin
                                </button>
                            </div>
                        )}
                      </>
                    )}
                </>
            );
    }
  };


  return (
    <div className="flex flex-col items-center justify-center text-center h-full relative animate-fade-in">
        <h2 className="text-2xl font-bold text-sky-500 mb-4">Voice Twin</h2>
        {renderContent()}
        {error && <p className="mt-6 text-red-600 bg-red-200/50 p-3 rounded-lg">{error}</p>}
        <div className="mt-12 w-full flex justify-center border-t border-slate-200 pt-6">
            <button onClick={onGoHome} className="flex items-center gap-2 px-6 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg transition-colors" aria-label="Go back to home">
                <BackIcon /> Back to Home
            </button>
        </div>
    </div>
  );
};