export enum AppMode {
  IMMERSIVE = 'IMMERSIVE',
  VEO_STUDIO = 'VEO_STUDIO',
}

export enum ImageSize {
  Resolution_1K = '1K',
  Resolution_2K = '2K',
  Resolution_4K = '4K',
}

export interface GeneratedScene {
  id: string;
  url: string;
  prompt: string;
  timestamp: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface VeoGenerationResult {
  videoUri: string;
  prompt: string;
}
