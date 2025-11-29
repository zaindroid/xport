import { GoogleGenAI, Type } from "@google/genai";
import { ImageSize } from "../types";

// Helper to ensure API Key is present or throw meaningful error (though UI should handle this)
const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found. Please ensure you are in a valid environment.");
  }
  return new GoogleGenAI({ apiKey });
};

// --- Image Generation (Teleportation Scenes) ---
export const generateScene = async (prompt: string, size: ImageSize): Promise<string> => {
  // Check for paid key requirement for Pro Image
  if (window.aistudio && window.aistudio.hasSelectedApiKey) {
    const hasKey = await window.aistudio.hasSelectedApiKey();
    if (!hasKey) {
        await window.aistudio.openSelectKey();
        // Re-check or let the UI handle the retry, but for this flow we attempt to proceed
    }
  }

  // Always instantiate fresh client to pick up potentially new key
  const ai = getClient();
  
  const enhancedPrompt = `A 360-degree equirectangular panoramic view of ${prompt}. Highly detailed, photorealistic, immersive 8k texture, suitable for VR environment background. No text overlays.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: {
      parts: [{ text: enhancedPrompt }],
    },
    config: {
      imageConfig: {
        aspectRatio: "16:9", // Pro Image Preview supports standard ratios, we'll map this to a sphere. 
        // Note: True 2:1 equirectangular generation is best, but 16:9 is standard supported.
        // We will stretch it in 3D or use a wide FOV.
        imageSize: size, 
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  throw new Error("No image data received from Gemini.");
};

// --- Veo Video Generation ---
export const generateVeoVideo = async (
  imageBase64: string,
  prompt: string,
  aspectRatio: '16:9' | '9:16' = '16:9'
): Promise<string> => {

  if (window.aistudio && window.aistudio.hasSelectedApiKey) {
     const hasKey = await window.aistudio.hasSelectedApiKey();
     if (!hasKey) {
       await window.aistudio.openSelectKey();
     }
  }

  const ai = getClient();

  // Clean base64 string
  const cleanBase64 = imageBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');

  let operation = await ai.models.generateVideos({
    model: 'veo-3.1-generate-preview', // Updated to correct model name
    prompt: prompt || "Animate this scene naturally with smooth, cinematic motion.",
    image: {
      imageBytes: cleanBase64,
      mimeType: 'image/png', // Assuming PNG for simplicity, usually safe for canvas exports or standardized inputs
    },
    config: {
      numberOfVideos: 1,
      resolution: '720p', // Fast preview limitation
      aspectRatio: aspectRatio,
    }
  });

  // Polling
  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }

  const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!videoUri) throw new Error("Video generation failed.");

  // Fetch the actual video blob
  const videoResponse = await fetch(`${videoUri}&key=${process.env.API_KEY}`);
  if (!videoResponse.ok) throw new Error("Failed to download generated video.");
  
  const videoBlob = await videoResponse.blob();
  return URL.createObjectURL(videoBlob);
};

// --- Live API Connection Helper ---
// We export the class directly or a helper function. Here we return the client for use in the hook.
export const getLiveClient = () => getClient();
