/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React from 'react';

interface WelcomeScreenProps {
    onStart: () => Promise<void>;
    apiKeyError: string | null;
    isApiKeySelected: boolean;
    onSelectKey: () => Promise<void>;
}

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onStart, apiKeyError, isApiKeySelected, onSelectKey }) => {

    const handleStartClick = async () => {
        try {
            await onStart();
        } catch (error) {
            // Error is handled by the parent component, but we catch it here
            // to prevent an "uncaught promise rejection" warning in the console.
            console.error("Session start process failed:", error);
        }
    };

    const handleSelectKeyClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        await onSelectKey();
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4 sm:p-6 lg:p-8">
            <div className="w-full max-w-3xl text-center">
                <h1 className="text-4xl sm:text-5xl font-bold mb-2">Chat With PF Circulars</h1>
                <p className="text-gem-offwhite/70 mb-12">
                    Explore Provident Fund circulars using AI. The latest documents are fetched and indexed for you to ask questions.
                </p>

                <div className="w-full max-w-xl mx-auto mb-8">
                     {!isApiKeySelected ? (
                        <button
                            onClick={handleSelectKeyClick}
                            className="w-full bg-gem-blue hover:bg-blue-500 text-white font-semibold rounded-lg py-3 px-5 text-center focus:outline-none focus:ring-2 focus:ring-gem-blue"
                        >
                            Select Gemini API Key to Begin
                        </button>
                    ) : (
                        <div className="w-full bg-gem-slate border border-gem-mist/50 rounded-lg py-3 px-5 text-center text-gem-teal font-semibold">
                            ✓ API Key Selected
                        </div>
                    )}
                     {apiKeyError && <p className="text-red-500 text-sm mt-2">{apiKeyError}</p>}
                </div>
                
                <div className="w-full max-w-xl mx-auto">
                    <button 
                        onClick={handleStartClick}
                        disabled={!isApiKeySelected}
                        className="w-full px-6 py-4 rounded-lg bg-gem-blue hover:bg-blue-500 text-white font-bold text-lg transition-colors disabled:bg-gem-mist/50 disabled:cursor-not-allowed"
                        title={!isApiKeySelected ? "Please select an API key first" : "Start chat session"}
                    >
                        Start Chat Session
                    </button>
                </div>
            </div>
        </div>
    );
};

export default WelcomeScreen;