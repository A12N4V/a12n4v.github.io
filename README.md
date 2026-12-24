# a12n4v.github.io

Arnav Sharma's site: who I am and what I'm building towards. Live at https://a12n4v.github.io.

A static page: `index.html`, `style.css`, `main.js`. Only articles have a build step.

1. **Opening, on beige.** The name set around the persona.
2. **The ride.** One pinned stage, two screens of scroll, four stations: Control, Form (Homonin), Signs (Sema), Memory (Kula). Each is paired with one thinker: Wiener, Turing, Uexküll, Cajal.
3. **Post-AI.** The track runs into a dream; words swap and meaning comes apart. The view then pulls back to show the track playing on a phone; a finger touches it and the arm flickers through its layers.
4. **Articles.** A list that fills itself from `articles/`.
5. **Contact.** Hermes, from Semaphora, in black, white and beige.

The numerals stay on screen, along the top on wide screens and along the bottom on phones, and mark where you are. Index opens them as a full list.

## Adding an article

Copy `articles/_template.md` to a new name, write, then run `node build.mjs`. It makes the page and updates the list on the home page. `look` can be `paper`, `night` or `retro`. `draft: true` keeps an article off the site, but its Markdown is still readable in a public repo once pushed.

## Assets

| What | File | Source |
|---|---|---|
| Posters | `assets/img/posters/*` | Made with generative models on fal.ai. `bust.bin` is a generated mesh in a compact binary form |
| The touch | `assets/img/touch/*` | Concept frames for Homonin's Touch sequence |
| Dream frames | `assets/dream/frames/*` | See `assets/dream/README.md` |
| Sema screenshot | `assets/img/sema.webp` | `docs/img/signal.png` in the Sema repo |
| Icon | `assets/img/icon.png` | Cropped from the persona |

Not used by the page at the moment: `assets/img/origins/*`, `assets/art/*`.

Motion honours `prefers-reduced-motion`. Without WebGL, still pictures stand in; without JavaScript, the page reads as plain sections.

Type: Italiana, Crimson Pro and JetBrains Mono, with Rozha One, Modak and Jaini cut down to the letters used. Changing a Sanskrit word means cutting the font again. All are self-hosted under the SIL Open Font License (see `assets/fonts/*-OFL.txt`).
