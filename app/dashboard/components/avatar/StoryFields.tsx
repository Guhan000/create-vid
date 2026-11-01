"use client";

import { Plus, Sparkles, X } from "lucide-react";
import { SegmentedControl } from "@/app/dashboard/components/create/ui";
import {
  STORY_CAMERA_ENERGIES,
  STORY_DESCRIPTION_MAX,
  STORY_MAX_SUPPORTING,
  STORY_NAME_MAX,
  STORY_SETTING_MAX,
  STORY_SPEAKING_STYLES,
  STORY_VISUAL_STYLES,
  type StoryCameraEnergy,
  type StorySettings,
  type StorySpeakingStyle,
  type StoryVisualStyle,
} from "@/lib/character-story/settings";
import { getVideoStyleLabel } from "@/lib/video-styles/catalog";
import { cn } from "@/lib/utils";

export type StoryFormState = {
  mainName: string;
  mainDescription: string;
  supporting: { name: string; description: string }[];
  setting: string;
  speakingStyle: StorySpeakingStyle;
  cameraEnergy: StoryCameraEnergy;
  visualStyle: StoryVisualStyle;
};

export const DEFAULT_STORY_FORM: StoryFormState = {
  mainName: "",
  mainDescription: "",
  supporting: [],
  setting: "",
  speakingStyle: "narrates",
  cameraEnergy: "dynamic",
  visualStyle: "3d-animated",
};

/** Server-action shape (normalised again on the server). */
export function storyFormToSettings(form: StoryFormState): Omit<StorySettings, "version"> {
  return {
    characters: [
      { name: form.mainName, description: form.mainDescription, role: "main" },
      ...form.supporting.map((character) => ({ ...character, role: "supporting" as const })),
    ],
    speakingStyle: form.speakingStyle,
    cameraEnergy: form.cameraEnergy,
    setting: form.setting.trim() || null,
  };
}

const FIELD_CLASS =
  "w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 py-2.5 text-body text-cv-text-primary transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:shadow-glow focus:outline-none";

function chipClass(active: boolean): string {
  return cn(
    "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-label font-medium transition-[border-color,background-color,color] duration-fast ease-cv",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface",
    active
      ? "border-cv-accent/70 bg-cv-accent/10 text-cv-text-primary"
      : "border-cv-border bg-cv-bg-card text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
  );
}

function CharacterInputs({
  label,
  name,
  description,
  namePlaceholder,
  descriptionPlaceholder,
  onName,
  onDescription,
  onRemove,
}: {
  label: string;
  name: string;
  description: string;
  namePlaceholder: string;
  descriptionPlaceholder: string;
  onName: (value: string) => void;
  onDescription: (value: string) => void;
  onRemove?: () => void;
}): React.ReactElement {
  return (
    <div className="space-y-2 rounded-lg border border-cv-border bg-cv-bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-label font-medium text-cv-text-primary">{label}</span>
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${label.toLowerCase()}`}
            className="inline-flex size-8 items-center justify-center rounded-full text-cv-text-tertiary transition-colors duration-fast ease-cv hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
      <input
        value={name}
        onChange={(event) => onName(event.target.value)}
        maxLength={STORY_NAME_MAX}
        placeholder={namePlaceholder}
        aria-label={`${label} name`}
        className={FIELD_CLASS}
      />
      <textarea
        value={description}
        onChange={(event) => onDescription(event.target.value)}
        maxLength={STORY_DESCRIPTION_MAX}
        rows={2}
        placeholder={descriptionPlaceholder}
        aria-label={`${label} look`}
        className={cn(FIELD_CLASS, "min-h-[72px] resize-y")}
      />
    </div>
  );
}

/**
 * 3D Character "Story" inputs: the cast (one main character, up to two
 * supporting), world, look, speaking style and camera energy. All optional:
 * empty fields are filled from the brief.
 */
export function StoryFields({
  value,
  onChange,
}: {
  value: StoryFormState;
  onChange: (next: StoryFormState) => void;
}): React.ReactElement {
  const set = (patch: Partial<StoryFormState>) => onChange({ ...value, ...patch });
  const updateSupporting = (index: number, patch: Partial<StoryFormState["supporting"][number]>) =>
    set({ supporting: value.supporting.map((character, i) => (i === index ? { ...character, ...patch } : character)) });
  const speaking = STORY_SPEAKING_STYLES.find((style) => style.id === value.speakingStyle);

  return (
    <div className="flex flex-col gap-5">
      <div className="space-y-2">
        <span className="block text-label font-medium text-cv-text-primary">Cast</span>
        <CharacterInputs
          label="Main character"
          name={value.mainName}
          description={value.mainDescription}
          namePlaceholder="Name (optional), e.g. Pip"
          descriptionPlaceholder="Look and personality (optional), e.g. a tiny brave fox explorer with a teal scarf. Leave empty to create one from your brief."
          onName={(mainName) => set({ mainName })}
          onDescription={(mainDescription) => set({ mainDescription })}
        />
        {value.supporting.map((character, index) => (
          <CharacterInputs
            key={index}
            label={`Supporting character ${index + 1}`}
            name={character.name}
            description={character.description}
            namePlaceholder="Name, e.g. Luma"
            descriptionPlaceholder="Look and role, e.g. a glowing firefly who guides Pip at night"
            onName={(name) => updateSupporting(index, { name })}
            onDescription={(description) => updateSupporting(index, { description })}
            onRemove={() => set({ supporting: value.supporting.filter((_, i) => i !== index) })}
          />
        ))}
        {value.supporting.length < STORY_MAX_SUPPORTING ? (
          <button
            type="button"
            onClick={() => set({ supporting: [...value.supporting, { name: "", description: "" }] })}
            className={chipClass(false)}
          >
            <Plus className="size-3.5" aria-hidden />
            Add supporting character
          </button>
        ) : null}
        <p className="text-caption text-cv-text-tertiary">
          Each character gets a reference sheet so they look the same in every shot. Supporting characters appear and react; the main character does the talking.
        </p>
      </div>

      <label className="block space-y-2">
        <span className="block text-label font-medium text-cv-text-primary">World</span>
        <input
          value={value.setting}
          onChange={(event) => set({ setting: event.target.value })}
          maxLength={STORY_SETTING_MAX}
          placeholder="Optional, e.g. a glowing jungle temple at sunset"
          className={FIELD_CLASS}
        />
      </label>

      <div className="space-y-2">
        <span className="block text-label font-medium text-cv-text-primary">Look</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Story visual style">
          {STORY_VISUAL_STYLES.map((style, index) => (
            <button
              key={style}
              type="button"
              role="radio"
              aria-checked={value.visualStyle === style}
              onClick={() => set({ visualStyle: style })}
              className={chipClass(value.visualStyle === style)}
            >
              {index === 0 ? <Sparkles className="size-3.5 text-cv-accent" aria-hidden /> : null}
              {getVideoStyleLabel(style) ?? style}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <span className="block text-label font-medium text-cv-text-primary">Speaking</span>
          <SegmentedControl
            ariaLabel="How the character speaks"
            options={STORY_SPEAKING_STYLES.map((style) => ({ id: style.id, label: style.id === "narrates" ? "Narrates" : "To camera" }))}
            value={value.speakingStyle}
            onChange={(speakingStyle) => set({ speakingStyle })}
          />
          {speaking ? <p className="text-caption text-cv-text-tertiary">{speaking.description}</p> : null}
        </div>
        <div className="min-w-0 space-y-2">
          <span className="block text-label font-medium text-cv-text-primary">Camera</span>
          <SegmentedControl
            ariaLabel="Camera energy"
            options={STORY_CAMERA_ENERGIES.map((energy) => ({ id: energy.id, label: energy.label }))}
            value={value.cameraEnergy}
            onChange={(cameraEnergy) => set({ cameraEnergy })}
          />
        </div>
      </div>
    </div>
  );
}
