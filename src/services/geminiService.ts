// FIX: Imported VoiceTwinFeedback to support the new feature.
import { GoogleGenAI, Type, Modality } from "@google/genai";
import type { Feedback, FluencyFeedback, PracticePhrase, MinimalPair, VoiceTwinFeedback } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64data = reader.result as string;
            // remove the prefix `data:*/*;base64,`
            resolve(base64data.substring(base64data.indexOf(',') + 1));
        };
        reader.onerror = (error) => {
            reject(error);
        };
        reader.readAsDataURL(blob);
    });
};

const feedbackSchema = {
    type: Type.OBJECT,
    properties: {
        overallScore: { 
            type: Type.INTEGER,
            description: "An overall pronunciation score from 0 to 100, where 100 is perfect native-like pronunciation."
        },
        qualitativeOverallFeedback: {
            type: Type.STRING,
            description: "A short, encouraging qualitative summary of the performance based on the overall score. Examples: 'Excellent!', 'Great Job!', 'Good Effort', 'Keep Practicing'."
        },
        keyTakeaways: {
            type: Type.ARRAY,
            description: "A list of 2-3 most important, actionable tips for the user to focus on. This should summarize the key points from prosody and expressiveness feedback.",
            items: { type: Type.STRING }
        },
        wordFeedback: {
            type: Type.ARRAY,
            description: "Provide feedback for each word in the phrase.",
            items: {
                type: Type.OBJECT,
                properties: {
                    word: { type: Type.STRING, description: "The word being analyzed."},
                    score: { type: Type.INTEGER, description: "A score from 0 to 100 for the pronunciation of this specific word."},
                    feedback: { type: Type.STRING, description: "Overall feedback for this word." },
                    phonemes: {
                        type: Type.ARRAY,
                        description: "A breakdown of each phoneme in the word, its score, and specific feedback.",
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                phoneme: { type: Type.STRING, description: "The phoneme symbol using IPA (e.g., /æ/, /p/)."},
                                score: { type: Type.INTEGER, description: "A score from 0-100 for this specific phoneme."},
                                feedback: { type: Type.STRING, description: "Specific feedback, e.g., 'Sounded more like /ɛ/' or 'Perfect'." }
                            },
                            required: ["phoneme", "score", "feedback"]
                        }
                    }
                },
                required: ["word", "score", "feedback", "phonemes"],
            },
        },
        prosodyFeedback: {
            type: Type.OBJECT,
            description: "Detailed feedback on the prosody (rhythm, stress, intonation). This is for internal calculation and should be summarized in keyTakeaways.",
            properties: {
                stress: {
                    type: Type.OBJECT,
                    description: "Feedback on word and syllable stress.",
                    properties: {
                        score: { type: Type.INTEGER, description: "Score from 0-100 for stress accuracy." },
                        feedback: { type: Type.STRING, description: "Specific feedback on what was done correctly or incorrectly." },
                        suggestion: { type: Type.STRING, description: "An actionable suggestion for improvement." },
                    },
                    required: ["score", "feedback", "suggestion"]
                },
                intonation: {
                    type: Type.OBJECT,
                    description: "Feedback on the pitch and melody of the speech.",
                    properties: {
                        score: { type: Type.INTEGER, description: "Score from 0-100 for intonation naturalness." },
                        feedback: { type: Type.STRING, description: "Specific feedback on pitch variation (e.g., was it flat, was the ending rise/fall correct?)." },
                        suggestion: { type: Type.STRING, description: "An actionable suggestion for improvement." },
                    },
                    required: ["score", "feedback", "suggestion"]
                },
                rhythm: {
                    type: Type.OBJECT,
                    description: "Feedback on the rhythm and pacing of the speech.",
                    properties: {
                        score: { type: Type.INTEGER, description: "Score from 0-100 for rhythm and flow." },
                        feedback: { type: Type.STRING, description: "Specific feedback on the timing and flow between words." },
                        suggestion: { type: Type.STRING, description: "An actionable suggestion for improvement." },
                    },
                    required: ["score", "feedback", "suggestion"]
                }
            },
            required: ["stress", "intonation", "rhythm"]
        },
        expressivenessFeedback: {
            type: Type.STRING,
            description: "Feedback on the emotional tone and expressiveness. e.g., 'The delivery sounded a bit robotic. Try to convey more emotion.' This is for internal calculation and should be summarized in keyTakeaways."
        }
    },
    required: ["overallScore", "qualitativeOverallFeedback", "keyTakeaways", "wordFeedback", "prosodyFeedback", "expressivenessFeedback"]
};

const fluencyFeedbackSchema = {
    type: Type.OBJECT,
    properties: {
        overallScore: {
            type: Type.INTEGER,
            description: "An overall fluency and pronunciation score from 0 to 100."
        },
        wordsPerMinute: {
            type: Type.INTEGER,
            description: "The calculated words per minute (WPM) for the user's speech."
        },
        unnaturalPauses: {
            type: Type.INTEGER,
            description: "The count of unnatural or overly long pauses in the speech."
        },
        fillerWords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "A list of any detected filler words like 'um', 'uh', 'like', etc."
        },
        mispronouncedWords: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    word: { type: Type.STRING },
                    feedback: { type: Type.STRING, description: "Feedback on why the word was mispronounced." }
                },
                required: ["word", "feedback"]
            },
            description: "A list of words that were significantly mispronounced."
        },
        rhythmAndFlowFeedback: {
            type: Type.STRING,
            description: "Qualitative feedback on the overall rhythm, pacing, and flow of the speech."
        }
    },
    required: ["overallScore", "wordsPerMinute", "unnaturalPauses", "fillerWords", "mispronouncedWords", "rhythmAndFlowFeedback"]
};

// FIX: Added schema for voice twin analysis.
const voiceTwinFeedbackSchema = {
    type: Type.OBJECT,
    properties: {
        pitchAnalysis: {
            type: Type.STRING,
            description: "A qualitative analysis of the user's vocal pitch (e.g., 'Your pitch is generally steady with good variation for emphasis.')."
        },
        speedAnalysis: {
            type: Type.STRING,
            description: "A qualitative analysis of the user's speaking speed (e.g., 'Your speaking rate is clear and easy to follow.')."
        },
        intonationAnalysis: {
            type: Type.STRING,
            description: "A qualitative analysis of the user's intonation patterns (e.g., 'You use rising intonation effectively for questions.')."
        },
        keyAreasForImprovement: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "A list of 2-3 actionable tips for the user to improve their vocal delivery to sound more like a native speaker."
        }
    },
    required: ["pitchAnalysis", "speedAnalysis", "intonationAnalysis", "keyAreasForImprovement"]
};

export const analyzePronunciation = async (audioBlob: Blob, phrase: string, language: string): Promise<Feedback> => {
    const audioBase64 = await blobToBase64(audioBlob);
    const prompt = `You are a world-class pronunciation coach. A language learner is practicing the phrase: "${phrase}" in ${language}.
If the language is English, provide feedback based on a standard Indian English accent.
Analyze the provided audio recording. Evaluate their pronunciation on a scale of 0-100.
Provide detailed, constructive, and encouraging feedback.
Break down the feedback word-by-word, and for each word, provide a phoneme-level analysis with scores.
Also, analyze their prosody (stress, intonation, rhythm) and overall expressiveness.
Summarize the most important points in 2-3 key takeaways.`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [ { parts: [ { text: prompt }, { inlineData: { mimeType: audioBlob.type || 'audio/webm', data: audioBase64 } } ] } ],
        config: {
            responseMimeType: 'application/json',
            responseSchema: feedbackSchema,
        }
    });
    return JSON.parse(response.text.trim()) as Feedback;
};

export const generateTextToSpeech = async (text: string, languageCode: string, gender: 'male' | 'female'): Promise<string> => {
    // Note: gender and languageCode are not directly used by this model's voice presets, but kept for interface compatibility.
    // 'Puck' is one of the available voices. A different one can be selected from the docs.
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: `Say clearly: ${text}` }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: 'Puck' },
                    },
                },
            },
        });
        
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

        if (!base64Audio) {
             throw new Error("No audio data received from the Gemini TTS API.");
        }

        return base64Audio; // This is a base64 encoded raw PCM string
    } catch (error) {
        console.error("Error generating text to speech with Gemini TTS:", error);
        throw new Error("Failed to generate audio. Please try again.");
    }
};

export const analyzeFluency = async (audioBlob: Blob, transcript: string, language: string): Promise<FluencyFeedback> => {
    const audioBase64 = await blobToBase64(audioBlob);
    const prompt = `Analyze the fluency of a user speaking in ${language}. If the language is English, assume an Indian accent for pronunciation analysis. They were asked to read the following transcript: "${transcript}".
    Analyze the provided audio. Calculate their words per minute (WPM), count any unnatural pauses, and identify any filler words used.
    Also, list any significantly mispronounced words with brief feedback. Provide overall feedback on their rhythm and flow.`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [ { parts: [ { text: prompt }, { inlineData: { mimeType: audioBlob.type || 'audio/webm', data: audioBase64 } } ] } ],
        config: {
            responseMimeType: 'application/json',
            responseSchema: fluencyFeedbackSchema,
        }
    });
    return JSON.parse(response.text.trim()) as FluencyFeedback;
};

export const generatePracticeText = async (topic: string, language: string): Promise<string> => {
    const prompt = `Generate a short paragraph (about 4-5 sentences) in ${language} on the topic of "${topic}". The text should be suitable for an intermediate language learner to practice reading aloud for a fluency check.`;
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
    });
    return response.text.trim();
};

// FIX: Added missing analyzeVoiceForTwin function.
export const analyzeVoiceForTwin = async (audioBlob: Blob, language: string): Promise<VoiceTwinFeedback> => {
    const audioBase64 = await blobToBase64(audioBlob);
    const prompt = `You are a world-class vocal coach. A language learner has provided a long audio sample (45-90 seconds) in ${language} to analyze their unique vocal characteristics.
If the language is English, provide feedback based on a standard Indian English accent.
Analyze the provided audio recording. Evaluate their vocal delivery, focusing on pitch, speed, and intonation.
Provide qualitative feedback for each of these areas.
Finally, give 2-3 actionable tips for improvement to help them sound more like a native speaker.`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [ { parts: [ { text: prompt }, { inlineData: { mimeType: audioBlob.type || 'audio/webm', data: audioBase64 } } ] } ],
        config: {
            responseMimeType: 'application/json',
            responseSchema: voiceTwinFeedbackSchema,
        }
    });
    return JSON.parse(response.text.trim()) as VoiceTwinFeedback;
};

// FIX: Added missing generateSpokenFeedback function.
export const generateSpokenFeedback = async (feedback: VoiceTwinFeedback, userName: string, language: string): Promise<string> => {
    const prompt = `You are an encouraging AI vocal coach. Your student, ${userName}, has just completed a voice analysis for ${language}.
Their analysis is as follows:
- Pitch: ${feedback.pitchAnalysis}
- Speed: ${feedback.speedAnalysis}
- Intonation: ${feedback.intonationAnalysis}
- Key Areas for Improvement: ${feedback.keyAreasForImprovement.join(', ')}

Based on this, generate a short, friendly, and encouraging message (2-3 sentences) summarizing their results and highlighting what they can work on next. Address them by their name, ${userName}.`;
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
    });
    return response.text.trim();
};

export const analyzeMinimalPairPronunciation = async (audioBlob: Blob, wordAttempted: string, contrastingWord: string, difference: string, language: string): Promise<Feedback> => {
    const audioBase64 = await blobToBase64(audioBlob);
    const prompt = `You are a pronunciation coach specializing in minimal pairs. A language learner is practicing distinguishing between two similar-sounding words in ${language}. If the language is English, evaluate based on a standard Indian English accent.
They were asked to say the word: "${wordAttempted}".
The contrasting word is: "${contrastingWord}".
The key phonetic difference is: "${difference}".

Analyze the provided audio. Determine if they successfully pronounced "${wordAttempted}" or if it sounded more like "${contrastingWord}".
Provide a "Distinction Score" from 0-100, where 100 means they perfectly distinguished the words, and 0 means they pronounced the wrong word entirely.
The overallScore in the JSON response should be this Distinction Score.
The expressivenessFeedback field should contain a qualitative assessment, like "You pronounced '${wordAttempted}' clearly!" or "It sounded a bit like '${contrastingWord}'. Focus on the '${difference}' to improve."
For the other fields in the JSON schema, provide simplified but relevant feedback. For example, wordFeedback should analyze just the one word, and prosody can be a general assessment. The keyTakeaways MUST focus on the minimal pair difference.`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: audioBlob.type || 'audio/webm', data: audioBase64 } }] }],
        config: {
            responseMimeType: 'application/json',
            responseSchema: feedbackSchema,
        }
    });
    return JSON.parse(response.text.trim()) as Feedback;
};

const practicePhrasesSchema = {
    type: Type.OBJECT,
    properties: {
        phrases: {
            type: Type.ARRAY,
            description: "An array of practice phrases.",
            items: {
                type: Type.OBJECT,
                properties: {
                    text: { type: Type.STRING, description: "The phrase text." },
                    pronunciation: { type: Type.STRING, description: "An IPA-like pronunciation guide." },
                    difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'], description: "The difficulty level of the phrase." },
                    meaning: { type: Type.STRING, description: "A simple English meaning, especially if the source language is not English. Can be an empty string." }
                },
                required: ["text", "pronunciation", "difficulty"]
            }
        }
    },
    required: ["phrases"]
};

export const generatePracticePhrases = async (language: string, count: number): Promise<Omit<PracticePhrase, 'id' | 'isCustom'>[]> => {
    const prompt = `Generate ${count} practice phrases for an intermediate ${language} language learner. Provide a good mix of difficulties: 'easy', 'medium', and 'hard'. For each phrase, provide the text, an IPA-like pronunciation guide, its difficulty, and a simple English meaning (this is especially important if ${language} is not English).`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            responseMimeType: 'application/json',
            responseSchema: practicePhrasesSchema,
        }
    });
    const parsed = JSON.parse(response.text.trim());
    return parsed.phrases as Omit<PracticePhrase, 'id' | 'isCustom'>[];
};

const minimalPairSchema = {
    type: Type.OBJECT,
    properties: {
        pairs: {
            type: Type.ARRAY,
            description: "An array of minimal pairs.",
            items: {
                type: Type.OBJECT,
                properties: {
                    word1: { type: Type.STRING },
                    pronunciation1: { type: Type.STRING, description: "IPA pronunciation for word1." },
                    word2: { type: Type.STRING },
                    pronunciation2: { type: Type.STRING, description: "IPA pronunciation for word2." },
                    difference: { type: Type.STRING, description: "A short description of the key phonetic difference." }
                },
                required: ["word1", "pronunciation1", "word2", "pronunciation2", "difference"]
            }
        }
    },
    required: ["pairs"]
};

export const generateMinimalPairs = async (language: string, count: number): Promise<Omit<MinimalPair, 'id'>[]> => {
    const prompt = `Generate ${count} distinct minimal pairs for an intermediate ${language} language learner. These pairs should highlight common pronunciation challenges. For each pair, provide the two words, their IPA pronunciations, and a brief explanation of the phonetic difference.`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            responseMimeType: 'application/json',
            responseSchema: minimalPairSchema,
        }
    });
    const parsed = JSON.parse(response.text.trim());
    return parsed.pairs as Omit<MinimalPair, 'id'>[];
};
