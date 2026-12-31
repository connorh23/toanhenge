# Toanhenge

A playable web model of the Toanhenge crossover dual drive guitar pedal, at circuit design v0.6, and its three variants: the heavier Tombstone, the cleaner Cairns, and the Bedrock for bass. It also has the Slope, an ADSR envelope filter, from its version 0.5 design. Plug in a guitar, load a recording or use one of the demo riffs (a guitar part and five bass lines, from funk to UK garage), then turn the knobs.

**Play it:** https://connorh23.github.io/toanhenge/

## Files

- `src/index.html`: the page. `/*@include dsp.js*/` marks where a script is pasted in.
- `src/dsp.js`: the audio model of the circuit.
- `src/meter.js`: the overdrive window's calculations.
- `src/art.js`: the four drive pedals' artwork, from the design canvas. The Slope's faceplate is in the page.
- `src/presets.js`: the settings to try for each pedal.
- `build.js`: writes the single-file app to `dist/index.html`.
- `test/`: the checks every pull request must pass. The page test needs Google Chrome.
- `tools/`: reports for working on the model. `spice-compare.js` needs ngspice, and `loud.js` works out the preset volumes.

## Working on it

```
npm ci
npm test
npm run build
```

## How changes go live

1. Open a pull request against `main`.
2. When the checks pass, it is squash-merged automatically. Open it as a draft to hold it back.
3. The merge deploys the page.

A pull request that changes `.github/workflows/` has to be merged by hand, because GitHub doesn't let a workflow merge those.
