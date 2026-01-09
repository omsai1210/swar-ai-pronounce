import React, { useState } from 'react';
import type { Feedback, PracticePhrase, WordFeedback } from '../types';
import { NextIcon, RetryIcon, BackIcon, LightbulbIcon } from './icons';

interface FeedbackViewProps {
  feedback: Feedback | null;
  phrase: PracticePhrase;
  onTryAgain: () => void;
  onNextPhrase: () => void;
  onGoHome: () => void;
  languageCode: string;
}

export const ScoreCircle: React.FC<{ score: number; size?: 'sm' | 'md' | 'lg' }> = ({ score, size = 'lg' }) => {
  const sizeClasses = size === 'sm' ? 'w-16 h-16 text-sm' : size === 'md' ? 'w-24 h-24 text-xl' : 'w-32 h-32 text-3xl';
  const radius = size === 'sm' ? 22 : size === 'md' ? 35 : 45;
  const strokeWidth = size === 'sm' ? 4 : size === 'md' ? 8 : 10;
  
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 80 ? 'text-green-500' : score >= 50 ? 'text-yellow-500' : 'text-red-500';
  
  return (
    <div className={`relative ${sizeClasses}`}>
      <svg className="w-full h-full" viewBox="0 0 100 100">
        <circle
          className="text-slate-200"
          strokeWidth={strokeWidth}
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx="50"
          cy="50"
        />
        <circle
          className={`${color} transition-all duration-1000 ease-in-out`}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx="50"
          cy="50"
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div className={`absolute inset-0 flex items-center justify-center font-bold ${color}`}>
        {score}
      </div>
    </div>
  );
};

const getScoreColorClasses = (score: number, type: 'text' | 'bg' | 'border') => {
    const colors = {
      high: { text: 'text-green-700', bg: 'bg-green-100/60', border: 'border-green-300' },
      medium: { text: 'text-yellow-700', bg: 'bg-yellow-100/60', border: 'border-yellow-300' },
      low: { text: 'text-red-700', bg: 'bg-red-100/60', border: 'border-red-300' },
    };
    const level = score >= 80 ? 'high' : score >= 50 ? 'medium' : 'low';
    return colors[level][type];
};

const WordAnalysis: React.FC<{ wordFeedback: WordFeedback[], onWordClick: (index: number) => void, expandedIndex: number | null }> = ({ wordFeedback, onWordClick, expandedIndex }) => {
  return (
    <div className="w-full">
      <div className="flex flex-wrap gap-2 justify-center cursor-pointer">
        {wordFeedback.map((wordData, index) => (
          <span
            key={index}
            onClick={() => onWordClick(index)}
            className={`px-3 py-1 rounded-md text-lg font-semibold transition-all duration-200 ${getScoreColorClasses(wordData.score, 'text')} ${getScoreColorClasses(wordData.score, 'bg')}`}
          >
            {wordData.word}
          </span>
        ))}
      </div>
      {expandedIndex !== null && wordFeedback[expandedIndex] && (
        <div className="mt-4 p-4 bg-white rounded-lg border-2 animate-fade-in" style={{ borderColor: 'currentColor', color: getScoreColorClasses(wordFeedback[expandedIndex].score, 'text').replace('text-', '') }}>
           <h4 className="font-bold text-lg mb-2">Phoneme Breakdown for "{wordFeedback[expandedIndex].word}"</h4>
           <div className="flex flex-wrap gap-2">
            {wordFeedback[expandedIndex].phonemes?.map((p, pIndex) => (
               <div key={pIndex} className="group relative text-left p-2 rounded-md border" style={{ backgroundColor: getScoreColorClasses(p.score, 'bg').replace('bg-','')}}>
                 <p className={`font-mono font-semibold text-lg ${getScoreColorClasses(p.score, 'text')}`}>{p.phoneme} <span className="text-sm font-sans">({p.score}/100)</span></p>
                 <p className="text-xs text-slate-600">{p.feedback}</p>
               </div>
            ))}
           </div>
        </div>
      )}
    </div>
  );
};

export const FeedbackView: React.FC<FeedbackViewProps> = ({ feedback, phrase, onTryAgain, onNextPhrase, onGoHome }) => {
  const [expandedWordIndex, setExpandedWordIndex] = useState<number | null>(null);

  if (!feedback) {
    return (
      <div className="text-center text-slate-500 animate-fade-in">
        <p>No feedback available.</p>
        <p>Complete a practice session to see your results.</p>
        <button onClick={onTryAgain} className="mt-4 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-lg transition-colors">
            Go to Practice
        </button>
      </div>
    );
  }

  const handleWordClick = (index: number) => {
    setExpandedWordIndex(prevIndex => (prevIndex === index ? null : index));
  };

  return (
    <div className="flex flex-col items-center gap-6 relative animate-fade-in">
      <h2 className="text-2xl font-bold text-sky-500">Your Feedback</h2>
      
      <div className="flex flex-col items-center p-6 bg-slate-100/60 rounded-lg border border-slate-200 w-full">
        <ScoreCircle score={feedback.overallScore} />
        <h3 className="text-2xl font-bold mt-3">{feedback.qualitativeOverallFeedback}</h3>
        <p className="mt-2 text-lg text-slate-700 text-center">"{phrase.text}"</p>
      </div>
      
      {feedback.keyTakeaways && feedback.keyTakeaways.length > 0 && (
        <div className="w-full p-4 bg-slate-100/60 rounded-lg border border-slate-200">
          <h3 className="text-lg font-semibold text-sky-500 mb-3 text-center">Key Takeaways</h3>
          <ul className="space-y-2">
            {feedback.keyTakeaways.map((tip, index) => (
              <li key={index} className="flex items-start gap-3">
                <div className="flex-shrink-0 mt-1">
                    <LightbulbIcon className="h-5 w-5 text-yellow-500" />
                </div>
                <p className="text-sm text-slate-700 text-left">{tip}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="w-full p-6 bg-slate-100/60 rounded-lg border border-slate-200">
        <h3 className="text-lg font-semibold text-sky-500 mb-4 text-center">Word-by-Word Breakdown</h3>
        <p className="text-center text-xs text-slate-500 mb-4">Click on a word to see its phoneme analysis.</p>
        <WordAnalysis 
          wordFeedback={feedback.wordFeedback}
          onWordClick={handleWordClick}
          expandedIndex={expandedWordIndex}
        />
      </div>

      <div className="flex gap-4 mt-2">
        <button onClick={onTryAgain} className="flex items-center justify-center px-6 py-2 bg-slate-500 hover:bg-slate-600 text-white font-bold rounded-lg transition-colors">
          <RetryIcon />
          <span className="ml-2">Try Again</span>
        </button>
        <button onClick={onNextPhrase} className="flex items-center justify-center px-6 py-2 bg-sky-500 hover:bg-sky-600 text-white font-bold rounded-lg transition-colors">
          <span className="mr-2">Next Phrase</span>
          <NextIcon />
        </button>
      </div>

      <div className="mt-8 w-full flex justify-center border-t border-slate-200 pt-6">
        <button 
          onClick={onGoHome} 
          className="flex items-center gap-2 px-6 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg transition-colors"
          aria-label="Go back to home"
        >
          <BackIcon />
          Back to Home
        </button>
      </div>
    </div>
  );
};