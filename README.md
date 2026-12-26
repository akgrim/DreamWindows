# DreamWindows

A calm, living window for your screen or projector. Ten scenes drawn live by the graphics card, seen through a window you can dress with frames, curtains, glass effects and a companion on the sill.

**Scenes:** Moonlit Tide, Aurora Lake, Misty Pines, Above the Clouds, Winter Cabin, Midnight City, Blue Reef, Lantern Lake, Firefly Meadow, Stardust Dunes.

## Launch

Open `index.html` in a current version of Chrome, Edge, Firefox or Safari. There is nothing to install or build. Served over HTTP, it can also be installed as an app and works offline.

## Controls

- Click or tap the window to show the controls. They hide after 8 seconds.
- `←` / `→` change scene, `Esc` hides the controls, `Enter` shows them.
- Your choices are remembered in the browser.
- **Power saver** (Atmosphere tab) draws 30 frames a second instead of 60.

## How it works

| File | Purpose |
|---|---|
| `scenes.js` | The ten scenes, as GLSL shaders |
| `render.js` | WebGL 2 renderer, glass effects, frame, curtains, performance scaling |
| `app.js` | Controls, saved settings, sound, sleep timer |
| `style.css` | Interface styling |

- **Seamless loop:** one loop is 8 minutes. Every motion completes a whole number of cycles in that time, so the last frame matches the first.
- **Light on resources:** no images or video are downloaded. Detailed scenery is drawn once and reused, and a scene lowers its own resolution if the graphics card can't keep up.

## Known limitations

- Needs WebGL 2 with hardware acceleration.
- Scenes render at up to 1080p-equivalent detail and are scaled up on larger displays. The frame, curtains and glass use the display's full resolution, up to 4K.
- YouTube may refuse to play inside the window when the app is opened directly from disk.

GitHub: https://github.com/akgrim/DreamWindows

## Windows launcher artwork

The Windows icon is `branding/app.ico`. Keep the same artwork in launcher and installer builds.
In the Projects workspace, run `debug\build-launcher.cmd` to rebuild `DreamWindows.exe` and `debug\health-check.cmd` to check icon resources and the project. The builder tests the launch target before replacing the EXE.
