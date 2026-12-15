# Your AI ads suck.

**A 40-second motion-design video for LinkedIn about bad AI advertising, made entirely with AI.**

[![Frames from the video](media/frames.jpg)](video/your-ai-ads-suck.mp4)

▶️ **[Watch the video](video/your-ai-ads-suck.mp4)** (40 s, 1080 × 1350, with sound)

---

## The idea

Everyone on LinkedIn is complaining about AI ads: six fingers, dead eyes, robotic voices. Instead of arguing with the critics, the video agrees with them. Then, in the last ten seconds, it reveals that it was made with AI too.

The point is that the tool was never the problem. Taste was.

> *The machine has no taste. It was hoping you'd bring some.*

- **Format:** 40 seconds, 4:5 vertical for the LinkedIn feed, posted from a personal profile with no brand or logo
- **Tone:** dry statements and understated humor, with no tips or lessons
- **Goal:** start a discussion about AI, marketing and motion design

The full script with timings is in [`script.md`](script.md).

## Visual direction

- **Look:** a warm, slightly uncanny 3D world. A toy-like "AI machine" sits in a maroon room, watched by security cameras. It is clean and polished, but a little too perfect.
- **Typography:** bold condensed sans-serifs (Anton, Archivo Black, Inter Tight) set against elegant italic serifs (Instrument Serif, DM Serif Display). The serif carries the punchline words: *fast*, *good*, *taste*, *Respectfully.*
- **Palette:** tomato red, maroon and cream, with a mint-and-sky detour for the "six fingers, dead eyes" beat.
- **Motifs:** CCTV overlays (`CAM01 ● REC`, timestamps) suggest someone is supposed to be watching; nobody was. A receipt stamped **APPROVED** answers "someone approved it". A machine pours out an avalanche of identical spheres for "AI made it fast", which is volume without judgment.
- **Editing:** hard cuts on the beat, match cuts between scenes, and a final cut to black on one word.
- **References:** editorial product shots, 3D type and motion posters from contemporary design feeds. These were used as mood only. Nothing in the video is copied from them.

Style explorations and storyboards, from the first look tests to the final frames, are in [`style-frames/`](style-frames).

## Sound: built with ElevenLabs

All audio was generated with the ElevenLabs API:

- **Voiceover:** each script line was generated separately with the Text-to-Speech *with timestamps* endpoint (`eleven_multilingual_v2`). Voice settings were tuned per line, for example a more unstable, expressive read for "Your. AI ads. Suck." and a calm, dry read for "Respectfully." See [`scripts/vo.py`](scripts/vo.py).
- **Word-level sync:** the character timestamps returned by the API are turned into word timings, so each word of the voiceover lands exactly when it appears on screen. See [`scripts/mix.py`](scripts/mix.py).
- **Sound effects:** 16 effects (stamp slam, receipt printer, CCTV hum, a ball avalanche, a door bursting open and more) were generated from text prompts with the Sound Effects API. See [`scripts/sfx.py`](scripts/sfx.py).

## How it was made

Every frame is rendered in code. There is no traditional editing timeline.

| Part | Tools |
|---|---|
| 3D scenes, machine and physics | [three.js](https://threejs.org) with a custom sphere physics simulation |
| Typography and 2D motion | HTML Canvas, Fontsource fonts |
| Rendering | Headless Chromium (Playwright) captures each frame, then ffmpeg encodes the video |
| Voice and sound effects | ElevenLabs Text-to-Speech and Sound Effects APIs |
| Audio mix | Python and ffmpeg |
| Code | Written with Claude Code, under my creative direction |

As the video says: *made with AI, every frame. It just had supervision.*

```
src/scenes/s01.js … s10.js   one scene per script line, timed to script.md
src/room/, src/sets/         the 3D room, machine and props
src/transitions.js           match cuts and transitions
scripts/vo.py, sfx.py        generate the voiceover and sound effects (ElevenLabs)
scripts/mix.py               place the voiceover and effects into the 40 s soundtrack
scripts/render.mjs           render stills or the full video
```

### Run it yourself

```bash
npm install
python3 scripts/mix.py                                        # build audio/soundtrack.wav
node scripts/render.mjs --video out/your-ai-ads-suck.mp4      # render the full video
node scripts/render.mjs --stills 1.6,14.2,28.4 --out out/stills
```

The voiceover and sound effects are already in `assets/`. Re-generating them needs an ElevenLabs API key.
