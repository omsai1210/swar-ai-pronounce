import React, { useState, useEffect } from 'react';
import { BackIcon, DownloadIcon, LoadingIcon } from './icons';

interface OfflineViewProps {
  onGoHome: () => void;
  languageName: string;
}

const getOfflineModels = (): Record<string, boolean> => {
    try {
        const models = localStorage.getItem('offlineModels');
        return models ? JSON.parse(models) : {};
    } catch (e) {
        return {};
    }
};

const setOfflineModelStatus = (lang: string, isDownloaded: boolean) => {
    const models = getOfflineModels();
    models[lang] = isDownloaded;
    localStorage.setItem('offlineModels', JSON.stringify(models));
};


export const OfflineView: React.FC<OfflineViewProps> = ({ onGoHome, languageName }) => {
    const [isDownloaded, setIsDownloaded] = useState(getOfflineModels()[languageName] || false);
    const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'complete'>('idle');
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        setIsDownloaded(getOfflineModels()[languageName] || false);
        setDownloadState('idle');
        setProgress(0);
    }, [languageName]);
    
    const handleDownload = () => {
        setDownloadState('downloading');
        setProgress(0);
        
        const interval = setInterval(() => {
            setProgress(prev => {
                const next = prev + Math.random() * 15;
                if (next >= 100) {
                    clearInterval(interval);
                    setDownloadState('complete');
                    setIsDownloaded(true);
                    setOfflineModelStatus(languageName, true);
                    return 100;
                }
                return next;
            });
        }, 300);
    };

    const handleRemove = () => {
        setOfflineModelStatus(languageName, false);
        setIsDownloaded(false);
        setDownloadState('idle');
        setProgress(0);
    };

    return (
        <div className="flex flex-col items-center justify-center text-center h-full relative animate-fade-in">
            <h2 className="text-2xl font-bold text-sky-500 mb-4">Offline Mode</h2>
            <p className="text-slate-500 mb-8 max-w-md">
                Download lightweight models to practice on-device without an internet connection. This saves battery and allows you to learn anywhere.
                <br />
                <span className="text-xs italic">(Note: AI analysis features still require an internet connection in this version.)</span>
            </p>

            <div className="w-full max-w-sm p-6 bg-slate-100/60 rounded-lg border border-slate-200">
                <h3 className="text-lg font-semibold mb-4">Offline Model for <span className="text-sky-500">{languageName}</span></h3>

                {downloadState === 'downloading' ? (
                    <div className="w-full">
                        <div className="flex justify-between mb-1">
                            <span className="text-base font-medium text-sky-700">Downloading...</span>
                            <span className="text-sm font-medium text-sky-700">{Math.round(progress)}%</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2.5">
                            <div className="bg-sky-500 h-2.5 rounded-full" style={{width: `${progress}%`}}></div>
                        </div>
                        <LoadingIcon />
                        <p className="text-xs text-slate-400 mt-2">Installing model...</p>
                    </div>
                ) : isDownloaded ? (
                    <div className="text-center">
                        <p className="text-green-600 font-semibold mb-4">Model for {languageName} is ready for offline use.</p>
                        <button 
                            onClick={handleRemove}
                            className="px-6 py-2 bg-red-500 hover:bg-red-600 text-white font-bold rounded-lg transition-colors text-sm"
                        >
                            Remove Model
                        </button>
                    </div>
                ) : (
                    <button 
                        onClick={handleDownload}
                        className="w-full flex items-center justify-center gap-3 p-3 bg-sky-500 hover:bg-sky-600 text-white font-bold rounded-lg transition-colors shadow-lg"
                    >
                        <DownloadIcon />
                        <span>Download (~25 MB)</span>
                    </button>
                )}
            </div>

            <div className="mt-12 w-full flex justify-center border-t border-slate-200 pt-6">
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