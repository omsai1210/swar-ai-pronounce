import React from 'react';
import { CoachIcon, FireIcon, UserIcon } from './icons';

interface NavbarProps {
  streak: number;
  onProfileClick: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ streak, onProfileClick }) => {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200 shadow-sm">
      <div className="max-w-5xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-2">
            <CoachIcon />
            <span className="text-xl font-bold text-sky-500">
              Pronunciation Coach
            </span>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1 text-orange-500">
              <FireIcon />
              <span className="font-bold text-lg">{streak}</span>
            </div>
            <button onClick={onProfileClick} className="p-2 rounded-full text-slate-500 hover:bg-slate-200 transition-colors" aria-label="Profile">
                <UserIcon />
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};