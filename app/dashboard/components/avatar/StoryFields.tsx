"use client";

import { Crown, Plus, UserRound, X } from "lucide-react";
import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { TileRailArrows, tileRailClasses, useTileRail } from "@/app/dashboard/components/create/TileRail";
import { MediaThumb, OptionCard, SegmentedControl } from "@/app/dashboard/components/create/ui";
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

function CharacterInputs({
  label,
  role,
  name,
  description,
  namePlaceholder,
  descriptionPlaceholder,
  onName,
  onDescription,
  onRemove,
}: {
  label: string;
  role: "main" | "supporting";
  name: string;
  description: string;
  namePlaceholder: string;
  descriptionPlaceholder: string;
  onName: (value: string) => void;
  onDescription: (value: string) => void;
  onRemove?: () => void;
}): React.ReactElement {
  const RoleIcon = role === "main" ? Crown : UserRound;
  return (
    <div className="flex min-w-0 flex-col gap-2.5 rounded-lg border border-cv-border bg-cv-bg-card p-3">
      <div className="flex items-center gap-2.5">
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-cv-bg-deep text-cv-text-secondary ring-1 ring-cv-border">
          <RoleIcon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-label font-semibold text-cv-text-primary">{label}</span>
          <span className="block truncate text-caption text-cv-text-tertiary">
            {role === "main" ? "Does the talking" : "Appears and reacts"}
          </span>
        </span>
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${label.toLowerCase()}`}
            className="cv-hit relative inline-flex size-8 shrink-0 items-center justify-center rounded-full text-cv-text-tertiary transition-colors duration-fast ease-cv hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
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
        className={cn(FIELD_CLASS, "font-medium")}
      />
      <div className="relative">
        <textarea
          value={description}
          onChange={(event) => onDescription(event.target.value)}
          maxLength={STORY_DESCRIPTION_MAX}
          rows={3}
          placeholder={descriptionPlaceholder}
          aria-label={`${label} look`}
          className={cn(FIELD_CLASS, "block min-h-[88px] resize-y pb-6")}
        />
        <span aria-hidden className="pointer-events-none absolute bottom-1.5 right-3 font-mono text-caption tabular-nums text-cv-text-tertiary">
          {description.length}/{STORY_DESCRIPTION_MAX}
        </span>
      </div>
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
  const lookRail = useTileRail();
  const { attach: attachLookRail } = lookRail;

  return (
    <div className="@container flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className="block text-label font-medium text-cv-text-primary">Cast</span>
        {/* Two columns once there's room: main + supporting side by side, "add" fills the next cell. */}
        <div className="grid gap-2 @xl:grid-cols-2">
          <CharacterInputs
            label="Main character"
            role="main"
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
              role="supporting"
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
              className="group cv-hit relative flex min-h-16 items-center gap-3 rounded-lg border border-dashed border-cv-border-strong bg-cv-bg-card/30 p-3 text-left transition-colors duration-fast ease-cv hover:border-cv-text-tertiary hover:bg-cv-bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent @xl:flex-col @xl:justify-center @xl:text-center"
            >
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-cv-border-strong text-cv-text-secondary transition-colors duration-fast group-hover:border-cv-text-tertiary group-hover:text-cv-text-primary">
                <Plus className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-label font-semibold text-cv-text-secondary transition-colors duration-fast group-hover:text-cv-text-primary">
                  Add supporting character
                </span>
                <span className="block text-caption text-cv-text-tertiary">
                  Optional · <span className="font-mono tabular-nums">{value.supporting.length}/{STORY_MAX_SUPPORTING}</span>
                </span>
              </span>
            </button>
          ) : null}
        </div>
        <p className="text-pretty text-caption text-cv-text-tertiary">
          Each character gets a reference sheet so they look the same in every shot. Empty fields are filled from your brief.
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

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-label font-medium text-cv-text-primary">Look</span>
          <TileRailArrows rail={lookRail} label="looks" count={`${STORY_VISUAL_STYLES.length} looks`} />
        </div>
        <div ref={attachLookRail} className={tileRailClasses} role="radiogroup" aria-label="Story visual style">
          {STORY_VISUAL_STYLES.map((style, index) => (
            <OptionCard
              key={style}
              selected={value.visualStyle === style}
              onSelect={() => set({ visualStyle: style })}
              labelPlacement="overlay"
              className="w-30 shrink-0 snap-start sm:w-33"
              media={
                <MediaThumb
                  image={dashboardAssetUrl(`video-style/${style}.webp`)}
                  alt={`${getVideoStyleLabel(style) ?? style} look example`}
                  aspectClass="aspect-[3/4]"
                />
              }
              title={getVideoStyleLabel(style) ?? style}
              meta={index === 0 ? "Suggested" : undefined}
            />
          ))}
        </div>
      </div>

      <div className="grid gap-4 @xl:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <span className="block text-label font-medium text-cv-text-primary">Speaking</span>
          <SegmentedControl
            ariaLabel="How the character speaks"
            options={STORY_SPEAKING_STYLES.map((style) => ({ id: style.id, label: style.id === "narrates" ? "Narrates" : "To camera" }))}
            value={value.speakingStyle}
            onChange={(speakingStyle) => set({ speakingStyle })}
          />
          {speaking ? <p className="text-pretty text-caption text-cv-text-tertiary">{speaking.description}</p> : null}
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
