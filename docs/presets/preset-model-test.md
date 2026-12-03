# Preset model test: example ideas and test prompts

Purpose: run the **same prompt on each model** so we can choose each preset's default and premium engine, and set its credit price, from real output and the real amount billed.

## How to run the test

- **Format:** 9:16, 720p (768p on Pruna), with native audio on.
- **Models to compare:**
  - Pruna P-Video 2 Pro (speed mode, `prompt_upsampler` turbo)
  - Seedance 2.0 Fast and Seedance 2.0 (Atlas)
  - Kling 3.0 (fal or Replicate)
  - Veo 3.1 Fast, for presets 5 and 6 only
- **Dialogue formatting:** prompts below put dialogue in quotes. On **Pruna**, write each line as `<d>[English] line</d>` after "Name says:" (see the Pruna prompt format notes).
- **Record for every run:**
  - The billed cost, taken from the provider dashboard, not the price list
  - Time to finish
  - Whether it failed or was blocked
  - Scores from 1 to 5 for:
    - **Match:** did it do what the prompt asked?
    - **Motion:** is the action clear and alive?
    - **Fidelity:** does the face, pet or product stay the same?
    - **Audio:** voice, lip sync and sound effects
    - **Artifacts:** warping, extra limbs, garbled text (5 = none)
- **Budget:** about $15–25 for the whole test.

---

## Preset 1: Brainrot Creature (text → 10–15s)

**Example ideas**
- A. "Sharkinelli Sneakerini": an upright shark in neon sneakers sprinting through a Roman piazza.
- B. "Cappuccinone Dragoletto": a tiny dragon whose body is a cappuccino cup, breathing milk foam.

**Test prompt (idea A, 10s)**
> A surreal, hyper-detailed 3D creature: a great white shark standing upright on two legs, wearing oversized neon-green sneakers, sprinting across a sunny Roman piazza while pigeons scatter around it. Shoot it as one continuous low-angle tracking shot that follows the creature, bright midday light, glossy CGI textures, playful cartoon physics. A dramatic narrator announces in an exaggerated Italian-accented voice: "Sharkinelli Sneakerini! Fastest feet in all of Roma!" Sound: squeaky sneaker slaps on stone, pigeons flapping, crowd gasps, upbeat accordion music.

**What to check:** the creature stays the same through the shot; the voice is funny and clear; the motion is energetic.

---

## Preset 2: Your Pet, Starring In… (photo → 10s)

Use a real, clear pet photo, front or three-quarter view, with good light.

**Test two approaches.** We'll keep whichever wins:
1. **Direct:** the pet photo is the first frame, and the prompt adds the costume.
2. **Two steps:** first FLUX 2 edits the photo ("this exact cat wearing a white chef's hat and apron, standing on a kitchen counter"), then that image is animated.

**Example ideas**
- A. A cat as a tiny chef flipping a pancake.
- B. A dog as an airline pilot in a cockpit, giving a thumbs-up paw.

**Test prompt (idea A, 10s)**
> Use the provided photo as the first frame. The cat from the photo is now a tiny chef wearing a white chef's hat and apron, standing on a kitchen counter and flipping a pancake in a small pan with its paw; the pancake flips high and lands perfectly, and the cat looks proudly at the camera. Keep the cat's exact fur pattern, eye color and face. Warm cozy kitchen light, shallow depth of field, one continuous handheld shot slowly pushing in. Sound: sizzling pan, a soft proud "meow" at the end, light playful music.

**What to check:** it's clearly *the same pet*, which is what makes people share it; the action is funny and finishes cleanly.

---

## Preset 3: What If… (text → 30–45s narrated)

The narrator voice is locked with ElevenLabs. The clips themselves have **no speech**, only ambient sound.

**Example ideas**
- A. "What if dinosaurs lived in New York today?"
- B. "What if the Moon disappeared for one night?"

**Narration (idea A, about 95 words, about 40s)**
> What if dinosaurs never went extinct… and lived in New York today? Your morning commute starts with a Brachiosaurus blocking Fifth Avenue, munching on the trees in Central Park. Pigeons are gone; tiny feathered raptors steal your bagel instead. Subway tunnels are wider, because Triceratops ride to work too. Rooftop gardens have tall fences, and the Empire State Building has a "no climbing" sign for one very curious T. rex. Life is louder, slower, and a lot more dangerous. But honestly? The view from a Brachiosaurus neck at sunset… might be worth it.

**Shot prompts** (8–10s each, 9:16, no speech)
1. > A towering Brachiosaurus walking slowly down Fifth Avenue in New York at morning rush hour, yellow cabs stopped around its legs, people looking up with phones raised. Photorealistic, golden morning light, one continuous wide low-angle shot tilting up along its neck. Sound: city traffic, car horns, deep heavy footsteps, no speech.
2. > A small feathered raptor snatching a bagel from a businessman's hand on a busy Manhattan sidewalk and sprinting away; the man turns in shock. Photorealistic, bright daylight, quick handheld tracking shot following the raptor. Sound: sidewalk chatter, a startled gasp, fast clawed footsteps, no speech.
3. > A Brachiosaurus at sunset beside the Manhattan skyline, a person sitting calmly on its long neck watching the orange sky. Photorealistic, warm golden-hour light, slow cinematic drone shot circling the dinosaur. Sound: gentle wind, distant city hum, soft hopeful music, no speech.

**What to check:** the same dinosaur look across shots; NYC realism; no speech in the clips.

---

## Preset 4: Micro Drama (text → 30–60s, dialogue, recurring cast)

**Example ideas**
- A. "The Ring": she finds a ring box in his jacket, and it's not for her.
- B. "Night Shift": a nurse's patient whispers her name, though they've never met.

**Test prompt (idea A, scene 1, 15s)**
> Cinematic vertical shot inside a cozy café at golden hour. Maya, late 20s, curly dark hair, mustard sweater, sits across from Daniel, early 30s, short beard, navy jacket. She slides a small velvet ring box across the table, eyes narrowed. Maya says coldly: "I found this in your jacket." Daniel freezes, then forces a nervous smile. Daniel says: "It's not what you think… it's for your sister." Slow push-in on Maya's shocked face. Sound: soft café chatter, cups clinking, tense piano.

**Continuity test, scene 2 (10s).** Use the last frame of scene 1 as the starting image:
> Same café, same Maya and Daniel, same outfits. Maya stands up so fast her chair scrapes, grabs the ring box, and walks out without a word; Daniel reaches after her, then drops his hand. One continuous handheld shot. Sound: chair scraping, café going quiet, door bell jingling.

**What to check:** both lines are spoken by the right person with correct lip sync; faces and outfits match between scenes 1 and 2; the emotion fits (nobody smiles in the shocked moment).

---

## Preset 5: Product Ad (product photo → 8–30s)

Use one clean product photo, for example a glass serum bottle with a readable label.

**Example ideas**
- A. UGC style: a person holding the product to the camera like a selfie review.
- B. Cinematic: a premium hero shot of the product.

**Test prompt A (UGC, 10s)**
> A friendly woman in her late 20s in a bright, clean bathroom holds the product from the image up to the camera like a selfie video, turns it so the label faces the camera, then taps the bottle. She says: "Okay, this serum fixed my dry skin in one week. I'm obsessed." Natural handheld phone footage, soft daylight, authentic UGC feel. Keep the product's exact shape, colors and label. Sound: small bathroom ambience, no music.

**Test prompt B (cinematic, 8s)**
> Use the provided product image as the hero. The glass serum bottle stands on a wet black stone; slow-motion water droplets splash around it while soft rim light reveals the label, and the camera slowly orbits ninety degrees. Keep the bottle's exact shape, label text and colors unchanged. Premium commercial look, dark background with warm highlights. Sound: water droplets, a deep whoosh, a subtle luxury beat.

**What to check:** the **label and shape stay exactly right**, since a wrong logo means a business won't use it; the voice sounds natural; the shot looks premium.

---

## Preset 6 (later, premium): Realistic POV

**Test prompt (8s, Veo 3.1 Fast vs Seedance 2.0)**
> POV handheld vertical shot: you are a medieval knight walking through a bustling castle market at dawn; a merchant leans in and says with a grin: "Sir knight, fresh bread for your journey?" Your gauntleted hand reaches out to take it. Photorealistic, natural morning light, slight head-bob camera motion. Sound: market chatter, chickens, armor clinking.

**What to check:** it should look like real footage, with no AI tells; lip sync; first-person camera motion.
