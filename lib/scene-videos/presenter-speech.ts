// Light module (no provider/storage imports): also used by the workflow Worker.
import type { VoiceDeliveryStyle } from "../elevenlabs/delivery-style";
import type { ProAvatarSpeech } from "../replicate/pruna-v2";
import {
  DEFAULT_PRUNA_VOICE,
  isPrunaVoiceId,
  isPrunaVoiceLanguage,
  prunaDeliveryPrompt,
  prunaLanguageForLocale,
} from "../voice/pruna-voices";

export type PresenterVoiceEngine = "elevenlabs" | "pruna";

/**
 * Speech input for the take: Pruna's own voice speaks the script, or the
 * take follows our ElevenLabs narration audio.
 */
export function presenterTakeSpeech(params: {
  voiceEngine: PresenterVoiceEngine;
  script: string;
  prunaVoice?: string | null;
  prunaVoiceLanguage?: string | null;
  narrationLocale?: string | null;
  voiceDeliveryStyle?: VoiceDeliveryStyle | null;
  audioUrl?: string | null;
}): ProAvatarSpeech {
  if (params.voiceEngine === "pruna") {
    const language = isPrunaVoiceLanguage(params.prunaVoiceLanguage)
      ? params.prunaVoiceLanguage
      : prunaLanguageForLocale(params.narrationLocale);
    if (!language) throw new Error("This narration language needs an ElevenLabs voice.");
    return {
      kind: "script",
      text: params.script,
      voice: isPrunaVoiceId(params.prunaVoice) ? params.prunaVoice! : DEFAULT_PRUNA_VOICE,
      language,
      deliveryPrompt: prunaDeliveryPrompt(params.voiceDeliveryStyle ?? "auto"),
    };
  }
  if (!params.audioUrl) throw new Error("The presenter take needs the narration audio URL.");
  return { kind: "audio", audioUrl: params.audioUrl };
}
