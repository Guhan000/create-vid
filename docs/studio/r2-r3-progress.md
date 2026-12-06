# Studio R2a, R2b and R3: progress log

Plan: `docs/studio/r2-r3-plan.md` (approved with every default, D1–D18). Rules: `docs/studio/cloud-run-rules.md`.
Branch: `studio-r2-r3` (from `revamp-v1`). Nothing is merged or deployed by the run.

## Steps

| Step | State | Commit | What changed |
|---|---|---|---|
| A1 | done | (this commit) | Template library: 10 Remotion templates, catalog and props checks (`lib/engine/templates.ts`), dark/light/bold themes, template cards in the EDL, preview compositions |
| A2 | | | |
| A3 | | | |
| A4 | | | |
| A5 | | | |
| A6 | | | |
| A7 | | | |
| B1 | | | |
| B2 | | | |
| B3 | | | |
| B4 | | | |
| B5 | | | |
| C1 | | | |
| C2 | | | |
| C3 | | | |
| C4 | | | |
| C5 | | | |
| C6 | | | |
| C7 | | | |

## Decisions made in the run

- **A1 theme per video:** the plan carries `graphics: { theme, color? }`. A template's own `theme` is read only when the plan has none (the first one wins), so every graphic in a video matches. `bold` colors come from a fixed set of 7 (`BOLD_COLORS`); an unknown color falls back to blue.
- **A1 template props:** text over a template's limit is refused, not cut, so the beat becomes a title card with a plan note (as the plan says). Numbers written as text ("1,200") are read. A suffix that starts with a letter is shown with a space ("2.5 million"), a symbol without ("92%").
- **A1 split-screen counter as a full clip:** 1 or 2 panels (label + number, counting up) and an optional caption. The overlay version is unchanged.
- **A1 kinetic text:** the EDL gives the kinetic card the narration words spoken over it, so the words appear with the voice; with no narration the words are spread over the first 70% of the clip. Captions are left out over kinetic text so the words aren't shown twice.
- **A1 older plans:** a `template` beat with no `template` field still draws the old title card from its title overlay.
- **A1 tests:** pure R2a tests live in a new `tests/engine/clips.test.mjs`, added to `npm run test:studio-engine`.

## Things the owner must do

- Look at the templates in Remotion Studio (`npm run remotion:studio`): `StudioTemplate-<id>` (each template) and `StudioTemplates-all-dark|light|bold|16x9` (all ten in a row). The cloud run could not render stills: Chromium in the sandbox can't load Google Fonts through the network proxy.

## Known gaps

- Templates were type-checked and tested through the EDL, but not looked at as rendered frames in this run (see above).
