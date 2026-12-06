# Q Lab 1: free-prompt clips

**Goal:** a one-line idea, with every option left on Auto, should give a short video someone in the US would watch to the end. This lab tunes:
- the planner: GLM 5.4 now, Hydrogen later
- the prompts sent to the video models
- the voice and music choices
- which tier is worth its credits

**Setup:** run on dev with everything live (runbook §2). Use Home for single runs and `/lab` for side-by-side tiers. Leave Format and Look on **Auto** unless a row says otherwise.

**Budget:** about $30 in total.
- Part A: 4 ideas × Good, Better and Best at 15 s ≈ $20
- Part B: 8 single runs ≈ $10

## How to score each video

Give each video a score from 1 to 5 on:

- **Hook:** would you stop scrolling in the first 2 seconds?
- **Story:** does it have a beginning, a twist or payoff, and an end that lands?
- **Match:** did it do what the idea asked?
- **Look:** sharp, consistent, no warping, extra limbs or garbled text (5 = clean)
- **Sound:** voice, music and sound effects suit it; lip-sync when people talk
- **Worth it:** would you pay those credits for this?

Also note:
- the cost, credits and time, from the Lab panel
- any failed or refused clips
- which plan notes appeared

Send me, per video: the scores, one line on what's wrong, and the **raw plan**, which is in the Lab panel.

## Part A: side by side in `/lab` (Good, Better and Best, 15 s, 9:16)

| # | Idea | What it tests |
|---|---|---|
| A1 | A golden retriever in a superhero cape rescues a kitten from a tree at sunset | Animals, action, a feel-good payoff |
| A2 | POV: you open your grandma's attic and find a door that wasn't there yesterday | POV hook, mystery, ending on a cliffhanger |
| A3 | A street chef in Tokyo makes the world's tiniest ramen for a hamster customer | Close-ups, food detail, cute comedy |
| A4 | Two astronauts argue about who forgot the snacks while drifting past Saturn | Two speakers, lip-sync, comedy timing |

## Part B: single runs from Home

| # | Settings (others on Auto) | Idea | What it tests |
|---|---|---|---|
| B1 | Better · 30 s | A barista discovers every latte art she makes comes to life for 10 seconds | Fantasy, a 30 s story arc, repeated cast |
| B2 | Good · 15 s | Satisfying: a glass marble run through a miniature city made of candy | No people, motion, ASMR-style sound |
| B3 | Better · 30 s · 16:9 | A lone cowboy rides into a ghost town and the saloon piano starts playing by itself | Wide shots, 16:9, mood music |
| B4 | Better · 15 s | A cat | **A tiny idea:** the planner must invent a story |
| B5 | Better · 15 s | Grandpa teaches his grandson to fish; 3 scenes: the lake at dawn, the first catch, the hug | **Explicit scenes:** exactly 3 must be kept |
| B6 | Better · 15 s · Music off | A motivational speech from a tired marathon runner at mile 25 | Narration-led, Music switch off, emotional voice |
| B7 | Good · 15 s | Una abuela mexicana le enseña a su nieto a hacer tamales y él lo arruina todo | **Spanish input:** Spanish lines, voice and captions |
| B8 | Better · 15 s · Anime | A shy girl finds a glowing fox spirit in her school locker | Look picked by hand, anime style held in every clip |

## What I'll change from your results

- **Planner prompts** (`lib/engine/planner-prompts.ts`):
  - the hook
  - story shape
  - beat lengths
  - how lines are written
  - keeping scenes and lines that you wrote yourself
- **Video prompt templates** (`lib/engine/prompting.ts`), per model: camera, motion, sound and the things to avoid.
- **Voice casting and music:** which voice suits which character, and how moods are picked.
- **Credits per tier**, if the real costs differ from the estimates.
- **Defaults**, for example Auto choosing a better format or look.

When you send me Hydrogen access later, we re-run Part A on Hydrogen and compare it with GLM 5.4 on the same ideas.
