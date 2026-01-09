

import React, { useState } from 'react';
import type { UserProfile } from '../types';

interface ProfileSetupViewProps {
  onProfileSave: (profile: UserProfile) => void;
  onCancel: () => void;
}

const InputField: React.FC<{ label: string; type: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; placeholder: string; required?: boolean }> = 
({ label, type, value, onChange, placeholder, required }) => (
    <div>
        <label className="block mb-2 text-sm font-medium text-slate-900">{label}</label>
        <input 
            type={type}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            required={required}
            className="bg-gray-50 border border-gray-300 text-slate-900 text-sm rounded-lg focus:ring-sky-500 focus:border-sky-500 block w-full p-2.5"
        />
    </div>
);


export const ProfileSetupView: React.FC<ProfileSetupViewProps> = ({ onProfileSave, onCancel }) => {
    const [fullName, setFullName] = useState('');
    const [age, setAge] = useState('');
    const [gender, setGender] = useState('');
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!fullName || !age || !email) {
            setError('Please fill in your name, age, and email.');
            return;
        }
        const ageNum = parseInt(age, 10);
        if (isNaN(ageNum) || ageNum <= 0 || ageNum > 120) {
            setError('Please enter a valid age.');
            return;
        }
        if (!/\S+@\S+\.\S+/.test(email)) {
            setError('Please enter a valid email address.');
            return;
        }
        setError('');
        onProfileSave({
            fullName,
            age: ageNum,
            gender,
            email
        });
    };

    return (
        <div className="flex flex-col items-center justify-center text-center h-full relative animate-fade-in">
            <h2 className="text-2xl font-bold text-sky-500">Complete Your Profile</h2>
            <p className="text-slate-500 mb-6">Please set up your profile to access all features.</p>
            
            <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 text-left">
                <InputField label="Full Name" type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Alex Doe" required />
                <InputField label="Email Address" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="alex.doe@example.com" required />
                <InputField label="Age" type="number" value={age} onChange={e => setAge(e.target.value)} placeholder="28" required />
                
                <div>
                    <label className="block mb-2 text-sm font-medium text-slate-900">Gender (Optional)</label>
                    <input 
                        type="text"
                        value={gender}
                        onChange={e => setGender(e.target.value)}
                        placeholder="e.g., Male, Female, Non-binary"
                        className="bg-gray-50 border border-gray-300 text-slate-900 text-sm rounded-lg focus:ring-sky-500 focus:border-sky-500 block w-full p-2.5"
                    />
                </div>

                {error && <p className="text-red-600 text-sm text-center">{error}</p>}

                <div className="pt-4 flex flex-col sm:flex-row-reverse gap-4">
                    <button type="submit" className="w-full px-8 py-3 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-lg transition-all duration-200 shadow-lg shadow-sky-400/30">
                        Save and Continue
                    </button>
                    <button 
                        type="button" 
                        onClick={onCancel} 
                        className="w-full px-8 py-3 bg-slate-500 hover:bg-slate-600 text-white font-bold rounded-lg transition-all duration-200"
                    >
                        Maybe Later
                    </button>
                </div>
            </form>
        </div>
    );
};