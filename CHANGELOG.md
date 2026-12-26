# Changelog — DreamWindows

All notable changes to **DreamWindows** are documented here using [Keep a Changelog](https://keepachangelog.com/) format.

## [Unreleased] - 2026-12-23

### Changed
- The Windows launcher uses the project artwork from `branding/app.ico`.

### Verified
- The launch target passed `--check`. All embedded icon sizes matched the ICO.

## [v2.0.0] - 2026-12-22
### Added
- Ten animated scenes drawn live with WebGL 2: Moonlit Tide, Aurora Lake, Misty Pines, Above the Clouds, Winter Cabin, Midnight City, Blue Reef, Lantern Lake, Firefly Meadow, Stardust Dunes.
- Seamless 8-minute loop for every scene and effect.
- Glass effects: rain, misted glass, frosted edges, soft glow, fireflies, drifting light.
- Frame finishes (Ebony, Walnut, White), Power saver, arrow-key scene switching, and remembered settings.
### Changed
- Rebuilt frames, curtains and companions so they are lit by the view outside.
- Redesigned the controls, with a live thumbnail for each scene.
- Each scene lowers its own render resolution when the graphics card can't keep up.
### Fixed
- The offline cache now replaces old versions instead of serving them forever.
### Removed
- The 15 still backgrounds (`a.png`, `b.png`, about 7 MB).
### Verified
- Loop: last and first frames differ by at most 2 of 255 brightness levels in all ten scenes, and by at most 1 in every glass effect.
- Opened from `DreamWindows.html` in headless Edge on Intel UHD Graphics: 39-60 fps at about 1080p, 31 fps with Power saver.
- Sleep and wake, saved settings, phone-size layout, and recovery after a graphics driver reset.
- `launch.py --check` passes.
- Not tested: YouTube playback, sound by ear, Firefox and Safari, installing as an app.

## [v1.0.0] - 2026-12-22
### Added
- First DreamWindows release (`0f67a67`).
