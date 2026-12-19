# Nora local technical animation spike

This directory is a deliberately isolated technical prototype, not part of the MZActive Office UI or any deployment. It plays one human model's real skeletal animation, but only against explicit synthetic fixtures. No browser login, authenticated API, API token, paid service or user data is used.

- Quaternius, [Animated Human CC0 release](https://www.patreon.com/quaternius/posts/free-lowpoly-14855801), [original model listing](https://poly.pizza/m/c3Ibh9I3udk). The rig is visibly low-poly and is not the requested cinematic final model.
- The binary is the **original rig** `assets/human.glb`, not the static `human_posed.glb`, at [pinned UMRAM-Bilkent mirror revision](https://github.com/UMRAM-Bilkent/supine-human-model/tree/728f23ab5eb9d6cb2c8fb39acb3440bd81db0d3e). No third-party asset has been vendored in this branch.
- Install the pinned Google [model-viewer](https://modelviewer.dev/) runtime locally.

```sh
cd spikes/nora-animation
npm install --no-fund --no-audit --ignore-scripts @google/model-viewer@4.1.0
curl -fL https://raw.githubusercontent.com/UMRAM-Bilkent/supine-human-model/728f23ab5eb9d6cb2c8fb39acb3440bd81db0d3e/assets/human.glb -o human.glb
node --test state.test.mjs
python3 -m http.server 8063 --bind 127.0.0.1
```

Open `http://127.0.0.1:8063`. The named fixture buttons replay #243 read response shapes. An accepted POST is never treated as running. Confirmed queued remains Idle; confirmed running uses Working; done or blocked interrupts Working and returns to Idle. No UI displays work before the confirmed running fixture. No repository integration or implied live connection. Do not commit downloaded dependencies or binaries. The prototype is not production-ready and no display date has been established.

No sit, stand, receive assignment, handoff, laptop interaction, route movement or collaboration choreography is included. The rig has an authored Walk clip, but the backend does not report those physical movement phases, and this proof does not invent them. The production choreography would need a licensed final rig with compatible sit/stand/receive/laptop clips, a stage/navigation controller, and validation that interruptions and stale events stop the motions.
