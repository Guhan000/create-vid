export type VoiceDirectionMetadata = {
  version: 1; locale: string; requestedModel: string; actualModel: string;
  directed: boolean; performance: string; fallback: boolean;
};

export type VoiceoverStepResult = {
  direction?: VoiceDirectionMetadata;
  format: "audio/mpeg";
  audioUrl: string | null;
  audioObjectKey: string | null;
  audioMp3Base64: string | null;
  elevenLabsVoiceId: string;
  modelId: string;
  characterCount: number;
  audioDurationSecs?: number | null;
  voiceSpeed?: number | null;
};
