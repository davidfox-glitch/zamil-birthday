# Happy Birthday — a cinematic 3D typographic flower

A peony-rose drawn entirely with sentences that say "Happy Birthday" in English, with the name Zamil woven in.
About 20,000 sentences gather out of the dark. They form a tiny closed bud, which rises on a growing stem and opens layer by layer into a full bloom above a glossy black mirror. The whole sequence takes about 30 seconds.

There is no flower mesh anywhere. Every petal, sepal, leaf, the stem and the spiral centre are sentence quads. The parametric surfaces in `src/utils/petalCoordinates.js` only tell sentences where to stand and are never rendered. Remove the text and nothing remains.

Adapted from **Love Words Flower** by **Arpita Tech AI** (https://github.com/Argupta99/creative-code-reels).

## Run

```bash
npm start              # installs, then starts Vite and opens the browser
npm run dev            # dev server only
npm run build:single   # one self-contained HTML file in dist-single/
```

Or just double-click `birthday-flower-standalone.html` — no install needed.

There's no on-screen UI. After the 30-second sequence you can drag to orbit and scroll to zoom. Press **R** to replay.
Dev-only URL helpers: `?seek=18&pause` freezes a moment, and `&view=radius,azimuth,elevation,targetY` sets the camera.

## Change the wish

Edit `src/utils/languageData.json`. Each line has a language, the sentence and its script font key. To add a new script or language, also re-subset the fonts:

```bash
pip install fonttools brotli
python3 tools/build_fonts.py <fontsource-extract-dir>   # see tools/build_fonts.py
```

## Structure

```
src/
  App.jsx                         fonts -> atlas -> flower guides -> <Experience>
  components/
    Experience.jsx                scene, lights, fog, post-processing, master timeline
    TypographyFlower.jsx          all sentences: one instanced geometry, 2 draw calls
    ReflectiveFloor.jsx           real planar reflection (drei MeshReflectorMaterial) + contact shadows
    ParticleSystem.jsx            fine floating light motes
    Moon.jsx                      glowing crescent moon fixed in the upper-right sky
    StarField.jsx                 small twinkling stars above the horizon
    CameraController.jsx          scripted cinematography, then OrbitControls
  animations/growthTimeline.js    the 30 s GSAP timeline (flower + camera in one)
  shaders/wordShaders.js          flight, assembly, unfolding, bending, growth, sway, lighting
  utils/
    languageData.json             English "Happy Birthday" phrases
    petalCoordinates.js           invisible guides: stem, leaves, sepals, 72 phyllotaxis petals, spiral centre
    typographyPlacement.js        lays sentences end-to-end along guide lines, packs GPU attributes
    textAtlas.js / fonts.js       shaped glyph atlas from the subsetted Cormorant font
tools/build_fonts.py              re-subsets fonts after editing languageData.json
```
