# CEO mezzanine → Nora: navigable spatial proof

An isolated WebGL graybox of the approved route concept: upper CEO viewpoint, staircase on the left, lower office floor, then Nora's desk. The camera changes position in an actual depth-tested 3D scene, collides with room/desk boundaries, descends eight distinct steps from 2.4 m, and stops at Nora. This is not a photograph, photo pan or a claim of finished realistic visuals. The proportions are an engineering layout aligned to the reference, not measured architectural plans. No character motion, lips, dialogue, Office integration, or task state is represented. No costs, external vendor accounts or dependency installs.

## Try locally

```sh
cd spikes/office-walkthrough
python3 -m http.server 8064 --bind 127.0.0.1
```

Open `http://127.0.0.1:8064` and choose **Walk to Nora**. It advances step by step in the real scene and stops at the desk. Use the on-screen controls, or focus the scene for keyboard movement. Drag to look around. **Reset to CEO mezzanine** explicitly returns to the start. Reduced-motion preference avoids camera-elevation easing; there is no camera bob or background animation. No account login required; the prototype receives no personal data and runs entirely locally.

## Verify

```sh
node --test navigation.test.mjs
node browser-smoke.mjs
```

The optional browser smoke uses installed Chromium (set `CHROMIUM` to its executable if needed), loopback, software WebGL, and a disposable browser profile. If desired, set `WALK_SCREENSHOT_DIR` to an existing folder for local start/end frames. Nothing is published by either command.

For a production-quality office, the next step is to build or obtain the licensed high-fidelity scene as actual geometry, verify measured layout and stair/rail collision, and integrate the separately approved realistic character rig and genuine task/dialogue state. Desktop Safari and physical touch ergonomics must be verified before any merge path. This branch is a standalone experiment; merging into the production static site is not intended.
