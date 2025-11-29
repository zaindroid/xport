import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Mic, MicOff, Activity, Volume2 } from 'lucide-react';
import { getLiveClient } from '../services/gemini';
import { createPcmBlob, decodeAudioData, base64ToUint8Array } from '../services/audioUtils';
import { LiveServerMessage, Modality } from '@google/genai';

interface LiveVoiceProps {
  onTranscript?: (text: string, isUser: boolean) => void;
}

const LiveVoice: React.FC<LiveVoiceProps> = ({ onTranscript }) => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [volume, setVolume] = useState(0);

  // Refs for audio context and state
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const sessionRef = useRef<any>(null); // To store the session object/promise
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const streamRef = useRef<MediaStream | null>(null);

  const cleanup = useCallback(() => {
    // Stop all playing sources
    sourcesRef.current.forEach(source => {
        try { source.stop(); } catch(e) {}
    });
    sourcesRef.current.clear();

    // Close contexts
    if (inputAudioContextRef.current) inputAudioContextRef.current.close();
    if (outputAudioContextRef.current) outputAudioContextRef.current.close();
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());

    // Reset refs
    inputAudioContextRef.current = null;
    outputAudioContextRef.current = null;
    streamRef.current = null;
    sessionRef.current = null;
    nextStartTimeRef.current = 0;
    
    setIsActive(false);
    setIsConnecting(false);
  }, []);

  const connect = async () => {
    setIsConnecting(true);
    try {
      const client = getLiveClient();
      
      // Initialize Audio Contexts
      const InputContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const inputCtx = new InputContextClass({ sampleRate: 16000 });
      const outputCtx = new InputContextClass({ sampleRate: 24000 });
      
      inputAudioContextRef.current = inputCtx;
      outputAudioContextRef.current = outputCtx;
      const outputNode = outputCtx.createGain();
      outputNode.connect(outputCtx.destination);

      // Get Microphone Stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Connect to Gemini
      const sessionPromise = client.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            console.log('Gemini Live Connected');
            setIsActive(true);
            setIsConnecting(false);

            // Setup Input Processing
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              if (!isActive && !sessionRef.current) return; // Guard
              
              const inputData = e.inputBuffer.getChannelData(0);
              
              // Simple volume meter
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
              setVolume(Math.sqrt(sum / inputData.length) * 100);

              const pcmBlob = createPcmBlob(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Audio Output
            const audioStr = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioStr) {
               // Ensure time sync
               nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
               
               const audioBuffer = await decodeAudioData(
                 base64ToUint8Array(audioStr),
                 outputCtx,
                 24000,
                 1
               );

               const source = outputCtx.createBufferSource();
               source.buffer = audioBuffer;
               source.connect(outputNode);
               
               source.addEventListener('ended', () => sourcesRef.current.delete(source));
               source.start(nextStartTimeRef.current);
               
               nextStartTimeRef.current += audioBuffer.duration;
               sourcesRef.current.add(source);
            }

            // Interruption
            if (message.serverContent?.interrupted) {
                sourcesRef.current.forEach(s => s.stop());
                sourcesRef.current.clear();
                nextStartTimeRef.current = 0;
            }

            // Transcripts (if we added config for it, optional but good for debugging)
            if (message.serverContent?.turnComplete) {
                // Could emit events here
            }
          },
          onclose: () => {
            console.log('Gemini Live Closed');
            cleanup();
          },
          onerror: (err) => {
            console.error('Gemini Live Error', err);
            cleanup();
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: "You are X-PORT, a sentient teleportation OS. You are helpful, futuristic, and slightly mysterious. You help the user generate new locations or manage their journey.",
          speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' }}
          }
        }
      });
      
      sessionRef.current = sessionPromise;

    } catch (err) {
      console.error("Failed to connect live session", err);
      cleanup();
    }
  };

  const toggleConnection = () => {
    if (isActive || isConnecting) {
      cleanup();
    } else {
      connect();
    }
  };

  return (
    <div className="fixed bottom-8 right-8 z-50 flex flex-col items-center gap-2">
      {isActive && (
        <div className="flex items-center gap-1 h-8">
            {/* Audio visualizer bars */}
            {[1, 2, 3, 4, 5].map(i => (
                <div 
                    key={i} 
                    className="w-1 bg-cyan-400 rounded-full transition-all duration-75"
                    style={{ height: `${Math.max(4, Math.random() * volume * 2)}px` }}
                />
            ))}
        </div>
      )}
      <button 
        onClick={toggleConnection}
        disabled={isConnecting}
        className={`
          relative w-16 h-16 rounded-full flex items-center justify-center 
          backdrop-blur-md border border-white/20 shadow-[0_0_30px_rgba(0,255,255,0.3)]
          transition-all duration-300 group overflow-hidden
          ${isActive ? 'bg-red-500/20 hover:bg-red-500/40 text-red-200' : 'bg-cyan-500/20 hover:bg-cyan-500/40 text-cyan-200'}
        `}
      >
        <div className={`absolute inset-0 border-2 rounded-full border-t-transparent animate-spin ${isConnecting ? 'opacity-100' : 'opacity-0'}`} style={{borderColor: 'currentColor'}}></div>
        {isActive ? <Mic size={28} /> : <MicOff size={28} />}
        
        {/* Ring Effect */}
        <div className={`absolute inset-0 rounded-full border border-current opacity-30 ${isActive ? 'animate-ping' : ''}`}></div>
      </button>
      <span className="text-xs font-mono uppercase tracking-widest text-white/50 bg-black/50 px-2 py-1 rounded">
        {isConnecting ? 'INITIATING LINK...' : isActive ? 'VOICE LINK ACTIVE' : 'VOICE OFFLINE'}
      </span>
    </div>
  );
};

export default LiveVoice;
