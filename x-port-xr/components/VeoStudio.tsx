import React, { useState } from 'react';
import { Film, Upload, Loader2, Play, AlertCircle } from 'lucide-react';
import { generateVeoVideo } from '../services/gemini';

const VeoStudio: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setGeneratedVideo(null);
      setError(null);
    }
  };

  const handleGenerate = async () => {
    if (!selectedFile) return;

    setIsGenerating(true);
    setError(null);
    setGeneratedVideo(null);

    try {
      // Convert file to base64
      const reader = new FileReader();
      reader.readAsDataURL(selectedFile);
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        try {
          const videoUrl = await generateVeoVideo(base64, prompt, '16:9');
          setGeneratedVideo(videoUrl);
        } catch (err: any) {
          setError(err.message || "Failed to generate video.");
        } finally {
            setIsGenerating(false);
        }
      };
    } catch (err: any) {
      setError("File processing failed.");
      setIsGenerating(false);
    }
  };

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center p-8 pointer-events-none">
      <div className="bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl w-full max-w-4xl h-[80vh] flex overflow-hidden shadow-2xl pointer-events-auto">
        
        {/* Input Panel */}
        <div className="w-1/3 border-r border-white/10 p-6 flex flex-col gap-6">
            <div className="flex items-center gap-3 text-purple-400 mb-2">
                <Film size={24} />
                <h2 className="text-xl font-bold tracking-wider">VEO STUDIO</h2>
            </div>
            
            <p className="text-sm text-gray-400">
                Upload a static memory to animate it using the VEO-3.1 Temporal Engine.
            </p>

            <div className="flex-1 flex flex-col gap-4">
                <label className="flex-1 border-2 border-dashed border-white/20 rounded-xl flex flex-col items-center justify-center hover:bg-white/5 cursor-pointer transition-colors relative overflow-hidden group">
                    {previewUrl ? (
                        <img src={previewUrl} alt="Preview" className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-40 transition-opacity" />
                    ) : (
                        <div className="flex flex-col items-center text-gray-500">
                            <Upload size={32} className="mb-2" />
                            <span className="text-xs">DROP IMAGE OR CLICK</span>
                        </div>
                    )}
                    <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                </label>

                <div>
                    <label className="text-xs text-purple-300 font-mono mb-1 block">ANIMATION PROMPT</label>
                    <textarea 
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="e.g., A neon hologram of a cat driving at top speed..."
                        className="w-full bg-black/50 border border-white/20 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-purple-500 resize-none h-24"
                    />
                </div>
            </div>

            <button 
                onClick={handleGenerate}
                disabled={!selectedFile || isGenerating}
                className="bg-purple-600 hover:bg-purple-500 disabled:bg-gray-800 disabled:text-gray-500 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition-all"
            >
                {isGenerating ? <Loader2 className="animate-spin" /> : <Play size={18} fill="currentColor" />}
                {isGenerating ? 'RENDERING...' : 'ACTIVATE VEO'}
            </button>
            
            {error && (
                <div className="flex items-center gap-2 text-red-400 text-xs bg-red-900/20 p-2 rounded border border-red-500/30">
                    <AlertCircle size={12} /> {error}
                </div>
            )}
        </div>

        {/* Output Panel */}
        <div className="flex-1 bg-gradient-to-br from-black to-purple-900/20 relative flex items-center justify-center p-8">
            {generatedVideo ? (
                <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden shadow-[0_0_50px_rgba(168,85,247,0.3)] border border-purple-500/30">
                     <video src={generatedVideo} controls autoPlay loop className="w-full h-full object-contain" />
                </div>
            ) : (
                <div className="text-center opacity-30">
                    <Film size={64} className="mx-auto mb-4" />
                    <p className="font-mono text-sm tracking-widest">AWAITING GENERATION</p>
                </div>
            )}
            
            {/* Background Decor */}
            <div className="absolute top-0 right-0 p-4 opacity-20">
                <div className="w-32 h-32 border-t border-r border-purple-500 rounded-tr-3xl"></div>
            </div>
            <div className="absolute bottom-0 left-0 p-4 opacity-20">
                <div className="w-32 h-32 border-b border-l border-purple-500 rounded-bl-3xl"></div>
            </div>
        </div>

      </div>
    </div>
  );
};

export default VeoStudio;
