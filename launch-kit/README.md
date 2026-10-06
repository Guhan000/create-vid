# CreatVid Launch Kit

Everything needed to launch creatvid.com on Product Hunt and ~18 free directories.

| File | What's in it |
|---|---|
| [directories.md](directories.md) | 18 free directories (3 tiers), what each form needs, launch schedule, **tracker table** |
| [copy.md](copy.md) | All submission copy: taglines, short and long descriptions, features, pricing, categories, tags, competitors, FAQ |
| [posts.md](posts.md) | Product Hunt maker comment, Show HN, Indie Hackers, X thread, LinkedIn, Reddit |
| [marketing-plan.md](marketing-plan.md) | $10k MRR math, channels ranked by return, 30-day checklist, scoreboard and trackers |
| [outreach.md](outreach.md) | Affiliate, creator and course-seller pitches, follow-ups, signup and abandoned-checkout emails, Reddit and X templates |
| [assets/](assets/) | Logos, gallery screenshots, social banners (rendered PNGs) |
| [visuals/](visuals/) | HTML sources and `render.sh` for regenerating every visual |

---

## Before you submit anything

Things I couldn't confirm from the code. Fix them in **copy.md** first:

- [ ] Country / company details for review-site profiles (G2, Capterra, Trustpilot)
- [ ] Contact email + launch date in copy.md → Basics
- [ ] Upload the launch video to YouTube (unlisted is fine). Product Hunt and most directories want a **URL**, not a file
- [ ] Fill the `[edit: …]` placeholders in posts.md (Show HN hardest-problem line, Indie Hackers lessons)
- [ ] Deploy the app copy fixes (free-trial claims removed from the landing FAQ, CTA and SEO pages) before submitting. Pricing is **Paid only**

---

## Assets

All visuals use real CreatVid renders (posters from `media.creatvid.com`) and the brand tokens from `app/globals.css`.

![Gallery hero](assets/gallery/gallery-01-hero.png)

### Gallery / screenshots: `assets/gallery/` (1270×760, Product Hunt size; `@2x` = 2540×1520)

| File | Shows | Use first? |
|---|---|---|
| `gallery-01-hero.png` | Headline + 3 sample renders | ✅ cover image everywhere |
| `gallery-02-modes.png` | The 5 video modes with real output | ✅ |
| `gallery-03-how.png` | 3-step flow + generation pipeline | ✅ |
| `gallery-04-styles.png` | 10 visual styles grid | |
| `gallery-05-publish.png` | Content calendar + platforms + formats | |
| `gallery-00-landing-live.png` | Real screenshot of creatvid.com | for "screenshot" fields |

**Not included yet:** real **dashboard** screenshots (create flow, generation progress, history). They need a logged-in session. Take them at 1270×760 and add them as `gallery-06+`. Directories trust real UI over designed slides.

### Logo: `assets/logo/`

| File | Size | Use for |
|---|---|---|
| `logo-1024.png` / `logo-512.png` / `logo-400.png` / `logo-240.png` / `logo-128.png` | square, transparent | Logo / icon fields |
| `logo-on-dark-512.png` / `logo-on-dark-240.png` | square, obsidian bg | Product Hunt thumbnail (240), sites that show logos on white |
| `wordmark-light-text.png` | 1200×320, transparent | Wordmark on dark backgrounds |
| `wordmark-dark-text.png` | 1200×320, transparent | Wordmark on light backgrounds |
| `logo-mark.svg` / `wordmark.svg` | vector | Press kits, anywhere SVG is accepted |

### Social: `assets/social/`

| File | Size | Use for |
|---|---|---|
| `x-header-1500x500.png` | 1500×500 | X profile header (copy sits right of the avatar area) |
| `linkedin-banner-1584x396.png` | 1584×396 | LinkedIn profile/company banner |
| `launch-square-1080.png` | 1080×1080 | "We're live" post on X / LinkedIn / Instagram |
| `og-1200x630.jpg` | 1200×630 | Cover / OG image fields (same as `public/og/default.jpg`) |

### Video

The launch videos (rendered 2026-10-04) live in `out/launch/`, which is **gitignored** (18–27 MB each):

| File | Format | Length | Use for |
|---|---|---|---|
| `creatvid-launch-16x9.mp4` | 1920×1080 | 54s | Product Hunt / YouTube / directory demo video |
| `creatvid-launch-1x1.mp4` | 1080×1080 | 54s | X, LinkedIn, Instagram feed |
| `creatvid-story-16x9.mp4` | 1920×1080 | 53s | Alternate cut |
| `creatvid-story-1x1.mp4` | 1080×1080 | 53s | Alternate cut (square) |

**Do you need a separate demo video?** Not to launch. The launch video covers Product Hunt and directories. A **30–60s screen-recorded walkthrough** (topic → generate → finished video) is worth making later for G2 and Capterra, and for anyone who wants to see the real UI. It's next on the list.

---

## Regenerating visuals

Edit the HTML in `visuals/src/` (shared styles in `base.css`), then:

```bash
bash launch-kit/visuals/render.sh
```

Needs `google-chrome`, ImageMagick (`convert`) and internet access (Google Fonts plus sample posters from `media.creatvid.com`). Open any `visuals/src/*.html` in a browser to preview it live while editing.
