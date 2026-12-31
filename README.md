# CropJury

**Which upscale would you keep if you couldn't see the model names?**

Place matching crops on two versions of the same picture. Vote on each detail before you reveal the sources. To get a second opinion, send a single offline HTML ballot containing just the selected crops.

[**Try the kingfisher demo**](https://haixia-sketch.github.io/CropJury/) · [Offline editor](https://github.com/haixia-sketch/CropJury/releases/latest/download/CropJury.html) · [Example ballot](https://github.com/haixia-sketch/CropJury/releases/latest/download/CropJury-example.html) · [简体中文](README.zh-CN.md)

![The kingfisher eye in a 50/50 blend beside a map of pixel changes](docs/editor.png)

## Find the subtle changes

In the kingfisher demo, press **D** or choose **Difference**. Look along the eye and feathers. The first view blends the two crops equally. Brighter marks on the second show larger differences. Raise **Gain** from 1× to 32× to make small changes easier to spot. Drag either view to pan both.

Press **D** again, **Esc**, or **Back to A/B** to return to your previous layout and vote. Switching views and adjusting gain preserve votes and the test ID. Voting pauses on the map. Neither the map nor the blend is included in a ballot or result sheet.

The map compares the current 1200 × 800 rendered crops using the largest absolute difference in premultiplied red, green, blue or alpha. Gain multiplies the display intensity up to the brightest color. The scale stays fixed between details. Resampling and misalignment can light up edges, so use the map to locate changes and the photos to judge quality.

## Try three decisions

1. Look at the eye, the feathers and the feet. For each detail choose **A**, **B** or **T** for a tie. The left and right order is randomized separately for each pair.
2. Choose **Reveal results**. The demo compares a real photograph with a version reduced to one third of its width and height. It doesn't simulate a particular AI model.
3. Drop in two photos or two outputs from your own workflow. Drag either image to pan both, or switch to **Wipe**. Use the overview to move to another area. Changing a crop clears only its own vote.

## Send a blind test

![Choosing between three crops, revealing the result and exporting a blind test](docs/walkthrough.gif)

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

To run the tests and build a self-contained editor with Node.js 22 or later, use

```sh
node --test tests/core.test.cjs
node build.cjs
```

Open `dist/CropJury.html`. No packages, network calls or model keys are needed for the offline editor. For development, serve `web/` over local HTTP. Opening `web/index.html` directly can block pixel access to the separate demo JPEG, which affects the map and exports. Bug reports are easiest to reproduce with the sample or synthetic images. Keep private photos and source keys out of public issues.

## Credits

Code and interface under [MIT](LICENSE). The sample [kingfisher photograph by LubosHouska](https://commons.wikimedia.org/wiki/File:Alcedo_Atthis_881594.jpg) is [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The demo and screenshots show derivatives. Developed with AI assistance.
