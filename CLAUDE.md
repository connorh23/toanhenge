# Toanhenge

- This repository is the source of truth for the app. Edit `src/`, never `dist/`.
- Make every change as a pull request against `main`. It merges and deploys by itself once `npm test` passes in CI, so open it as a draft if it isn't ready.
- A pull request that touches `.github/workflows/` isn't auto-merged. Merge it once its checks pass.
- `src/dsp.js` and `src/meter.js` must stay plain functions (`makeCore`, `makeMeter`): the page turns their source into an AudioWorklet and a Web Worker.
- The numbers in `test/model.test.js` come from the circuit design. Change them only when the design changes.
