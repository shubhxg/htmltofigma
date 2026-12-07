# HTML to Figma

A free, open-source Figma plugin that turns an HTML page into an editable Figma design.

Drop in an HTML file (or a whole project folder) and the plugin renders it, reads the final layout and styles, and rebuilds it in Figma as real layers: frames, text, colors, gradients, borders, shadows, images and vector icons. It is a free alternative to paid HTML-to-Figma plugins, and everything runs on your own computer.



## Features

- **Pixel-accurate layout.** The page is rendered at the width you choose and every element is placed at its exact on-screen position and size.
- **Real text layers.** Font family, weight, size, italics, color, line height, letter spacing, alignment, decoration and mixed styles inside one paragraph.
- **Visual styles.** Solid and gradient backgrounds, borders, corner radius, drop and inner shadows, layer and background blur, opacity and simple rotation.
- **Images and icons.** `<img>`, CSS background images, video posters and canvas snapshots become image fills. Inline SVG and `.svg` images become editable vector layers.
- **Form controls and lists.** Inputs, text areas, selects and list markers are drawn as layers.
- **Two layer modes:**
  - **Grouped layers:** a pixel-exact copy, with layers grouped like the page structure.
  - **Auto layout:** rows, columns, stacks and wrapping grids become auto layout frames you can edit.
- **Screen widths:** Desktop (1440), Tablet (768), Mobile (375), or any custom width from 200 to 4000 px.
- **Private.** Your files are processed locally and are not uploaded anywhere.

## Install

The plugin is installed as a development plugin in the **Figma desktop app** (the browser version of Figma cannot import local plugins).

1. Download `html-to-figma-plugin.zip` from the [Releases](../../releases) page and unzip it somewhere you will keep it, for example `Documents/Figma plugins/html-to-figma`.
2. Open the Figma desktop app and open any design file.
3. From the menu, choose **Plugins > Development > Import plugin from manifest...**
4. Select the `manifest.json` file inside the unzipped folder.

The plugin now appears under **Plugins > Development > HTML to Figma (Free)**. Keep the folder in place, because Figma loads the plugin from it.

## Usage

1. In a design file, run **Plugins > Development > HTML to Figma (Free)**.
2. Add your page in one of three ways:
   - **Choose folder:** pick your website folder. This is the best option, because it brings the CSS, fonts and images along.
   - **Choose files:** select the `.html` file together with its `.css`, font and image files.
   - **Paste code:** paste a full HTML page, including any `<style>` tags.
3. Pick a screen width.
4. Pick a layer mode: **Grouped layers** or **Auto layout**.
5. Click **Convert to Figma**. The design is placed next to your existing frames and selected.

### Tips

- **Fonts:** install the page's fonts on your computer, or use Google Fonts that Figma already provides. Missing fonts are replaced with Inter, and the plugin tells you which ones were swapped.
- **Remote images:** images hosted on other websites load only if that site allows it. Images that cannot load are shown as grey boxes.
- **JavaScript pages:** pages built with JavaScript (React, Vue, Tailwind CDN and so on) work if the HTML file runs on its own. For apps that need a server, open the page in your browser, save it with **File > Save Page As... (Webpage, Complete)**, and import the saved folder.

## Build from source

The plugin is plain JavaScript with no dependencies. The only requirement is [Node.js](https://nodejs.org/) (used to embed the page extractor and to syntax-check the output).

```bash
cd source
./build.sh
```

`build.sh` assembles the files in `source/src/` into two outputs next to it:

- `code.js`: runs inside Figma and creates the layers (built from `src/code-*.js`).
- `ui.html`: the plugin window, which renders the page and reads its layout and styles (built from `src/ui.css`, `src/ui-body.html` and `src/ui-*.js`).

Copy `code.js` and `ui.html` next to `manifest.json` in your plugin folder, then re-run the plugin in Figma to pick up the changes.

### How it works

1. The plugin window renders your HTML in a hidden frame at the chosen width. Local CSS, fonts and images are inlined so the page looks the same as in a browser.
2. An extractor script walks the rendered page and records each element's box, computed styles, text runs, images and SVG.
3. The result is sent to the plugin's main code, which loads fonts and images and builds the Figma layers, either as grouped frames or as auto layout.

## Project structure

```
manifest.json         Figma plugin manifest
code.js               Built plugin code (runs in Figma)
ui.html               Built plugin window
source/
  build.sh            Build script
  src/code-*.js       Figma side: fonts, paints, nodes, layout building, entry point
  src/ui-*.js         Window side: app logic, file loading, page extraction, text,
                      SVG, auto layout detection and images
  src/ui.css          Window styles
  src/ui-body.html    Window markup
```

## Known limitations

- `::before` and `::after` pseudo-elements are not converted.
- Animations and transitions are frozen at their starting state. Videos show their poster image or a placeholder.
- Iframes and embedded content are shown as placeholders.
- Only simple 2D rotation is kept. Other CSS transforms (scale, skew, 3D) are placed at the element's on-screen box.
- Some CSS features have no Figma equivalent, such as blend modes and most CSS filters other than blur.
- Auto layout mode is a best guess based on how elements line up, so complex layouts may need some cleanup. Use Grouped layers when you need an exact copy.
- Fonts must be available to Figma. Otherwise they are replaced with Inter.
- Images from other sites may be blocked by that site's settings.

## Contributing

Issues and pull requests are welcome. If a page does not convert well, please open an issue with a small HTML sample that shows the problem, plus a screenshot of the browser and the Figma result.

## License

Released under the [MIT License](LICENSE). You are free to use, change and share it, including for commercial work.
