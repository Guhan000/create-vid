"use client";

import { Field } from "../../ui/Field";
import { Input, Textarea } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import type { RedditPostData, RedditTheme } from "./RedditPostCard";
import { cn } from "@/lib/utils";
import { ImageUp, X } from "lucide-react";
import { useId, useRef, useState } from "react";

const MAX_TITLE = 300;
const MAX_BODY = 1500;
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export function Switch({
  id,
  checked,
  onChange,
  label,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}): React.ReactElement {
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="text-label font-medium tracking-normal text-cv-text-primary">
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors duration-base ease-cv",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface",
          checked ? "border-cv-gold-muted bg-cv-accent-wash" : "border-cv-border-strong bg-cv-bg-deep",
        )}
      >
        <span
          className={cn(
            "inline-block size-4 rounded-full transition-transform duration-base ease-cv",
            checked ? "translate-x-5 bg-cv-accent" : "translate-x-1 bg-cv-text-tertiary",
          )}
          aria-hidden
        />
      </button>
    </div>
  );
}

/** Prefixed text input ("r/", "u/"). */
function PrefixInput({
  id,
  prefix,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  prefix: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}): React.ReactElement {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-body text-cv-text-tertiary" aria-hidden>
        {prefix}
      </span>
      <Input
        id={id}
        value={value}
        maxLength={40}
        onChange={(e) => onChange(e.target.value.replace(/^[ru]\//i, ""))}
        placeholder={placeholder}
        className="pl-8"
        autoComplete="off"
        spellCheck={false}
      />
    </div>
  );
}

export function RedditPostEditor({
  post,
  onChange,
}: {
  post: RedditPostData;
  onChange: (patch: Partial<RedditPostData>) => void;
}): React.ReactElement {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  function pickAvatar(file: File | undefined): void {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAvatarError("Pick an image file (PNG, JPG or WebP).");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError("Image is over 2 MB. Try a smaller one.");
      return;
    }
    setAvatarError(null);
    const reader = new FileReader();
    reader.onload = () => onChange({ avatar: typeof reader.result === "string" ? reader.result : null });
    reader.readAsDataURL(file);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-label font-medium text-cv-text-primary">Card theme</span>
        <SegmentedControl<RedditTheme>
          aria-label="Card theme"
          size="sm"
          value={post.theme}
          onChange={(theme) => onChange({ theme })}
          options={[
            { value: "dark", label: "Dark" },
            { value: "light", label: "Light" },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id={`${id}-sub`} label="Subreddit">
          <PrefixInput id={`${id}-sub`} prefix="r/" value={post.subreddit} onChange={(subreddit) => onChange({ subreddit })} placeholder="AmItheAsshole" />
        </Field>
        <Field id={`${id}-user`} label="Username">
          <PrefixInput id={`${id}-user`} prefix="u/" value={post.username} onChange={(username) => onChange({ username })} placeholder="throwaway123" />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id={`${id}-avatar`} label="Avatar" optional error={avatarError}>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              id={`${id}-avatar`}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => {
                pickAvatar(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md border border-dashed border-cv-border-strong bg-cv-bg-deep px-3 text-body text-cv-text-secondary transition-colors duration-fast hover:border-cv-text-tertiary hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <ImageUp className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{post.avatar ? "Change image" : "Upload image"}</span>
            </button>
            {post.avatar ? (
              <button
                type="button"
                aria-label="Remove avatar"
                onClick={() => onChange({ avatar: null })}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-cv-border text-cv-text-tertiary transition-colors hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </div>
        </Field>
        <Field id={`${id}-time`} label="Posted">
          <Input id={`${id}-time`} value={post.timeAgo} maxLength={20} onChange={(e) => onChange({ timeAgo: e.target.value })} placeholder="7h ago" />
        </Field>
      </div>

      <Field id={`${id}-title`} label="Title" hint={`${post.title.length} / ${MAX_TITLE}`}>
        <Textarea
          id={`${id}-title`}
          rows={3}
          value={post.title}
          maxLength={MAX_TITLE}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="AITA for..."
        />
      </Field>

      <div className="flex flex-col gap-3">
        <Switch id={`${id}-showbody`} label="Show post text" checked={post.showBody} onChange={(showBody) => onChange({ showBody })} />
        {post.showBody ? (
          <Textarea
            aria-label="Post text"
            rows={4}
            value={post.body}
            maxLength={MAX_BODY}
            onChange={(e) => onChange({ body: e.target.value })}
            placeholder="Keep it to a line or two. The voiceover reads the rest."
          />
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-5">
        <Field id={`${id}-up`} label="Upvotes">
          <Input
            id={`${id}-up`}
            type="number"
            inputMode="numeric"
            min={0}
            max={9_999_999}
            value={post.upvotes}
            onChange={(e) => onChange({ upvotes: Math.max(0, Number(e.target.value) || 0) })}
            className="font-mono tabular-nums"
          />
        </Field>
        <Field id={`${id}-comments`} label="Comments">
          <Input
            id={`${id}-comments`}
            type="number"
            inputMode="numeric"
            min={0}
            max={9_999_999}
            value={post.comments}
            onChange={(e) => onChange({ comments: Math.max(0, Number(e.target.value) || 0) })}
            className="font-mono tabular-nums"
          />
        </Field>
      </div>

      <Switch id={`${id}-awards`} label="Show awards" checked={post.awards} onChange={(awards) => onChange({ awards })} />
    </div>
  );
}
