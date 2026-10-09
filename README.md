# marketing-video-for-Linkedin
Create AI marketing video for Linkedin to start discussion about AI marketing and motion design

## Build

Motion design rendered in code: Canvas 2D for typography, three.js for 3D, headless Chromium + ffmpeg for output.

```
npm install
node scripts/render.mjs --stills 1.6,14.2,28.4 --out out/stills   # style frames
node scripts/render.mjs --video out/your-ai-ads-suck.mp4           # full video (once all scenes exist)
```

- `src/scenes/sNN.js` is one scene per script line, timed to `script.md`
- `style-frames/` holds the approved/proposed stills
