import { Input, Select } from "@/app/components/ui/Input";
import type { MusicPalette } from "@/lib/music/composition-plan";

const GENRES = ["Ambient", "Orchestral", "Acoustic", "Electronic", "Lo-fi", "Jazz", "Hip-hop", "Folk", "Cinematic"];
const INSTRUMENTS = ["Piano", "Strings", "Acoustic guitar", "Synth", "Flute", "Hand percussion", "Brass"];

export function MusicDirectionFields({
  value,
  onChange,
  disabled,
}: {
  value: MusicPalette;
  onChange: (palette: MusicPalette) => void;
  disabled?: boolean;
}): React.ReactElement {
  function update<K extends keyof MusicPalette>(key: K, next: MusicPalette[K] | undefined): void {
    const palette = { ...value };
    if (next === undefined || next === "") delete palette[key];
    else palette[key] = next;
    onChange(palette);
  }

  return (
    <div>
      <p className="text-label font-medium text-cv-text-primary">Fine-tune (optional)</p>
      <p className="mt-0.5 text-caption text-cv-text-tertiary">
        Leave on Match style to keep the style&apos;s own sound.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="space-y-2 text-caption font-medium text-cv-text-secondary">
          <span className="block">Genre</span>
          <Select disabled={disabled} value={value.genre ?? ""} onChange={(event) => update("genre", event.target.value)}>
            <option value="">Match style</option>
            {GENRES.map((genre) => <option key={genre} value={genre}>{genre}</option>)}
          </Select>
        </label>
        <label className="space-y-2 text-caption font-medium text-cv-text-secondary">
          <span className="block">Energy</span>
          <Select disabled={disabled} value={value.energy ?? ""} onChange={(event) => update("energy", event.target.value as MusicPalette["energy"])}>
            <option value="">Match style</option>
            <option value="low">Low</option>
            <option value="mid">Medium</option>
            <option value="high">High</option>
          </Select>
        </label>
        <label className="space-y-2 text-caption font-medium text-cv-text-secondary">
          <span className="block">Featured instrument</span>
          <Select disabled={disabled} value={value.instruments?.[0] ?? ""} onChange={(event) => update("instruments", event.target.value ? [event.target.value] : undefined)}>
            <option value="">Match style</option>
            {INSTRUMENTS.map((instrument) => <option key={instrument} value={instrument}>{instrument}</option>)}
          </Select>
        </label>
        <label className="space-y-2 text-caption font-medium text-cv-text-secondary">
          <span className="block">Arrangement</span>
          <Select disabled={disabled} value={value.presentation ?? ""} onChange={(event) => update("presentation", event.target.value as MusicPalette["presentation"])}>
            <option value="">Match style</option>
            <option value="cinematic">Cinematic</option>
            <option value="social">Social short-form</option>
          </Select>
        </label>
        <label className="space-y-2 text-caption font-medium text-cv-text-secondary sm:col-span-2">
          <span className="block">Regional sound</span>
          <Input
            disabled={disabled}
            value={value.culturalProfile ?? ""}
            maxLength={80}
            placeholder="Only if you want a specific musical tradition"
            onChange={(event) => update("culturalProfile", event.target.value)}
          />
        </label>
      </div>
    </div>
  );
}
