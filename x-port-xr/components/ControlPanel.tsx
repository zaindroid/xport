import React, { useState, useRef, useEffect } from 'react';
import { AppMode, ImageSize } from '../types';
import { generateScene } from '../services/gemini';
import { Globe, Video, Zap, Maximize, Loader2, Aperture, AlertTriangle, Mic, MicOff } from 'lucide-react';

interface ControlPanelProps {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  onSceneGenerated: (url: string, prompt?: string) => void;
  setIsGenerating: (is: boolean) => void;
  isGenerating: boolean;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  mode,
  setMode,
  onSceneGenerated,
  setIsGenerating,
  isGenerating
}) => {
  const [prompt, setPrompt] = useState('');
  const [resolution, setResolution] = useState<ImageSize>(ImageSize.Resolution_1K);
  const [error, setError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // Initialize Web Speech API
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setPrompt(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
        setError(`Voice input error: ${event.error}`);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (!recognitionRef.current) {
      setError('Voice input not supported in this browser. Try Chrome or Edge.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setError(null);
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setIsGenerating(true);
    setError(null);

    try {
      const url = await generateScene(prompt, resolution);
      onSceneGenerated(url, prompt);
    } catch (e: any) {
      console.error(e);
      setError(e.message || "Teleportation sequence failed.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed top-0 left-0 w-full p-4 z-40 pointer-events-none flex justify-between items-start">
      
      {/* Brand / Status */}
      <div className="pointer-events-auto bg-black/60 backdrop-blur-md border border-white/10 p-4 rounded-br-2xl clip-corner shadow-lg max-w-sm">
        <h1 className="text-2xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 mb-1">
          X-PORT <span className="text-white text-base not-italic font-mono font-normal opacity-50">XR TERMINAL</span>
        </h1>
        <div className="flex gap-2 text-xs font-mono text-gray-400">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span> ONLINE</span>
            <span className="opacity-50">|</span>
            <span>QUEST 3 COMPATIBLE</span>
        </div>
      </div>

      {/* Mode Switcher & Controls */}
      <div className="pointer-events-auto flex flex-col items-end gap-4">
        
        {/* Navigation */}
        <div className="flex bg-black/60 backdrop-blur-md rounded-full border border-white/10 p-1">
            <button 
                onClick={() => setMode(AppMode.IMMERSIVE)}
                className={`px-6 py-2 rounded-full flex items-center gap-2 text-sm font-bold transition-all ${mode === AppMode.IMMERSIVE ? 'bg-cyan-500/20 text-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.3)]' : 'text-gray-400 hover:text-white'}`}
            >
                <Globe size={16} /> TELEPORT
            </button>
            <button 
                onClick={() => setMode(AppMode.VEO_STUDIO)}
                className={`px-6 py-2 rounded-full flex items-center gap-2 text-sm font-bold transition-all ${mode === AppMode.VEO_STUDIO ? 'bg-purple-500/20 text-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.3)]' : 'text-gray-400 hover:text-white'}`}
            >
                <Video size={16} /> VEO STUDIO
            </button>
        </div>

        {/* Teleportation Controls (Only in Immersive Mode) */}
        {mode === AppMode.IMMERSIVE && (
            <div className="bg-black/80 backdrop-blur-xl border border-white/10 p-5 rounded-2xl w-80 shadow-2xl flex flex-col gap-4 transition-all">
                
                <div className="flex items-center justify-between text-cyan-400 text-xs font-mono font-bold tracking-widest mb-1">
                    <span>COORDINATE INPUT</span>
                    <Zap size={14} />
                </div>

                <div className="relative">
                  <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder={isListening ? "Listening... Speak your destination" : "Describe your destination... (e.g., A cyberpunk market on Mars)"}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-3 pr-12 text-sm text-white focus:outline-none focus:border-cyan-500 h-24 resize-none transition-colors"
                  />
                  <button
                      onClick={toggleVoiceInput}
                      className={`absolute top-2 right-2 p-2 rounded-lg transition-all ${
                        isListening
                          ? 'bg-red-500/30 text-red-300 animate-pulse'
                          : 'bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30'
                      }`}
                      title={isListening ? "Stop listening" : "Voice input"}
                  >
                      {isListening ? <MicOff size={16} /> : <Mic size={16} />}
                  </button>
                </div>
                {isListening && (
                  <div className="text-xs text-cyan-400 font-mono animate-pulse flex items-center gap-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full animate-ping"></div>
                    Recording... Speak now
                  </div>
                )}

                <div className="flex flex-col gap-2">
                    <label className="text-xs text-gray-400 font-mono">RENDER QUALITY</label>
                    <div className="grid grid-cols-3 gap-1 bg-white/5 p-1 rounded-lg">
                        {[ImageSize.Resolution_1K, ImageSize.Resolution_2K, ImageSize.Resolution_4K].map((res) => (
                            <button
                                key={res}
                                onClick={() => setResolution(res)}
                                className={`text-xs py-1 rounded transition-all ${resolution === res ? 'bg-cyan-600 text-white shadow-lg' : 'text-gray-400 hover:bg-white/10'}`}
                            >
                                {res}
                            </button>
                        ))}
                    </div>
                </div>

                <button 
                    onClick={handleGenerate}
                    disabled={isGenerating || !prompt}
                    className="group relative w-full bg-cyan-900/30 hover:bg-cyan-800/50 border border-cyan-500/50 text-cyan-300 font-bold py-3 rounded-lg overflow-hidden transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                   <div className="absolute inset-0 bg-cyan-400/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div> 
                   <span className="relative flex items-center justify-center gap-2">
                       {isGenerating ? <Loader2 className="animate-spin" /> : <Aperture />} 
                       {isGenerating ? 'GENERATING MATTER...' : 'ENGAGE'}
                   </span>
                </button>
                
                {error && (
                    <div className="text-red-400 text-xs flex items-start gap-2 bg-red-900/20 p-2 rounded border border-red-500/20">
                        <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}
            </div>
        )}

      </div>
    </div>
  );
};

export default ControlPanel;
