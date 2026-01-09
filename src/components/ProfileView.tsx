

import React from 'react';
import { UserIcon, ChartIcon, BackIcon } from './icons';
import type { UserProfile } from '../types';

interface ProfileViewProps {
  onGoHome: () => void;
  onNavigateToProgress: () => void;
  currentLanguageName: string;
  userProfile: UserProfile;
}

const ProfileInfoCard: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="bg-slate-100/60 p-4 rounded-lg border border-slate-200">
    <p className="text-sm font-semibold text-sky-500 uppercase tracking-wider">{label}</p>
    <p className="text-lg text-slate-800 mt-1 break-words">{value}</p>
  </div>
);


export const ProfileView: React.FC<ProfileViewProps> = ({ onGoHome, onNavigateToProgress, currentLanguageName, userProfile }) => {
  return (
    <div className="flex flex-col items-center gap-6 relative animate-fade-in">
      <h2 className="text-2xl font-bold text-sky-500">Your Profile</h2>

      <div className="w-full flex flex-col items-center gap-4 p-6 bg-slate-100/60 rounded-lg border border-slate-200">
         <div className="p-4 bg-slate-200 rounded-full">
            <UserIcon />
         </div>
         <h3 className="text-xl font-bold">{userProfile.fullName}</h3>
      </div>

       <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ProfileInfoCard label="Email" value={userProfile.email} />
            <ProfileInfoCard label="Age" value={String(userProfile.age)} />
            <ProfileInfoCard label="Gender" value={userProfile.gender || 'Not specified'} />
            <ProfileInfoCard label="Learning" value={currentLanguageName} />
       </div>

       <button 
        onClick={onNavigateToProgress} 
        className="w-full flex items-center justify-center gap-3 p-4 bg-sky-500 hover:bg-sky-600 text-white font-bold rounded-lg transition-colors shadow-lg shadow-sky-400/30"
       >
         <ChartIcon className="h-6 w-6" />
         <span>View My {currentLanguageName} Progress</span>
       </button>
      
      <div className="mt-8 w-full flex justify-center">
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