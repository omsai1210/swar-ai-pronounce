import React, { useState, useRef, useEffect, useCallback } from 'react';
import { BackIcon, MicIcon, StopIcon, LoadingIcon, SparklesIcon, IntonationIcon, LightbulbIcon } from './icons';
import { ScoreCircle } from './FeedbackView';
import { GoogleGenAI, LiveServerMessage, Modality, Blob, FunctionDeclaration, Type } from '@google/genai';

interface LiveConversationViewProps {
  onGoHome: () => void;
  languageName: string;
}

interface RealTimeFeedback {
    phoneme_accuracy: {
        phoneme: string;
        score: number;
        issue: string | null;
        correction: string;
    }[];
    prosody: {
        pitch: string;
        rhythm_issue: string;
        stress_issue: string;
        correction: string;
    };
    overall_chunk_score: number;
    real_time_alert: string;
}

interface SentenceAnalysis {
    id: number;
    transcript: string;
    is_grammatically_correct: boolean;
    corrected_sentence: string;
    grammar_feedback: string;
    pronunciation_summary: string;
    mistakes: {
        original: string;
        correction: string;
        type: 'grammar' | 'pronunciation' | 'vocabulary';
        explanation: string;
    }[];
}

// Audio Utils
function createBlob(data: Float32Array): Blob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        int16[i] = data[i] * 32768;
    }
    const bytes = new Uint8Array(int16.buffer);
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    const b64 = btoa(binary);
    
    return {
      data: b64,
      mimeType: 'audio/pcm;rate=16000',
    };
  }

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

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


const feedbackTool: FunctionDeclaration = {
  name: "provideRealTimeFeedback",
  description: "Provide immediate, short-term pronunciation feedback based on the current audio chunk.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      phoneme_accuracy: {
        type: Type.ARRAY,
        description: "List of phonemes analyzed in this chunk.",
        items: {
          type: Type.OBJECT,
          properties: {
            phoneme: { type: Type.STRING },
            score: { type: Type.NUMBER, description: "0-100 score" },
            issue: { type: Type.STRING, description: "Brief issue or null" },
            correction: { type: Type.STRING, description: "Specific real-time correction in 1 short line" },
          }
        }
      },
      prosody: {
        type: Type.OBJECT,
        description: "Analysis of pitch, rhythm and stress.",
        properties: {
          pitch: { type: Type.STRING, description: "high/low/flat" },
          rhythm_issue: { type: Type.STRING, description: "if any" },
          stress_issue: { type: Type.STRING, description: "if any" },
          correction: { type: Type.STRING, description: "1-line actionable fix" },
        }
      },
      overall_chunk_score: { type: Type.NUMBER, description: "0-100 score for this chunk" },
      real_time_alert: { type: Type.STRING, description: "Short alert for major mispronunciation" },
    },
    required: ["phoneme_accuracy", "prosody", "overall_chunk_score"]
  }
};

const sentenceAnalysisTool: FunctionDeclaration = {
    name: "provideSentenceAnalysis",
    description: "Provide a detailed analysis when the user completes a full sentence or thought. This includes grammar, full transcription, and improvement suggestions.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            transcript: { type: Type.STRING, description: "The exact words spoken by the user." },
            is_grammatically_correct: { type: Type.BOOLEAN },
            corrected_sentence: { type: Type.STRING, description: "The grammatically correct and natural version of what the user tried to say." },
            grammar_feedback: { type: Type.STRING, description: "Detailed explanation of grammar rules violated. Provide the correct rule." },
            pronunciation_summary: { type: Type.STRING, description: "Summary of pronunciation issues. Be specific about which sounds were wrong and how to fix mouth position." },
            mistakes: {
                type: Type.ARRAY,
                description: "List of specific mistakes found.",
                items: {
                    type: Type.OBJECT,
                    properties: {
                        original: { type: Type.STRING, description: "The incorrect word/phrase used" },
                        correction: { type: Type.STRING, description: "The correct word/phrase" },
                        type: { type: Type.STRING, enum: ['grammar', 'pronunciation', 'vocabulary'] },
                        explanation: { type: Type.STRING, description: "Why it is wrong" }
                    },
                    required: ["original", "correction", "type", "explanation"]
                }
            }
        },
        required: ["transcript", "is_grammatically_correct", "corrected_sentence", "grammar_feedback", "pronunciation_summary", "mistakes"]
    }
};


export const LiveConversationView: React.FC<LiveConversationViewProps> = ({ onGoHome, languageName }) => {
    const [isActive, setIsActive] = useState(false);
    const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isSpeaking, setIsSpeaking] = useState(false); // Model speaking
    const [latestChunkFeedback, setLatestChunkFeedback] = useState<RealTimeFeedback | null>(null);
    const [sentenceHistory, setSentenceHistory] = useState<SentenceAnalysis[]>([]);
    
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const nextStartTimeRef = useRef<number>(0);
    const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
    const streamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const closeSessionRef = useRef<(() => void) | null>(null);
    const historyEndRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom of history
    useEffect(() => {
        historyEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [sentenceHistory]);

    const cleanup = useCallback(() => {
        if (closeSessionRef.current) {
            closeSessionRef.current();
            closeSessionRef.current = null;
        }
        
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }

        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }

        if (inputAudioContextRef.current) {
            inputAudioContextRef.current.close();
            inputAudioContextRef.current = null;
        }
        
        if (outputAudioContextRef.current) {
            outputAudioContextRef.current.close();
            outputAudioContextRef.current = null;
        }
        
        sourcesRef.current.forEach(source => source.stop());
        sourcesRef.current.clear();

        setIsActive(false);
        setStatus('idle');
        setIsSpeaking(false);
        setLatestChunkFeedback(null);
        nextStartTimeRef.current = 0;
    }, []);

    useEffect(() => {
        return () => {
            cleanup();
        };
    }, [cleanup]);

    const startSession = async () => {
        if (status === 'connected' || status === 'connecting') return;
        
        setErrorMessage(null);
        setStatus('connecting');

        try {
            const API_KEY = process.env.API_KEY;
            if (!API_KEY) throw new Error("API Key not found");
            
            const ai = new GoogleGenAI({ apiKey: API_KEY });

            // Setup Audio Contexts
            const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            inputAudioContextRef.current = inputCtx;
            outputAudioContextRef.current = outputCtx;
            nextStartTimeRef.current = 0;

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            const systemInstruction = `Your role is to act as a rigorous, interactive real-time language coach for ${languageName}.
            
            You have THREE core responsibilities during this session:

            1. **Real-time Monitoring**: As the user speaks, analyze short audio chunks for pronunciation and pitch. Use the 'provideRealTimeFeedback' tool frequently for this.

            2. **Sentence Analysis & Logging**: Detect when the user completes a sentence or a distinct thought. When they do, call the 'provideSentenceAnalysis' tool.
               - Transcript: Write down exactly what they said.
               - Grammar: Check if the sentence is grammatically correct for ${languageName}.
               - Correction: Provide a natural, native-like version of the sentence.
               - Feedback: Explain the grammar rule or vocabulary choice in simple terms.
               - Mistakes: List specific errors.

            3. **VERBAL COACHING (Most Important)**: 
               - After you analyze a sentence using the tool, you MUST **speak** to the user.
               - Do NOT just stay silent or say "Okay".
               - **Verbally demonstrate** the correct pronunciation if they made a mistake. Say: "You said [Wrong Way], but it should be [Correct Way]. Listen to the difference."
               - **Explain grammar errors aloud.** Say: "In this context, we use the past tense because..."
               - **Ask them to repeat** the corrected sentence to ensure they learned it.
               - Be encouraging but strict about accuracy.

            If the user asks a question, answer it, but prioritize correcting their grammar first.`;

            // Connect Live API
            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        console.log('Live session connected');
                        setStatus('connected');
                        setIsActive(true);

                        // Start Input Stream
                        const source = inputCtx.createMediaStreamSource(stream);
                        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current = processor;

                        processor.onaudioprocess = (e) => {
                            const inputData = e.inputBuffer.getChannelData(0);
                            const pcmBlob = createBlob(inputData);
                            sessionPromise.then(session => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            });
                        };

                        source.connect(processor);
                        processor.connect(inputCtx.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        // Handle Tool Calls
                        if (message.toolCall) {
                            for (const fc of message.toolCall.functionCalls) {
                                if (fc.name === 'provideRealTimeFeedback') {
                                    const args = fc.args as unknown as RealTimeFeedback;
                                    setLatestChunkFeedback(args);
                                } 
                                else if (fc.name === 'provideSentenceAnalysis') {
                                    const args = fc.args as unknown as Omit<SentenceAnalysis, 'id'>;
                                    const analysisWithId = { ...args, id: Date.now() };
                                    setSentenceHistory(prev => [...prev, analysisWithId]);
                                }

                                // Send required response for all tool calls
                                sessionPromise.then(session => session.sendToolResponse({
                                    functionResponses: [{
                                        id: fc.id,
                                        name: fc.name,
                                        response: { result: "ok" }
                                    }]
                                }));
                            }
                        }

                        // Handle Audio Output
                        const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                        if (base64Audio) {
                            setIsSpeaking(true);
                            if (outputAudioContextRef.current) {
                                const ctx = outputAudioContextRef.current;
                                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                                
                                try {
                                    const audioBuffer = await decodeAudioData(
                                        decode(base64Audio),
                                        ctx,
                                        24000,
                                        1
                                    );
                                    
                                    const source = ctx.createBufferSource();
                                    source.buffer = audioBuffer;
                                    source.connect(ctx.destination);
                                    source.addEventListener('ended', () => {
                                        sourcesRef.current.delete(source);
                                        if (sourcesRef.current.size === 0) setIsSpeaking(false);
                                    });
                                    
                                    source.start(nextStartTimeRef.current);
                                    sourcesRef.current.add(source);
                                    nextStartTimeRef.current += audioBuffer.duration;
                                } catch (e) {
                                    console.error("Error decoding audio chunk", e);
                                }
                            }
                        }

                        // Handle Interruption
                        if (message.serverContent?.interrupted) {
                            sourcesRef.current.forEach(src => src.stop());
                            sourcesRef.current.clear();
                            nextStartTimeRef.current = 0;
                            setIsSpeaking(false);
                        }
                    },
                    onclose: () => {
                        console.log('Live session closed');
                        setStatus('idle');
                        setIsActive(false);
                    },
                    onerror: (e) => {
                        console.error('Live session error', e);
                        setErrorMessage("Connection error. Please try again.");
                        cleanup();
                    }
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    tools: [{ functionDeclarations: [feedbackTool, sentenceAnalysisTool] }],
                    systemInstruction: systemInstruction,
                }
            });

            closeSessionRef.current = () => {
                sessionPromise.then(session => session.close());
            };

        } catch (e: any) {
            console.error(e);
            setErrorMessage(e.message || "Failed to start session");
            cleanup();
        }
    };

    return (
        <div className="flex flex-col h-full relative animate-fade-in w-full max-w-5xl mx-auto">
            {/* Header Area */}
            <div className="text-center mb-4 flex-shrink-0 flex items-center justify-between">
                <div className="flex items-center gap-2">
                     <SparklesIcon className="h-6 w-6 text-fuchsia-500" />
                     <h2 className="text-xl sm:text-2xl font-bold text-sky-500">Live Coach</h2>
                </div>
                
                {/* Control Button (Small when active) */}
                <div className="flex items-center gap-4">
                    {status === 'connected' && (
                        <div className="flex items-center gap-2">
                            <span className="relative flex h-3 w-3">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                            </span>
                            <span className="text-sm font-semibold text-slate-500">Live</span>
                        </div>
                    )}
                    <button 
                        onClick={isActive ? cleanup : startSession}
                        disabled={status === 'connecting'}
                        className={`rounded-full flex items-center justify-center transition-all duration-300 shadow-md ${
                            isActive 
                            ? 'px-4 py-2 bg-red-500 hover:bg-red-600 text-white gap-2' 
                            : 'px-6 py-3 bg-sky-500 hover:bg-sky-600 text-white gap-2 shadow-sky-500/30'
                        }`}
                    >
                        {status === 'connecting' ? <LoadingIcon className="h-5 w-5" /> : isActive ? <StopIcon /> : <MicIcon />}
                        <span className="font-bold uppercase text-sm">{isActive ? 'End Session' : 'Start Speaking'}</span>
                    </button>
                </div>
            </div>

            {errorMessage && (
                <div className="mb-4 bg-red-100 text-red-700 px-4 py-2 rounded-lg text-sm border border-red-200">
                    {errorMessage}
                </div>
            )}

            {/* Main Split View */}
            <div className="flex-grow flex flex-col md:flex-row gap-6 overflow-hidden">
                
                {/* Left Panel: Real-time Visualizer (Fixed Height on Mobile, Full on Desktop) */}
                <div className="md:w-1/3 flex flex-col gap-4 flex-shrink-0">
                    {/* Active Speaker Visualizer */}
                    <div className="bg-slate-900 rounded-xl p-6 text-white shadow-xl min-h-[250px] flex flex-col items-center justify-center relative overflow-hidden">
                         {!isActive ? (
                             <div className="text-center text-slate-400">
                                 <MicIcon />
                                 <p className="mt-2 text-sm">Press Start to begin</p>
                             </div>
                         ) : (
                             <>
                                {/* Background Pulse */}
                                <div className={`absolute inset-0 bg-gradient-to-br from-sky-900 to-purple-900 transition-opacity duration-500 ${isSpeaking ? 'opacity-100' : 'opacity-50'}`}></div>
                                
                                {/* Score Display */}
                                <div className="relative z-10 flex flex-col items-center">
                                    {latestChunkFeedback ? (
                                        <>
                                            <ScoreCircle score={latestChunkFeedback.overall_chunk_score} size="md" />
                                            <p className="text-xs text-slate-300 mt-2 uppercase tracking-widest font-semibold">Pronunciation Score</p>
                                            
                                            {latestChunkFeedback.real_time_alert && (
                                                <div className="mt-4 px-3 py-1 bg-red-500/20 border border-red-500 text-red-200 rounded-full text-xs font-bold animate-pulse">
                                                    {latestChunkFeedback.real_time_alert}
                                                </div>
                                            )}

                                            <div className="mt-4 flex flex-wrap justify-center gap-2">
                                                {latestChunkFeedback.prosody.pitch !== 'normal' && (
                                                    <span className="text-xs bg-white/10 px-2 py-1 rounded">{latestChunkFeedback.prosody.pitch} pitch</span>
                                                )}
                                                {latestChunkFeedback.prosody.correction && (
                                                    <span className="text-xs bg-sky-500/20 text-sky-200 px-2 py-1 rounded border border-sky-500/30 text-center">
                                                        {latestChunkFeedback.prosody.correction}
                                                    </span>
                                                )}
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex flex-col items-center animate-pulse">
                                            <div className="h-16 w-16 rounded-full border-4 border-slate-700 mb-2"></div>
                                            <p className="text-sm text-slate-400">Listening...</p>
                                        </div>
                                    )}
                                </div>
                             </>
                         )}
                    </div>
                    
                    {/* Live Phoneme Stream */}
                    {isActive && latestChunkFeedback && (
                         <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex-grow overflow-y-auto max-h-[200px] md:max-h-none">
                             <h3 className="text-xs font-bold text-slate-400 uppercase mb-2">Live Phonemes</h3>
                             <div className="flex flex-wrap gap-2">
                                 {latestChunkFeedback.phoneme_accuracy.map((p, i) => (
                                     <div key={i} className={`flex flex-col items-center p-2 rounded border ${
                                         p.score >= 80 ? 'bg-green-50 border-green-100 text-green-700' :
                                         p.score >= 50 ? 'bg-yellow-50 border-yellow-100 text-yellow-700' :
                                         'bg-red-50 border-red-100 text-red-700'
                                     }`}>
                                         <span className="font-mono font-bold text-lg leading-none">{p.phoneme}</span>
                                         {p.issue && <span className="text-[9px] mt-1 opacity-80">{p.issue}</span>}
                                     </div>
                                 ))}
                             </div>
                         </div>
                    )}
                </div>

                {/* Right Panel: Conversation History & Analysis */}
                <div className="md:w-2/3 flex flex-col bg-slate-50 rounded-xl border border-slate-200 shadow-inner overflow-hidden">
                    <div className="p-3 bg-white border-b border-slate-200 flex justify-between items-center">
                        <h3 className="font-bold text-slate-700">Analysis History</h3>
                        <span className="text-xs text-slate-400">{sentenceHistory.length} sentences analyzed</span>
                    </div>
                    
                    <div className="flex-grow overflow-y-auto p-4 space-y-4">
                        {sentenceHistory.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center p-8">
                                <SparklesIcon className="h-12 w-12 mb-2 opacity-20" />
                                <p>Speak a full sentence to see detailed grammar and pronunciation analysis here.</p>
                            </div>
                        ) : (
                            sentenceHistory.map((item) => (
                                <div key={item.id} className="bg-white rounded-lg p-4 shadow-sm border border-slate-200 animate-fade-in">
                                    {/* Transcript */}
                                    <div className="mb-3">
                                        <p className="text-sm text-slate-500 mb-1">You said:</p>
                                        <p className={`text-lg font-medium ${item.is_grammatically_correct ? 'text-slate-800' : 'text-red-600'}`}>
                                            "{item.transcript}"
                                        </p>
                                    </div>

                                    {/* Correction (if needed) */}
                                    {!item.is_grammatically_correct && (
                                        <div className="mb-3 bg-green-50 p-3 rounded-lg border border-green-100">
                                            <p className="text-xs text-green-600 font-bold uppercase mb-1">Better way to say it</p>
                                            <p className="text-green-800 font-medium">"{item.corrected_sentence}"</p>
                                        </div>
                                    )}

                                    {/* Feedback Grid */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                                        <div>
                                            <p className="text-xs font-bold text-sky-500 uppercase mb-1 flex items-center gap-1">
                                                <LightbulbIcon className="h-3 w-3" /> Grammar Note
                                            </p>
                                            <p className="text-sm text-slate-600 leading-relaxed">{item.grammar_feedback}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-fuchsia-500 uppercase mb-1 flex items-center gap-1">
                                                <IntonationIcon className="h-3 w-3" /> Pronunciation
                                            </p>
                                            <p className="text-sm text-slate-600 leading-relaxed">{item.pronunciation_summary}</p>
                                        </div>
                                    </div>

                                    {/* Specific Mistakes */}
                                    {item.mistakes.length > 0 && (
                                        <div className="mt-4 pt-3 border-t border-slate-100">
                                            <p className="text-xs text-slate-400 font-bold uppercase mb-2">Specific Improvements</p>
                                            <div className="flex flex-wrap gap-2">
                                                {item.mistakes.map((m, idx) => (
                                                    <span key={idx} className="inline-flex items-center gap-2 px-2 py-1 bg-red-50 text-red-700 text-xs rounded border border-red-100">
                                                        <span className="line-through opacity-70">{m.original}</span>
                                                        <span>→</span>
                                                        <span className="font-bold">{m.correction}</span>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                        <div ref={historyEndRef} />
                    </div>
                </div>
            </div>
            
            <div className="py-4 w-full flex justify-center mt-2">
                <button 
                    onClick={() => { cleanup(); onGoHome(); }} 
                    className="flex items-center gap-2 px-6 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-lg transition-colors text-sm"
                >
                    <BackIcon />
                    Back to Home
                </button>
            </div>
        </div>
    );
};