import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Feedback, MinimalPair } from '../types';
import { analyzeMinimalPairPronunciation, generateTextToSpeech } from '../services/geminiService';
import { MicIcon, StopIcon, AnalyzeIcon, LoadingIcon, BackIcon, NextIcon, ListenIcon } from './icons';
import { LANGUAGES_CONFIG } from '../constants';

interface MinimalPairsViewProps {
  onGoHome: () => void;
  languageCode: string;
  languageName: string;
  pairs: MinimalPair[];
  isLoading: boolean;
}

const FeedbackDisplay: React.FC<{ feedback: Feedback, pair: MinimalPair, wordPracticed: string }> = ({ feedback }) => {
    const getScoreColor = (score: number) => score >= 75 ? 'text-green-500' : score >= 50 ? 'text-yellow-500' : 'text-red-500';

    return (
        <div className="w-full space-y-4 text-left animate-fade-in">
            <div className="p-4 bg-slate-200/50 rounded-lg text-center">
                <p className="text-sm text-slate-500 uppercase">Distinction Score</p>
                <p className={`text-4xl font-bold ${getScoreColor(feedback.overallScore)}`}>{feedback.overallScore}</p>
            </div>
            <div className="p-4 bg-slate-100/60 rounded-lg border border-slate-200">
                <h4 className="font-semibold text-sky-500 mb-2">How you did:</h4>
                <p className="text-sm text-slate-700 italic">"{feedback.expressivenessFeedback}"</p>
            </div>
        </div>
    );
};

// --- Audio Decoding Utility ---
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


export const MinimalPairsView: React.FC<MinimalPairsViewProps> = ({ onGoHome, languageCode, languageName, pairs, isLoading }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<Feedback | null>(null);
    const [currentPair, setCurrentPair] = useState<MinimalPair | null>(null);
    const [wordToPractice, setWordToPractice] = useState<'word1' | 'word2'>('word1');
    const [listeningWord, setListeningWord] = useState<'word1' | 'word2' | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const audioContextRef = useRef<AudioContext | null>(null);

    const availablePairs = pairs;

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

    const handleListen = async (word: string, wordKey: 'word1' | 'word2') => {
        const langConfig = LANGUAGES_CONFIG.find(l => l.code === languageCode);
        const ttsGender = langConfig?.accents[0]?.ttsGender;
        if (!ttsGender) {
            setError("Text-to-speech is not available for this language.");
            return;
        }
        if (!audioContextRef.current) {
            setError("Audio context not initialized.");
            return;
        }
        setError(null);
        setListeningWord(wordKey);
        
        try {
            const base64Audio = await generateTextToSpeech(word, languageCode, ttsGender);
            // Gemini TTS returns raw PCM data at 24000Hz, mono.
            const audioBuffer = await decodeAudioData(decode(base64Audio), audioContextRef.current, 24000, 1);
            
            const source = audioContextRef.current.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioContextRef.current.destination);
            source.start();
            source.onended = () => {
                setListeningWord(null);
            };
        } catch (err: any) {
            setError(err.message || "Could not play audio.");
            setListeningWord(null);
        }
    };

    const selectNewPair = useCallback(() => {
        if (availablePairs.length === 0) {
            if(!isLoading) setError(`No minimal pairs available for ${languageName}.`);
            setCurrentPair(null);
            return;
        }
        const randomIndex = Math.floor(Math.random() * availablePairs.length);
        const newPair = availablePairs[randomIndex];
        setCurrentPair(newPair);
        setWordToPractice(Math.random() < 0.5 ? 'word1' : 'word2');
        setFeedback(null);
        setAudioBlob(null);
        setError(null);
    }, [availablePairs, languageName, isLoading]);

    useEffect(() => {
        selectNewPair();
    }, [selectNewPair]);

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
            setError("Could not access microphone. Please grant permission.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop();
        setIsRecording(false);
    };

    const handleAnalyze = useCallback(async () => {
        if (!audioBlob || !currentPair) return;
        setIsAnalyzing(true);
        setError(null);
        const wordAttempted = currentPair[wordToPractice];
        const contrastingWord = currentPair[wordToPractice === 'word1' ? 'word2' : 'word1'];

        try {
            const result = await analyzeMinimalPairPronunciation(audioBlob, wordAttempted, contrastingWord, currentPair.difference, languageName);
            setFeedback(result);
        } catch (err: any) {
            setError(err.message || "An unknown error occurred during analysis.");
        } finally {
            setIsAnalyzing(false);
        }
    }, [audioBlob, currentPair, wordToPractice, languageName]);

    useEffect(() => {
        return () => {
            mediaRecorderRef.current?.stream?.getTracks().forEach(track => track.stop());
        };
    }, []);

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center text-center h-full relative">
                <LoadingIcon />
                <p className="mt-2 text-lg">Generating minimal pairs with AI...</p>
                <div className="mt-12 w-full flex justify-center">
                    <button onClick={onGoHome} className="flex items-center gap-2 px-6 py-2 bg-slate-500 hover:bg-slate-600 text-white font-bold rounded-lg transition-colors">
                        <BackIcon /> Back to Home
                    </button>
                </div>
            </div>
        );
    }
    
    if (!currentPair) {
        return (
            <div className="text-center">
                <p className="text-red-500">{error || `No minimal pairs found for ${languageName}.`}</p>
                <div className="mt-12 w-full flex justify-center">
                    <button onClick={onGoHome} className="flex items-center gap-2 px-6 py-2 bg-slate-500 hover:bg-slate-600 text-white font-bold rounded-lg transition-colors">
                        <BackIcon /> Back to Home
                    </button>
                </div>
            </div>
        );
    }

    const wordPracticedText = currentPair[wordToPractice];

    return (
        <div className="flex flex-col items-center justify-center text-center h-full relative animate-fade-in">
            <h2 className="text-2xl font-bold text-sky-500 mb-2">Minimal Pair Drill</h2>
            <p className="text-slate-500 mb-6">Listen to the difference, then say the highlighted word.</p>

            <div className="w-full p-6 bg-slate-100/60 rounded-lg border border-slate-200 mb-6">
                <div className="flex justify-around items-center mb-4">
                    <div className={`p-3 rounded-lg flex items-center gap-2 transition-colors ${wordToPractice === 'word1' ? 'bg-sky-500 text-white shadow-lg' : 'bg-white text-slate-800'}`}>
                        <div>
                            <p className="text-2xl font-bold">{currentPair.word1}</p>
                            <p className="font-mono">{currentPair.pronunciation1}</p>
                        </div>
                        <button
                            onClick={() => handleListen(currentPair.word1, 'word1')}
                            disabled={isRecording || isAnalyzing || !!listeningWord}
                            className="p-2 rounded-full hover:bg-slate-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            aria-label={`Listen to ${currentPair.word1}`}
                        >
                            {listeningWord === 'word1' ? <LoadingIcon className="h-6 w-6 text-current" /> : <ListenIcon className="h-6 w-6" />}
                        </button>
                    </div>
                    <p className="text-lg font-semibold text-slate-500">vs.</p>
                    <div className={`p-3 rounded-lg flex items-center gap-2 transition-colors ${wordToPractice === 'word2' ? 'bg-sky-500 text-white shadow-lg' : 'bg-white text-slate-800'}`}>
                        <div>
                            <p className="text-2xl font-bold">{currentPair.word2}</p>
                            <p className="font-mono">{currentPair.pronunciation2}</p>
                        </div>
                        <button
                            onClick={() => handleListen(currentPair.word2, 'word2')}
                            disabled={isRecording || isAnalyzing || !!listeningWord}
                            className="p-2 rounded-full hover:bg-slate-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            aria-label={`Listen to ${currentPair.word2}`}
                        >
                            {listeningWord === 'word2' ? <LoadingIcon className="h-6 w-6 text-current" /> : <ListenIcon className="h-6 w-6" />}
                        </button>
                    </div>
                </div>
                <p className="text-sm text-center font-semibold text-slate-700">The Difference: <span className="font-normal italic">{currentPair.difference}</span></p>
            </div>

            {feedback && <FeedbackDisplay feedback={feedback} pair={currentPair} wordPracticed={wordPracticedText} />}

            {isAnalyzing && (
                <div className="my-6 flex flex-col items-center text-slate-600">
                    <LoadingIcon />
                    <p className="mt-2 text-lg animate-pulse">Analyzing your pronunciation...</p>
                </div>
            )}
            
            {error && <p className="my-6 text-red-600 bg-red-200/50 p-3 rounded-lg">{error}</p>}

            {!isAnalyzing && !feedback && (
                <>
                    <p className="font-semibold mb-4">Now, say: <span className="text-2xl text-sky-600 font-bold tracking-wider">{wordPracticedText}</span></p>
                    <div className="flex items-center justify-center space-x-4">
                        {!isRecording ? (
                            <button onClick={startRecording} disabled={isAnalyzing || !!listeningWord} className="flex flex-col items-center justify-center p-4 bg-sky-500 hover:bg-sky-600 text-white rounded-full w-24 h-24 transition-all shadow-lg disabled:opacity-50">
                                <MicIcon />
                                <span className="text-xs mt-2 uppercase">Record</span>
                            </button>
                        ) : (
                            <button onClick={stopRecording} disabled={isAnalyzing} className="flex flex-col items-center justify-center p-4 bg-red-500 hover:bg-red-600 text-white rounded-full w-24 h-24 transition-all shadow-lg animate-pulse">
                                <StopIcon />
                                <span className="text-xs mt-2 uppercase">Stop</span>
                            </button>
                        )}
                    </div>
                    {audioBlob && !isAnalyzing && (
                        <div className="mt-6 w-full flex flex-col items-center">
                            <p className="text-green-600 mb-4">Recording complete!</p>
                            <button onClick={handleAnalyze} className="flex items-center justify-center px-8 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-lg transition-all shadow-lg">
                                <AnalyzeIcon /> <span className="ml-2">Analyze</span>
                            </button>
                        </div>
                    )}
                </>
            )}

            {feedback && (
                 <button onClick={selectNewPair} className="mt-6 flex items-center justify-center px-6 py-2 bg-sky-500 hover:bg-sky-600 text-white font-bold rounded-lg transition-colors">
                    <span className="mr-2">Next Pair</span>
                    <NextIcon />
                </button>
            )}

            <div className="mt-12 w-full flex justify-center border-t border-slate-200 pt-6">
                <button onClick={onGoHome} className="flex items-center gap-2 px-6 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg transition-colors" aria-label="Go back to home">
                    <BackIcon /> Back to Home
                </button>
            </div>
        </div>
    );
};