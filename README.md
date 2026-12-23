# CropJury

**Which upscale would you keep if you couldn't see the model names?**

Place matching crops on two versions of the same picture. Vote on each detail before you reveal the sources. To get a second opinion, send a single offline HTML ballot containing just the selected crops.

[**Try the kingfisher demo**](https://haixia-sketch.github.io/CropJury/) · [Offline editor](https://github.com/haixia-sketch/CropJury/releases/latest/download/CropJury.html) · [Example ballot](https://github.com/haixia-sketch/CropJury/releases/latest/download/CropJury-example.html) · [简体中文](README.zh-CN.md)

![Choosing between the same three crops, revealing the result and exporting a blind test](docs/walkthrough.gif)

## Try three decisions

1. Look at the eye, the feathers and the feet. For each detail choose **A**, **B** or **T** for a tie. The left and right order is randomized separately for each pair.
2. Choose **Reveal results**. The demo compares a real photograph with a version reduced to one third of its width and height. It doesn't simulate a particular AI model.
3. Drop in two photos or two outputs from your own workflow. Drag either image to pan both, or switch to **Wipe**. Use the overview to move to another area. Changing a crop clears only its own vote.

## Send a blind test

- Use **Share blind test**. Save your private key separately. It contains the source filenames, dimensions and the positions of your crops.
- Send only the ballot HTML. Open it in a browser that allows local JavaScript. It includes both crops for every detail, re-rendered as 900 × 600 PNGs. Filenames, source metadata and your votes stay out of this file.
- A reviewer can send back a line such as `CJ-14ABCDEF / 1 2 =`. This means source 1, source 2, then a tie. Check the ID against your key. The ID changes when you move, add or delete a crop.
- Open **Tally replies** in the footer, even in a fresh editor, and paste one line per reviewer. Mixing IDs or lengths produces an error. Repeated lines count again and are flagged. No account or server tracks reviewers.

The local **Save results PNG** button makes a contact sheet with neutral source numbers. Check the visible pictures for sensitive content before sharing anything. At low magnification, a crop can show most or all of an image. Someone inspecting the HTML can work out the source order.

## Limits and controls

- Use two aligned, still JPEG, PNG or WebP images. Each file can be up to 40 MiB, 36 megapixels and 16,384 pixels per side. Aspect ratios must agree within 0.5%. The editor uses matching relative coordinates. Align shifted versions yourself before loading them.
- Set one to eight details. Drag the crop, use the overview, or press **Shift + arrow** to nudge. Left and right arrows revisit a vote. **Restart voting** keeps your crops and reshuffles the sources.
- This is a visual preference check. The browser resamples each view to the same dimensions. Color conversion, transparency, screen scale and browser interpolation can affect your choices. A vote alone cannot establish whether reconstructed detail is accurate.
- Work stays in memory. Reloading clears it. For sensitive images, save the offline editor before opening the images, disconnect, then compare. Very large images and several exported crops can use substantial memory on phones.

## Run locally

Open `web/index.html` in a modern browser. To run the tests and build a self-contained editor with Node.js 22 or later, use

```sh
node --test tests/core.test.cjs
node build.cjs
```

Open `dist/CropJury.html`. No packages, network calls or model keys are needed for the offline editor. Bug reports are easiest to reproduce with the sample or synthetic images. Keep private photos and source keys out of public issues.

## Credits

Code and interface under [MIT](LICENSE). The sample [kingfisher photograph by LubosHouska](https://commons.wikimedia.org/wiki/File:Alcedo_Atthis_881594.jpg) is [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The demo and screenshots show derivatives. Developed with AI assistance.
