# HTML to Figma (Free)

A free Figma plugin that turns an HTML page into editable Figma layers.

- Frames, text (with fonts, weights, sizes, colors, line height, letter spacing), backgrounds, gradients, borders, corner radius, shadows, blur, opacity, images and SVG icons.
- Two layer modes:
  - **Grouped layers**: a pixel-exact copy, with layers grouped like the page structure.
  - **Auto layout**: rows, columns, stacks and wrapping grids become auto layout frames.
- Screen widths: Desktop 1440, Tablet 768, Mobile 375, or any custom width.
- Works offline. Nothing is uploaded anywhere.

## Install (Figma desktop app)

1. Unzip this folder somewhere you will keep it (for example `Documents/Figma plugins/html-to-figma`).
2. Open the **Figma desktop app** and open any design file.
3. Menu: **Plugins → Development → Import plugin from manifest…**
4. Pick the `manifest.json` file in this folder.

Done. The plugin now lives under **Plugins → Development → HTML to Figma (Free)**.

## Use

1. In a design file, run **Plugins → Development → HTML to Figma (Free)**.
2. Click **Choose folder** and pick your website folder (best: it brings the CSS and images along),
   or **Choose files** and select the `.html` file plus its `.css` and image files,
   or switch to **Paste code** and paste the HTML.
3. Pick a screen width and a layer mode.
4. Click **Convert to Figma**. The design appears next to your existing frames and gets selected.

## Tips

- Fonts: install the page's fonts on your computer (or use Google Fonts that Figma already has). Missing fonts are swapped for Inter and the plugin tells you which.
- Images from other websites only load if that website allows it. If one can't load, you get a grey box in its place.
- Pages built with JavaScript (React, Vue, Tailwind CDN…) work if the HTML file runs on its own. For apps that need a server, open the page in your browser, save it with **File → Save Page As… (Webpage, Complete)**, and import that.
- Not supported: animations, video playback, `::before`/`::after` decorations, and CSS transforms like rotation (the element is placed at its on-screen box).

## Files

- `manifest.json`: tells Figma about the plugin
- `code.js`: runs inside Figma and creates the layers
- `ui.html`: the plugin window; renders the page and reads its layout and styles

Publishing to the Figma Community is optional. You can keep using it privately forever.
