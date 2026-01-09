import React from 'react';
import { View, Language } from '../types';
import { PracticeIcon, ChartIcon, FeedbackCardIcon, FluencyIcon, TranslateIcon, ChallengeIcon, LoadingIcon, SparklesIcon } from './icons';
import { LANGUAGES_CONFIG } from '../constants';

interface HomeViewProps {
  onNavigate: (view: View) => void;
  isFeedbackAvailable: boolean;
  currentLanguage: Language;
  onLanguageChange: (langCode: string) => void;
  isLoading: boolean;
  contentError: string | null;
}

const Card: React.FC<{ title: string; description: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean; }> = ({ title, description, icon, onClick, disabled }) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`group relative aspect-[5/3] w-full flex flex-col justify-between p-5 rounded-xl shadow-lg hover:shadow-2xl bg-white/80 border border-slate-200 text-left transition-all duration-300 ease-in-out transform hover:-translate-y-1 hover:scale-105 ${disabled ? 'opacity-50 cursor-not-allowed bg-slate-50/50' : 'cursor-pointer'}`}
    >
      <div className="text-sky-500">
        {icon}
      </div>
      <div>
        <h3 className="text-lg font-bold text-slate-800">{title}</h3>
        <p className="text-sm text-slate-500">{description}</p>
      </div>
    </button>
  );
};

export const HomeView: React.FC<HomeViewProps> = ({ onNavigate, isFeedbackAvailable, currentLanguage, onLanguageChange, isLoading, contentError }) => {
  const cards = [
    { 
      title: 'Practice Session', 
      description: 'Record yourself and get ready for analysis.', 
      icon: <PracticeIcon className="h-8 w-8" />,
      view: View.Practice, 
      disabled: false 
    },
    { 
      title: 'Real-time Live Coach', 
      description: 'Have a natural conversation with an AI coach.', 
      icon: <SparklesIcon className="h-8 w-8 text-fuchsia-500" />, 
      view: View.LiveConversation, 
      disabled: false 
    },
    { 
      title: 'View Last Feedback', 
      description: 'Check the analysis of your last recording.', 
      icon: <FeedbackCardIcon className="h-8 w-8" />, 
      view: View.Feedback, 
      disabled: !isFeedbackAvailable 
    },
    { 
      title: 'Check Progress', 
      description: 'See your improvement over time.', 
      icon: <ChartIcon className="h-8 w-8" />, 
      view: View.Progress, 
      disabled: false 
    },
    { 
      title: 'Minimal Pair Drills', 
      description: 'Hone your skills on similar-sounding words.', 
      icon: <ChallengeIcon />, 
      view: View.MinimalPairs, 
      disabled: false
    },
    { 
      title: 'Fluency Check', 
      description: 'Read a transcript for pronunciation & fluency.', 
      icon: <FluencyIcon />, 
      view: View.Fluency, 
      disabled: false 
    },
  ];

  return (
    <div className="animate-fade-in">
        <header className="text-center mb-8">
             <h2 className="text-3xl font-bold">Welcome Back!</h2>
             <p className="text-slate-500 mt-1">Select a language and an activity to begin.</p>
            <div className="mt-6 flex justify-center items-center">
              <div className="relative w-full sm:w-64">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <TranslateIcon className="text-slate-500" />
                </div>
                <select
                  value={currentLanguage.code}
                  onChange={(e) => onLanguageChange(e.target.value)}
                  className="appearance-none bg-white border border-slate-300 text-slate-800 text-sm rounded-lg focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500 block w-full pl-10 p-2.5 transition-colors"
                  aria-label="Select language"
                >
                  {LANGUAGES_CONFIG.map(lang => (
                    <option key={lang.code} value={lang.code}>{lang.name}</option>
                  ))}
                </select>
              </div>
            </div>
        </header>

        {isLoading && (
            <div className="flex flex-col items-center justify-center text-center my-8">
                <LoadingIcon />
                <p className="mt-2 text-lg text-slate-600">Generating new exercises with AI...</p>
            </div>
        )}
        {contentError && !isLoading && (
            <div className="my-4 p-3 bg-yellow-100/60 border border-yellow-300 text-yellow-700 rounded-lg text-center text-sm">
                {contentError}
            </div>
        )}

        <div className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 ${isLoading ? 'opacity-50 pointer-events-none' : ''}`}>
            {cards.map(card => (
                <Card 
                    key={card.title}
                    title={card.title}
                    description={card.description}
                    icon={card.icon}
                    onClick={() => onNavigate(card.view as View)}
                    disabled={card.disabled}
                />
            ))}
        </div>
    </div>
  );
};