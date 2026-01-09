import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { ProgressRecord } from '../types';
import { BadgeIcon, BackIcon } from './icons';

interface ProgressViewProps {
  progress: ProgressRecord[];
  onGoHome: () => void;
  languageName: string;
  onResetProgress: () => void;
}

const getMotivationalBadge = (averageScore: number): { title: string; message: string; color: string } => {
    if (averageScore >= 90) return { title: 'Pronunciation Pro', message: 'You sound like a native speaker!', color: 'text-green-500' };
    if (averageScore >= 75) return { title: 'Fluent Speaker', message: 'Your pronunciation is clear and consistent.', color: 'text-sky-500' };
    if (averageScore >= 50) return { title: 'Confident Communicator', message: 'You are building a strong foundation.', color: 'text-yellow-500' };
    return { title: 'Eager Learner', message: 'Keep practicing, you are on the right track!', color: 'text-slate-500' };
};


export const ProgressView: React.FC<ProgressViewProps> = ({ progress, onGoHome, languageName, onResetProgress }) => {
  if (progress.length === 0) {
    return (
      <div className="text-center text-slate-500 h-full flex flex-col justify-center items-center relative animate-fade-in">
        <p className="text-xl">No progress yet for {languageName}.</p>
        <p>Complete a few practice sessions to see your progress!</p>
         <div className="mt-12 w-full flex justify-center">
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
  }

  const chartData = progress.map((p, index) => ({
    name: `Attempt ${index + 1}`,
    score: p.score,
    date: new Date(p.date).toLocaleDateString(),
  }));

  const averageScore = Math.round(progress.reduce((acc, p) => acc + p.score, 0) / progress.length);
  const bestScore = Math.max(...progress.map(p => p.score));
  const badge = getMotivationalBadge(averageScore);

  return (
    <div className="flex flex-col gap-6 relative animate-fade-in">
      <h2 className="text-2xl font-bold text-sky-500 text-center">Your {languageName} Progress</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
        <div className="p-4 bg-slate-100/60 rounded-lg border border-slate-200">
            <p className="text-sm text-slate-500 uppercase">Average Score</p>
            <p className="text-3xl font-bold text-sky-500">{averageScore}</p>
        </div>
        <div className="p-4 bg-slate-100/60 rounded-lg border border-slate-200">
            <p className="text-sm text-slate-500 uppercase">Best Score</p>
            <p className="text-3xl font-bold text-green-500">{bestScore}</p>
        </div>
        <div className="p-4 bg-slate-100/60 rounded-lg border border-slate-200">
            <p className="text-sm text-slate-500 uppercase">Attempts</p>
            <p className="text-3xl font-bold text-yellow-500">{progress.length}</p>
        </div>
      </div>

      <div className="p-4 flex items-center gap-4 bg-slate-100/60 rounded-lg border border-slate-200">
        <BadgeIcon className={`${badge.color} text-5xl`} />
        <div>
            <h4 className={`font-bold text-lg ${badge.color}`}>{badge.title}</h4>
            <p className="text-sm text-slate-700">{badge.message}</p>
        </div>
      </div>

      <div className="w-full h-72 bg-slate-100/60 p-4 rounded-lg border border-slate-200">
        <h3 className="text-lg font-semibold text-sky-500 mb-4 text-center">Score Over Time</h3>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(100 116 139 / 0.3)" />
            <XAxis dataKey="name" stroke="rgb(148 163 184 / 0.8)" tick={{ fill: 'currentColor', fontSize: 12 }} className="text-slate-500" />
            <YAxis stroke="rgb(148 163 184 / 0.8)" domain={[0, 100]} tick={{ fill: 'currentColor', fontSize: 12 }} className="text-slate-500" />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(30, 41, 59, 0.9)',
                borderColor: '#334155'
              }}
              labelStyle={{ color: '#e2e8f0' }}
            />
            <Legend wrapperStyle={{fontSize: "14px", color: 'inherit'}} />
            <Line type="monotone" dataKey="score" stroke="#38bdf8" strokeWidth={2} dot={{ r: 4, fill: '#0ea5e9' }} activeDot={{ r: 8, stroke: '#38bdf8', strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-slate-100/60 p-4 rounded-lg border border-slate-200">
        <h3 className="text-lg font-semibold text-sky-500 mb-4 text-center">Practice History</h3>
        <div className="max-h-60 overflow-y-auto pr-2">
            <ul className="space-y-2">
                {progress.slice().reverse().map((record, index) => (
                    <li key={index} className="flex justify-between items-center p-3 bg-slate-200/50 rounded-lg">
                        <div>
                            <p className="text-slate-700 font-medium">"{record.phraseText}"</p>
                            <p className="text-xs text-slate-500">{new Date(record.date).toLocaleString()}</p>
                        </div>
                        <span className="text-xl font-bold text-sky-600">{record.score}</span>
                    </li>
                ))}
            </ul>
        </div>
      </div>

       <div className="mt-8 w-full flex flex-col sm:flex-row-reverse justify-center items-center gap-4 border-t border-slate-200 pt-6">
        <button 
          onClick={onGoHome} 
          className="flex items-center gap-2 px-6 py-2 bg-slate-500 hover:bg-slate-600 text-white font-bold rounded-lg transition-colors"
          aria-label="Go back to home"
        >
          <BackIcon />
          Back to Home
        </button>
        <button
          onClick={() => {
            if (window.confirm(`Are you sure you want to reset all your progress for ${languageName}? This action cannot be undone.`)) {
                onResetProgress();
            }
          }}
          className="px-6 py-2 bg-red-100/60 hover:bg-red-200/80 text-red-700 font-bold rounded-lg transition-colors border border-red-300"
        >
            Reset Progress
        </button>
      </div>

    </div>
  );
};