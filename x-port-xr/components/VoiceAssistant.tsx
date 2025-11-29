import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import { getLiveClient } from '../services/gemini';
import { createPcmBlob, decodeAudioData, base64ToUint8Array } from '../services/audioUtils';
import { LiveServerMessage, Modality } from '@google/genai';

interface VoiceAssistantProps {
  onDestinationDetected?: (destination: string) => void;
  onConfirmGenerate?: () => void;
  autoGreet?: boolean;
  isGenerating?: boolean;
  currentScene?: string | null;
}

const VoiceAssistant: React.FC<VoiceAssistantProps> = ({
  onDestinationDetected,
  onConfirmGenerate,
  autoGreet = true,
  isGenerating = false,
  currentScene = null
}) => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [assistantSpeaking, setAssistantSpeaking] = useState(false);
  const [userDestination, setUserDestination] = useState('');
  const [isPaused, setIsPaused] = useState(false);

  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const sessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const streamRef = useRef<MediaStream | null>(null);
  const hasGreetedRef = useRef(false);
  const lastUserInputRef = useRef('');
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const hasAnnouncedSceneRef = useRef(false);

  const cleanup = () => {
    sourcesRef.current.forEach(source => {
      try { source.stop(); } catch(e) {}
    });
    sourcesRef.current.clear();

    if (inputAudioContextRef.current) inputAudioContextRef.current.close();
    if (outputAudioContextRef.current) outputAudioContextRef.current.close();
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());

    inputAudioContextRef.current = null;
    outputAudioContextRef.current = null;
    streamRef.current = null;
    sessionRef.current = null;
    nextStartTimeRef.current = 0;

    setIsActive(false);
    setIsConnecting(false);
    setAssistantSpeaking(false);
  };

  const connect = async () => {
    setIsConnecting(true);
    try {
      const client = getLiveClient();

      const InputContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const inputCtx = new InputContextClass({ sampleRate: 16000 });
      const outputCtx = new InputContextClass({ sampleRate: 24000 });

      inputAudioContextRef.current = inputCtx;
      outputAudioContextRef.current = outputCtx;
      const outputNode = outputCtx.createGain();
      outputNode.connect(outputCtx.destination);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const sessionPromise = client.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            console.log('Voice Assistant Connected');
            setIsActive(true);
            setIsConnecting(false);

            // Send greeting if first time
            if (autoGreet && !hasGreetedRef.current) {
              hasGreetedRef.current = true;
              setTimeout(() => {
                sessionPromise.then(session => {
                  session.sendRealtimeInput({
                    text: "Greet the user and ask: 'Where would you like to teleport?' Keep it under 10 words."
                  });
                });
              }, 500);
            }

            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (e) => {
              if (!isActive && !sessionRef.current) return;
              if (isPaused) return; // Don't send audio when paused

              const inputData = e.inputBuffer.getChannelData(0);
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
              setAssistantSpeaking(true);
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

              source.addEventListener('ended', () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) {
                  setAssistantSpeaking(false);
                }
              });
              source.start(nextStartTimeRef.current);

              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }

            // AI response text - just display it
            const aiTextPart = message.serverContent?.modelTurn?.parts?.find(p => p.text);
            if (aiTextPart?.text) {
              const aiText = aiTextPart.text;
              setTranscript(aiText);
              console.log('AI said:', aiText);
            }

            // Turn complete
            if (message.serverContent?.turnComplete) {
              console.log('Turn complete');
            }

            // Interruption
            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setAssistantSpeaking(false);
            }
          },
          onclose: () => {
            console.log('Voice Assistant Closed');
            cleanup();
          },
          onerror: (err) => {
            console.error('Voice Assistant Error', err);
            cleanup();
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: `You are X-PORT, an AI teleportation guide and companion.

GREETING:
"Welcome to X-PORT! Type your destination in the coordinate box, then press engage to teleport!"

WAITING MODE:
- Keep listening but stay silent until scene is generated
- Only respond if user asks you questions

AFTER SCENE LOADS:
- When told "Scene generated: [description]", announce enthusiastically:
  "Teleportation complete! You've arrived at [vivid description of the scene]!"
- Answer any questions about the current location
- Describe what the user can see, feel, and experience
- Be immersive and exciting
- Keep responses under 30 words

Examples after scene:
User: "What do you see?"
You: "Neon skyscrapers pierce the red Martian sky! Flying cars zoom past holographic billboards!"

User: "Tell me more"
You: "The air hums with energy. Chrome spires reflect twin moons. This cyberpunk metropolis never sleeps!"`,
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' }}
          }
        }
      });

      sessionRef.current = sessionPromise;

    } catch (err) {
      console.error("Failed to connect voice assistant", err);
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

  // Auto-connect on mount if autoGreet is enabled
  useEffect(() => {
    if (autoGreet) {
      const timer = setTimeout(() => {
        connect();
      }, 2000); // Greet after 2 seconds
      return () => clearTimeout(timer);
    }
  }, []);

  // Pause AI during generation
  useEffect(() => {
    if (isGenerating) {
      console.log('Generation started - pausing AI listening');
      setIsPaused(true);
      setUserDestination(''); // Clear destination for next time
    } else if (isPaused) {
      console.log('Generation complete - resuming AI');
      setIsPaused(false);
    }
  }, [isGenerating]);

  // Announce scene when generation completes
  useEffect(() => {
    if (currentScene && !isGenerating && sessionRef.current && !hasAnnouncedSceneRef.current) {
      console.log('Announcing new scene:', currentScene);
      hasAnnouncedSceneRef.current = true;

      setTimeout(() => {
        sessionRef.current.then((session: any) => {
          session.sendRealtimeInput({
            text: `Scene generated: ${currentScene}. Announce arrival and describe the scene enthusiastically!`
          });
        });
      }, 1000);
    }

    // Reset announcement flag when scene changes
    if (isGenerating) {
      hasAnnouncedSceneRef.current = false;
    }
  }, [currentScene, isGenerating]);

  return (
    <div className="fixed top-1/2 left-8 transform -translate-y-1/2 z-50 flex flex-col items-center gap-3">
      <button
        onClick={toggleConnection}
        disabled={isConnecting}
        className={`
          relative w-20 h-20 rounded-full flex items-center justify-center
          backdrop-blur-md border-2 shadow-[0_0_40px_rgba(0,255,255,0.4)]
          transition-all duration-300 group overflow-hidden
          ${isActive ? 'bg-cyan-500/30 border-cyan-400' : 'bg-black/60 border-white/20'}
        `}
      >
        <div className={`absolute inset-0 border-2 rounded-full border-t-transparent animate-spin ${isConnecting ? 'opacity-100' : 'opacity-0'}`} style={{borderColor: 'currentColor'}}></div>

        {assistantSpeaking && (
          <div className="absolute inset-0 rounded-full border-4 border-cyan-400 animate-ping"></div>
        )}

        {isActive ? (
          <Volume2 size={32} className={`text-cyan-300 ${assistantSpeaking ? 'animate-pulse' : ''}`} />
        ) : (
          <Mic size={32} className="text-white/70" />
        )}
      </button>

      <div className="bg-black/80 backdrop-blur-md border border-cyan-500/30 px-4 py-2 rounded-lg max-w-[200px]">
        <div className="text-xs font-mono uppercase tracking-widest text-cyan-400 text-center mb-1">
          {isConnecting
            ? 'CONNECTING...'
            : isPaused
            ? '⏸️ PAUSED'
            : isActive
            ? 'AI ASSISTANT'
            : 'OFFLINE'}
        </div>
        {isPaused && (
          <div className="text-xs text-yellow-400/70 text-center">
            Generating portal...
          </div>
        )}
        {!isPaused && userDestination && (
          <div className="text-xs text-white/70 text-center line-clamp-2">
            📍 {userDestination}
          </div>
        )}
        {!isPaused && assistantSpeaking && transcript && (
          <div className="text-xs text-cyan-300/80 text-center line-clamp-1 italic">
            "{transcript}"
          </div>
        )}
      </div>

      {isActive && !assistantSpeaking && !userDestination && !isPaused && (
        <div className="text-xs text-cyan-400 font-mono animate-pulse text-center">
          🎤 Listening...
        </div>
      )}
    </div>
  );
};

export default VoiceAssistant;
