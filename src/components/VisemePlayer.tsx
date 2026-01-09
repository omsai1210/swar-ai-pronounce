import React, { useState, useEffect, useCallback } from 'react';
import { MOUTH_SHAPES, getVisemeForPhoneme } from './visemes';
import type { WordFeedback } from '../types';

interface VisemePlayerProps {
  wordFeedback: WordFeedback[];
  languageCode: string;
}

const PHONEME_DURATION = 120; // ms per phoneme
const WORD_GAP = 200; // ms between words

export const VisemePlayer: React.FC<VisemePlayerProps> = ({ wordFeedback, languageCode }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentWordIndex, setCurrentWordIndex] = useState(-1);
  const [currentPhonemeIndex, setCurrentPhonemeIndex] = useState(-1);

  const timeoutRef = React.useRef<number | null>(null);

  const stopAnimation = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsPlaying(false);
    setCurrentWordIndex(-1);
    setCurrentPhonemeIndex(-1);
  }, []);

  const playAnimation = useCallback(async () => {
    setIsPlaying(true);
    for (let wordIdx = 0; wordIdx < wordFeedback.length; wordIdx++) {
      setCurrentWordIndex(wordIdx);
      const word = wordFeedback[wordIdx];
      if (word.phonemes && word.phonemes.length > 0) {
        for (let phonemeIdx = 0; phonemeIdx < word.phonemes.length; phonemeIdx++) {
          setCurrentPhonemeIndex(phonemeIdx);
          await new Promise(resolve => {
            timeoutRef.current = window.setTimeout(resolve, PHONEME_DURATION);
          });
        }
      }
      setCurrentPhonemeIndex(-1); // Pause between words
      await new Promise(resolve => {
        timeoutRef.current = window.setTimeout(resolve, WORD_GAP);
      });
    }
    stopAnimation();
  }, [wordFeedback, stopAnimation]);

  // Cleanup on unmount or when feedback changes
  useEffect(() => {
    stopAnimation();
    return stopAnimation;
  }, [wordFeedback, stopAnimation]);

  const handlePlayToggle = () => {
    if (isPlaying) {
      stopAnimation();
    } else {
      playAnimation();
    }
  };
  
  const currentPhoneme = (wordFeedback[currentWordIndex]?.phonemes?.[currentPhonemeIndex]?.phoneme) || null;
  const visemeKey = currentPhoneme ? getVisemeForPhoneme(currentPhoneme, languageCode) : 'Neutral';
  const currentViseme = MOUTH_SHAPES[visemeKey];

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-40 h-20 bg-slate-200 rounded-lg flex items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-24 h-24">
          <path d={currentViseme.path} stroke="rgb(30 41 59)" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" className="transition-all duration-100" />
        </svg>
      </div>
      <div className="text-center">
        <p className="text-sm text-slate-500 font-mono">
            {currentPhoneme || "Press Play"}
        </p>
        <p className="text-xs text-slate-400">
            {currentViseme.description}
        </p>
      </div>

      <div className="flex flex-wrap gap-x-2 gap-y-1 justify-center p-2 bg-slate-200/50 rounded-lg">
        {wordFeedback.map((word, wordIdx) => (
          <div
            key={wordIdx}
            className={`px-2 py-1 rounded-md transition-colors duration-200 ${wordIdx === currentWordIndex ? 'bg-sky-500 text-white' : 'bg-white'}`}
          >
            <span className="font-semibold">{word.word}</span>
          </div>
        ))}
      </div>
      
      <button
        onClick={handlePlayToggle}
        className="px-6 py-2 bg-sky-500 hover:bg-sky-600 text-white font-bold rounded-lg transition-colors"
      >
        {isPlaying ? 'Stop' : 'Play Animation'}
      </button>
    </div>
  );
};
