import React, { useState, useEffect } from 'react';
import Scene3D from './components/Scene3D';
import ControlPanel from './components/ControlPanel';
import VoiceAssistant from './components/VoiceAssistant';
import VeoStudio from './components/VeoStudio';
import { AppMode, GeneratedScene } from './types';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.IMMERSIVE);
  const [sceneUrl, setSceneUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [sceneHistory, setSceneHistory] = useState<GeneratedScene[]>([]);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [currentPrompt, setCurrentPrompt] = useState<string>('');

  const handleSceneGenerated = (url: string, prompt?: string) => {
    if (prompt) setCurrentPrompt(prompt);
    setIsTransitioning(true);

    // Add to history
    const newScene: GeneratedScene = {
      id: Date.now().toString(),
      url,
      prompt: prompt || 'Unknown location',
      timestamp: Date.now()
    };
    setSceneHistory(prev => [...prev, newScene]);

    // Transition effect
    setTimeout(() => {
      setSceneUrl(url);
      setTimeout(() => setIsTransitioning(false), 500);
    }, 300);
  };

  return (
    <div className="relative w-full h-full bg-black font-sans overflow-hidden">

      {/* Teleportation Flash Effect */}
      {isTransitioning && (
        <div className="absolute inset-0 z-50 bg-cyan-400 animate-[flash_0.6s_ease-in-out] pointer-events-none"
             style={{
               animation: 'flash 0.6s ease-in-out',
               opacity: 0
             }}
        />
      )}

      {/* 3D Background - Always mounted to maintain context, but hidden if needed */}
      <Scene3D imageUrl={sceneUrl} isGenerating={isGenerating} />

      {/* Main UI Overlay */}
      <ControlPanel
        mode={mode}
        setMode={setMode}
        onSceneGenerated={handleSceneGenerated}
        setIsGenerating={setIsGenerating}
        isGenerating={isGenerating}
      />

      {/* Feature Modules */}
      {mode === AppMode.VEO_STUDIO && <VeoStudio />}

      {/* AI Voice Assistant - Guides user and describes scenes */}
      <VoiceAssistant
        autoGreet={true}
        isGenerating={isGenerating}
        currentScene={sceneUrl ? currentPrompt : null}
      />

      {/* Scene History Counter */}
      {sceneHistory.length > 0 && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-40 bg-black/60 backdrop-blur-md border border-cyan-500/30 px-4 py-2 rounded-full">
          <span className="text-cyan-400 font-mono text-xs">
            LOCATIONS VISITED: {sceneHistory.length}
          </span>
        </div>
      )}

      {/* Overlay Visual Effects (Vignette & Scanlines) */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.6)_100%)] z-30"></div>
      <div className="pointer-events-none absolute inset-0 opacity-[0.03] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-30 bg-[length:100%_2px,3px_100%] pointer-events-none"></div>

      <style>{`
        @keyframes flash {
          0% { opacity: 0; }
          50% { opacity: 0.8; }
          100% { opacity: 0; }
        }
      `}</style>
    </div>
  );
};

export default App;
