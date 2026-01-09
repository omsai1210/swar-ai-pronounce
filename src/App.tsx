// FIX: Corrected the import statement for React and its hooks.
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PracticeView } from './components/PracticeView';
import { FeedbackView } from './components/FeedbackView';
import { ProgressView } from './components/ProgressView';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { Feedback, PracticePhrase, ProgressRecord, UserProfile, View, Language, MinimalPair } from './types';
import { FALLBACK_PRACTICE_PHRASES, LANGUAGES_CONFIG, FALLBACK_MINIMAL_PAIRS } from './constants';
import { ProfileView } from './components/ProfileView';
import { FluencyView } from './components/FluencyView';
import { ProfileSetupView } from './components/ProfileSetupView';
import { MinimalPairsView } from './components/MinimalPairsView';
import { LiveConversationView } from './components/LiveConversationView';
import { generatePracticePhrases, generateMinimalPairs } from './services/geminiService';
import { LoadingIcon } from './components/icons';


const App: React.FC = () => {
  const [streak, setStreak] = useState(0);

  const [currentLanguage, setCurrentLanguage] = useState<Language>(LANGUAGES_CONFIG[0]);
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [currentView, setCurrentView] = useState<View>(View.Home);
  const [destinationView, setDestinationView] = useState<View | null>(null); // State to remember where user wants to go
  const [currentPhrase, setCurrentPhrase] = useState<PracticePhrase | undefined>(undefined);
  const [latestFeedback, setLatestFeedback] = useState<Feedback | null>(null);
  const [progress, setProgress] = useState<ProgressRecord[]>([]);
  
  const [practicePhrases, setPracticePhrases] = useState<Record<string, PracticePhrase[]>>({});
  const [minimalPairs, setMinimalPairs] = useState<Record<string, MinimalPair[]>>({});
  const [isContentLoading, setIsContentLoading] = useState(true);
  const [contentError, setContentError] = useState<string | null>(null);


  const handleDifficultyChange = (difficulty: 'all' | 'easy' | 'medium' | 'hard') => {
    setDifficultyFilter(difficulty);
  };

  useEffect(() => {
    const loadContentForLanguage = async (langCode: string, langName: string) => {
        // If content is already loaded, don't fetch again.
        if (practicePhrases[langCode] && minimalPairs[langCode]) {
            setIsContentLoading(false);
            return;
        }
        setIsContentLoading(true);
        setContentError(null);
        try {
            const [phrasesResponse, pairsResponse] = await Promise.all([
                generatePracticePhrases(langName, 15),
                generateMinimalPairs(langName, 10)
            ]);

            const phrasesWithIds = phrasesResponse.map((p, i) => ({ ...p, id: Date.now() + i }));
            const pairsWithIds = pairsResponse.map((p, i) => ({ ...p, id: Date.now() + i }));

            setPracticePhrases(prev => ({ ...prev, [langCode]: phrasesWithIds }));
            setMinimalPairs(prev => ({ ...prev, [langCode]: pairsWithIds }));

        } catch (error) {
            console.error("Failed to load AI-generated content:", error);
            setContentError(`Could not load new content for ${langName}. Using standard exercises.`);
            setPracticePhrases(prev => ({ ...prev, [langCode]: FALLBACK_PRACTICE_PHRASES[langCode] || [] }));
            setMinimalPairs(prev => ({ ...prev, [langCode]: FALLBACK_MINIMAL_PAIRS[langCode] || [] }));
        } finally {
            setIsContentLoading(false);
        }
    };

    loadContentForLanguage(currentLanguage.code, currentLanguage.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLanguage]);

  const filteredPhrases = useMemo(() => {
    const allPhrases = practicePhrases[currentLanguage.code] || [];
    if (allPhrases.length === 0) return [];

    // Filter out completed phrases
    const completedPhrasesKey = `completedPhrases_${userProfile?.email}_${currentLanguage.code}`;
    const storedCompleted = userProfile ? localStorage.getItem(completedPhrasesKey) : null;
    const completedIds = storedCompleted ? JSON.parse(storedCompleted) : [];
    const completedIdSet = new Set<number>(completedIds);

    const availablePhrases = allPhrases.filter(p => !completedIdSet.has(p.id));
    
    if (difficultyFilter === 'all') {
      return availablePhrases;
    }
    const phrases = availablePhrases.filter(p => p.difficulty === difficultyFilter);
    return phrases.length > 0 ? phrases : availablePhrases; // Fallback to all *available* phrases
  }, [currentLanguage.code, difficultyFilter, practicePhrases, userProfile?.email]);

  // Profile and initial data loading
  useEffect(() => {
    try {
      const storedProfile = localStorage.getItem('userProfile');
      if (storedProfile) {
        setUserProfile(JSON.parse(storedProfile));
      }

      const storedProgress = localStorage.getItem('pronunciationProgress');
      if (storedProgress) {
        setProgress(JSON.parse(storedProgress));
      }

      const storedLanguageCode = localStorage.getItem('pronunciationLanguage');
      if (storedLanguageCode) {
        const lang = LANGUAGES_CONFIG.find(l => l.code === storedLanguageCode);
        if (lang) {
          setCurrentLanguage(lang);
        }
      }
    } catch (error) {
      console.error("Failed to load data from localStorage", error);
    }
  }, []);

  const handleProfileSave = (profile: UserProfile) => {
    try {
        localStorage.setItem('userProfile', JSON.stringify(profile));
        setUserProfile(profile);
        setCurrentView(destinationView || View.Home); // Go where user intended, or home
        setDestinationView(null);
    } catch (error) {
        console.error("Failed to save user profile to localStorage", error);
    }
  };

  const handleProfileCancel = () => {
    setCurrentView(View.Home);
    setDestinationView(null);
  };

  // Streak calculation
  useEffect(() => {
    if(!userProfile) return; // Don't calculate streak if no profile

    const streakData = localStorage.getItem('streakData');
    if (streakData) {
      const { count, lastDate } = JSON.parse(streakData);
      const today = new Date().setHours(0, 0, 0, 0);
      const lastPracticeDay = new Date(lastDate).setHours(0, 0, 0, 0);
      const yesterday = new Date(today).setDate(new Date(today).getDate() - 1);

      if (lastPracticeDay === today) {
        setStreak(count);
      } else if (lastPracticeDay === yesterday) {
        setStreak(count); // Will be incremented on next completion
      } else {
        setStreak(0); // Streak broken
      }
    }
  }, [userProfile]);

  const updateStreak = useCallback(() => {
    const streakData = localStorage.getItem('streakData');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let currentCount = 0;
    
    if (streakData) {
      const { count, lastDate } = JSON.parse(streakData);
      const lastPracticeDay = new Date(lastDate);
      lastPracticeDay.setHours(0, 0, 0, 0);
      
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);

      if (lastPracticeDay.getTime() === today.getTime()) {
        // Already practiced today, don't increment
        setStreak(count);
        return;
      } else if (lastPracticeDay.getTime() === yesterday.getTime()) {
        // Practiced yesterday, increment streak
        currentCount = count + 1;
      } else {
        // Missed a day, reset streak
        currentCount = 1;
      }
    } else {
      // First time practicing
      currentCount = 1;
    }

    setStreak(currentCount);
    localStorage.setItem('streakData', JSON.stringify({ count: currentCount, lastDate: new Date().toISOString() }));
  }, []);
  
  useEffect(() => {
    // When language changes, reset filter to 'all'.
    setDifficultyFilter('all');
  }, [currentLanguage]);

  useEffect(() => {
    if (filteredPhrases.length > 0) {
        setCurrentPhrase(filteredPhrases[0]);
    } else {
        setCurrentPhrase(undefined);
    }
    setLatestFeedback(null);
    if (currentView === View.Feedback) {
      setCurrentView(View.Practice);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredPhrases]);

  // FIX: Fixed a syntax error in the catch block. The missing braces broke the component's scope, causing all subsequent errors.
  const saveProgress = useCallback((newProgress: ProgressRecord[]) => {
    try {
      localStorage.setItem('pronunciationProgress', JSON.stringify(newProgress));
      setProgress(newProgress);
    } catch (error) {
      console.error("Failed to save progress to localStorage", error);
    }
  }, []);
  
  const handleLanguageChange = (langCode: string) => {
    const newLang = LANGUAGES_CONFIG.find(l => l.code === langCode);
    if (newLang) {
      setCurrentLanguage(newLang);
      localStorage.setItem('pronunciationLanguage', newLang.code);
    }
  };

  const handleAnalysisComplete = (feedback: Feedback, practicedPhrase: PracticePhrase) => {
    setLatestFeedback(feedback);
    setCurrentPhrase(practicedPhrase); // Keep track of the phrase that was just analyzed
    const newRecord: ProgressRecord = {
      phraseId: practicedPhrase.id,
      phraseText: practicedPhrase.text,
      score: feedback.overallScore,
      date: new Date().toISOString(),
      languageCode: currentLanguage.code,
    };
    saveProgress([...progress, newRecord]);

    // Add to completed phrases
    if (userProfile) {
        const completedPhrasesKey = `completedPhrases_${userProfile.email}_${currentLanguage.code}`;
        const storedCompleted = localStorage.getItem(completedPhrasesKey);
        const completedIds = storedCompleted ? JSON.parse(storedCompleted) : [];
        const completedIdSet = new Set<number>(completedIds);
        completedIdSet.add(practicedPhrase.id);
        localStorage.setItem(completedPhrasesKey, JSON.stringify(Array.from(completedIdSet)));
    }

    updateStreak();
    setCurrentView(View.Feedback);
  };
  
  const handleTryAgain = () => {
      setLatestFeedback(null);
      setCurrentView(View.Practice);
  };

  const selectNextPhrase = () => {
    if (!currentPhrase || filteredPhrases.length === 0) return;
    const currentIndex = filteredPhrases.findIndex(p => p.id === currentPhrase.id);
    const nextIndex = (currentIndex + 1) % filteredPhrases.length;
    setCurrentPhrase(filteredPhrases[nextIndex]);
    handleTryAgain();
  };
  
  const handleGoHome = () => {
    setCurrentView(View.Home);
  };

  const handleNavigate = (view: View) => {
    if (userProfile) {
        if (view === View.Feedback && !latestFeedback) return;
        setCurrentView(view);
    } else {
        // User has no profile, prompt them to create one.
        setDestinationView(view); // Remember where they wanted to go
        setCurrentView(View.ProfileSetup);
    }
  };

  const handleResetProgress = () => {
    if (!userProfile) return;

    // Reset progress records
    const remainingProgress = progress.filter(p => p.languageCode !== currentLanguage.code);
    saveProgress(remainingProgress);

    // Reset completed phrases
    const completedPhrasesKey = `completedPhrases_${userProfile.email}_${currentLanguage.code}`;
    localStorage.removeItem(completedPhrasesKey);
    
    alert(`Your progress for ${currentLanguage.name} has been reset.`);
    setCurrentView(View.Home);
  };


  const progressForLanguage = progress.filter(p => p.languageCode === currentLanguage.code);

  const renderView = () => {
    switch (currentView) {
      case View.ProfileSetup:
        return <ProfileSetupView onProfileSave={handleProfileSave} onCancel={handleProfileCancel} />;
      case View.Practice:
        if (isContentLoading && !currentPhrase) {
            return <div className="flex flex-col items-center justify-center h-full text-slate-600"><LoadingIcon /><p className="mt-2">Loading practice phrases...</p></div>;
        }
        if (!currentPhrase) {
             return <div className="text-center text-slate-500 p-8">
                <h3 className="text-xl font-bold mb-2">All Done!</h3>
                <p>Congratulations! You've completed all available phrases for this selection.</p>
                <p className="text-sm mt-1">Try changing the difficulty filter or resetting your progress to practice again.</p>
             </div>;
        }
        return <PracticeView 
            phrase={currentPhrase} 
            onAnalysisComplete={handleAnalysisComplete} 
            language={currentLanguage}
            onGoHome={handleGoHome}
            difficultyFilter={difficultyFilter}
            onDifficultyChange={handleDifficultyChange}
        />;
      case View.Feedback:
        return <FeedbackView 
          feedback={latestFeedback} 
          phrase={currentPhrase!} 
          onTryAgain={handleTryAgain} 
          onNextPhrase={selectNextPhrase}
          onGoHome={handleGoHome}
          languageCode={currentLanguage.code}
        />;
      case View.Progress:
        return <ProgressView 
          progress={progressForLanguage} 
          onGoHome={handleGoHome}
          languageName={currentLanguage.name}
          onResetProgress={handleResetProgress}
        />;
      case View.Profile:
        if (!userProfile) return null; // Should not happen with new handleNavigate logic
        return <ProfileView
          userProfile={userProfile}
          onGoHome={handleGoHome}
          onNavigateToProgress={() => setCurrentView(View.Progress)}
          currentLanguageName={currentLanguage.name}
        />;
      case View.Fluency:
        return <FluencyView 
          onGoHome={handleGoHome}
          language={currentLanguage.code}
          languageName={currentLanguage.name}
        />;
      case View.MinimalPairs:
        return <MinimalPairsView 
          onGoHome={handleGoHome}
          languageCode={currentLanguage.code}
          languageName={currentLanguage.name}
          pairs={minimalPairs[currentLanguage.code] || []}
          isLoading={isContentLoading && !minimalPairs[currentLanguage.code]}
        />;
      case View.LiveConversation:
        return <LiveConversationView 
            onGoHome={handleGoHome}
            languageName={currentLanguage.name}
        />;
      case View.Home:
      default:
        return <HomeView
          onNavigate={handleNavigate}
          isFeedbackAvailable={!!latestFeedback}
          currentLanguage={currentLanguage}
          onLanguageChange={handleLanguageChange}
          isLoading={isContentLoading && !practicePhrases[currentLanguage.code]}
          contentError={contentError}
        />;
    }
  };

  return (
    <div className="min-h-screen font-sans">
      <Navbar 
        streak={streak} 
        onProfileClick={() => handleNavigate(View.Profile)} 
      />
      <div className="pt-24 p-4 flex flex-col items-center min-h-screen justify-center">
        <div className="w-full max-w-5xl mx-auto flex flex-col h-full">
          <main className="flex-grow bg-white rounded-xl shadow-2xl shadow-sky-900/10 border border-slate-200 p-4 sm:p-6 mb-4">
            {renderView()}
          </main>
        </div>
      </div>
    </div>
  );
};

export default App;