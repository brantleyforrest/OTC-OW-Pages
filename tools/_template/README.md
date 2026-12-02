# Tool Template

A starting point for new interactive tools. It runs as is, using a placeholder moving point.

**This is a starter template, not a public navigation entry.** The repository uses `.nojekyll`; underscore prefixes do not hide files. Do not link to this folder from the tool index.

## Start a New Tool

1. Pick the lesson folder in `tools/` that the index lists the tool under, such as `tools/frames-and-time/` (make a new one, named for the lesson, for a new lesson), and copy the `tool-template/` folder into it, renamed for the tool: `tools/frames-and-time/<tool-name>/`. Every tool is a folder three levels deep, like the template, so that the `../../../` links still work.
2. In the copy, keep `index.html`, keep one script and rename it `<tool-name>.js`, and rename `tool-template-math.js` to `<tool-name>-math.js`:
   - `tool-template-2d.js` for a tool drawn on a 2D canvas.
   - `tool-template-3d.js` for a tool drawn in 3D with Three.js. It includes the shared 3D Earth and stars.
   - `tool-template-math.js` for the math only this tool uses, with explicit imports from the canonical library. Delete it, and its line in `index.html`, if the tool needs none.
3. In the HTML:
   - Remove the `robots` line.
   - Replace the title, description, tool name, and all placeholder text.
   - Keep the `<script>` lines for your script, and delete the others. A 3D tool also keeps the two Earth scripts.
   - Keep `../../../assets/vendor.js` first in the script list. It loads KaTeX from `vendor/`, and Three.js from `vendor/three/` when present and from the CDN otherwise. Never link a CDN file or Google Fonts directly.
4. In the script, replace the sections marked `REPLACE`.
5. Remove controls and panels the tool does not need. Add only what the user asked for.
6. Add the tool to the index; follow `AGENTS.md` and `ARCHITECTURE.md`.

To preview the template itself, serve the repository over HTTP and open `tool-template/index.html`. To preview the 3D version, change which `<script>` lines are active.

## What You Get

| File | Provides |
|---|---|
| `assets/tool-theme.css` | Navigation bar, one-screen layout, view box, labels, status box, panels, controls, and phone layout |
| `assets/tool-kit.js` | Canvas sizing, animation loop, button groups, and label placement |
| `assets/earth-scene.js` | 3D Earth with land outlines and atmosphere, and the star field. Needs `assets/earth-land.js` |
| `math/foundations/constants/` | Every orbital constant: the OTC set (default), the WGS-84 set, and the numbers both use |
| `app/settings.mjs` | The settings store: the reader's choices, saved in the browser |
| `math/` | Canonical mathematics: explicitly import from `math/index.mjs` and supply the profile parameters |
| `assets/orbit-settings-panel.js` | The Model badge in the top bar and the settings panel it opens: constants, propagator and forces, relative-motion model, Share |

Put a style or helper in these shared files only if more than one tool needs it.

## Layout

- **Large screens:** the view and controls stay on screen and fill the window height, with the panels beside them.
- **Tablets:** everything stacks.
- **Phones:** the design rules below apply. The status box moves below the view.
- **Two side columns:** add a second `.col` inside `.tool-side`, then add this rule to the page's styles:

```css
@media (min-width: 1300px) and (min-height: 600px) {
    .tool-layout { --aside-w: 40rem; }
    .tool-side { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
```

## Phone Design Rules

Upright phones match `(max-width: 640px) and (orientation: portrait)`. Rotated phones match `(orientation: landscape) and (max-height: 500px) and (hover: none) and (pointer: coarse)`.

- **The main element is always on screen.** The view, usually the 3D scene, stays pinned: at the top of an upright phone, and on the left of a rotated one. Only the other content scrolls, so a reader can move a control and watch the result. Put the view in `.tool-canvas-box` to get this, and do not set its height in the page's styles.
- **The top bar shows only the back button and the tool name.** Do not show the site name or the links to other pages while a tool is open.
- **Dragging on the view moves the view.** Set `touch-action: none` on the canvas of any tool that can be rotated or zoomed.
- **Controls stay reachable while typing.** The view shrinks while a number field has focus, so that the field is not hidden between the view and the keyboard.
- **Phone changes never affect laptops or desktops.** Keep phone-only rules inside the media queries above. The touch conditions in the rotated query keep small desktop windows out, so do not remove them. Compare the layout before and after at the large-screen test sizes.
- **The tools index is a compact list.** On phones, upright or rotated, each tool is one short row and the whole row opens the tool. Rotated phones show the lessons in two columns. `index.html` contains both views (switching between `#tools` and `#study`).

## Rules That Prevent Known Problems

- **Use the native loader.** Keep the cache-busting loader for classic presentation assets and the cache-control metadata. Native module imports must use the same URL for one shared settings instance; avoid per-module timestamp query strings.
- **Size canvases with `ToolKit.observeSize`.** It reports the area inside the border. Measuring the outer box stretches and blurs the drawing.
- **Draw inside the resize callback.** Resizing clears a canvas, so waiting for the next frame shows a blank frame.
- **Keep the top of the 3D scene in view.** Check that long axes and their arrows are not clipped. Move the camera target if needed.
- **Place labels with `ToolKit.LabelLayer`.** Pass it each overlay's box, including any inset views. Mark labels that can be dropped as `optional`.
- **Animate paths the way the motion happens.** When changing between two views, do not blend points in a straight line, because the path can detach from its object. For example, rotate each point about the spin axis, then confirm the result matches both end views.
- **Do not set a full-height minimum on each side column.** Stacked columns then add blank space. `.tool-side` already has the minimum height.
- **Keep text short.** These tools build intuition. Give the idea, and leave fine detail to the lesson. Shorten text rather than hiding it in tabs or a scrolling box.
- **Respect the page's fixed height.** Controls should stay compact, because each line they add takes height from the view.
- **No constants or formulas in a tool's script.** Import reusable equations from `math/index.mjs`, and register UI callbacks with `OrbitSettingsPanel.registerPage`. Compose calculations in `<tool-name>-math.js`; add reusable equations in the appropriate scientific subsystem with tests and traceability. Practice pages retain their documented course conventions.
- **Store satellites as r and v.** Move them with the canonical propagation engine or `app/trajectory.mjs` for the current display contract, which follows the propagator setting; a slider that sets an angle sets where the satellite starts.
- **Write division with a slash.** Use `/`, never `÷`, on every page and in every document.

## Before You Finish

- Test through an HTTP server and on the hosted development site. Native imports are not supported reliably by file:// pages.
- Test at 1920x1080, 1536x730, 1366x768, 1366x650, 1100x800, 820x1180, 390x844, and 844x390.
- Use every control in every mode, and try restarting, zooming, and resizing while it plays.
- Check for console errors, sideways scrolling, cut-off text, and overlapping labels.
- Check displayed numbers against the calculations.
- Check that the page contains no identifying information, as required by the project contribution rules.

Declare each standalone engineering tool's supported model choices in `app/tool-capabilities.mjs` before deployment. The template has no selectable propagation model by default. A tool must not import course-specific problem solvers from `study/`; reuse canonical functions and retain scientifically valid assumptions.
