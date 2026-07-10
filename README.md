# CustomRadialGauge — ThingWorx Widget Extension

A custom radial gauge widget for ThingWorx 9.7+ with color zones, animated needle, and an external target marker. Built with pure vanilla JavaScript and SVG — no external libraries required.

---

## Features

- **240° radial arc** split into three configurable color zones (default: Red / Yellow / Green)
- **Needle** pointing to the current `ActualValue`
- **Target marker** — inward-pointing triangle on the outer edge at `TargetValue`
- **Center text** showing formatted actual value, "ACTUAL" label, and "TARGET: x" sub-label
- **Transparent background** — the Mashup background shows through perfectly
- **Surgical DOM updates** — needle and target marker update without a full redraw on every data change
- **Configurable text color** for readability on any Mashup background
- **ValueFormat suffix** — display large numbers as `5K`, `2.5M`, etc.

---

## File Structure

```
GaugeWithTarget/
├── metadata.xml
├── README.md
└── ui/
    └── CustomRadialGauge/
        ├── CustomRadialGauge.ide.js      # Widget definition & Composer preview
        ├── CustomRadialGauge.runtime.js  # Runtime rendering & data binding
        ├── CustomRadialGauge.ide.css     # Composer-only styles
        └── CustomRadialGauge.runtime.css # Runtime styles
```

---

## Widget Properties

| Property | Type | Default | Binding | Description |
|---|---|---|---|---|
| `ActualValue` | NUMBER | `0` | Target | Drives the needle position |
| `TargetValue` | NUMBER | `0` | Target | Drives the outer triangle marker |
| `MinValue` | NUMBER | `0` | — | Minimum scale value |
| `MaxValue` | NUMBER | `8000` | — | Maximum scale value |
| `Zone1Limit` | NUMBER | `2500` | — | Upper bound of Zone 1 (first color band) |
| `Zone2Limit` | NUMBER | `4000` | — | Upper bound of Zone 2; Zone 3 runs to `MaxValue` |
| `Zone1Color` | STRING | `#ff3b30` | — | Color for Zone 1 |
| `Zone2Color` | STRING | `#ffcc00` | — | Color for Zone 2 |
| `Zone3Color` | STRING | `#34c759` | — | Color for Zone 3 |
| `TextColor` | STRING | `#33383f` | — | Color for all text (labels, values, target) |
| `ValueFormat` | STRING | `K` | — | Suffix for value formatting (see table below) |
| `Rotation` | NUMBER | `270` | — | Compass direction (0-360°, 0 = right/3 o'clock, clockwise) the arc's peak points toward. `270` = classic speedometer look (peak up, gap at bottom) |

Widget width/height are managed by ThingWorx's built-in bounding-box (resize handles in Composer) — do not redeclare `Width`/`Height` as custom properties, as this collides with the reserved internal sizing mechanism and breaks rendering.

### ValueFormat Reference

| Value | Input | Displayed as |
|---|---|---|
| `K` | `5000` | `5K` |
| `K` | `1500` | `1.5K` |
| `M` | `2000000` | `2M` |
| `M` | `500000` | `500K` |
| *(empty)* | `5000` | `5000` |

---

## Packaging

Run the following PowerShell command from inside the `GaugeWithTarget/` directory:

```powershell
Compress-Archive -Path metadata.xml, ui -DestinationPath CustomRadialGauge-1.0.0.zip -Force
```

This produces `CustomRadialGauge-1.0.0.zip` ready for import.

---

## Installation

1. Log in to **ThingWorx Composer**.
2. Go to **Import/Export → Import Extension**.
3. Upload `CustomRadialGauge-1.0.0.zip`.
4. Click **Import**. ThingWorx registers the extension automatically.
5. Refresh the browser to see the widget in the panel.

---

## Usage in a Mashup

1. Open or create a Mashup.
2. Find **CustomRadialGauge** in the widget panel under the **Charts** category.
3. Drag it onto the canvas and resize to the desired dimensions.
4. In the **Properties** panel, configure zones, colors, scale, and format.
5. Bind a service data shape property to `ActualValue` and `TargetValue`.

### Typical Data Binding Flow

```
Thing Service → Mashup Data → ActualValue (binding target)
                            → TargetValue (binding target)
```

---

## Custom CSS Hooks (Mashup "Custom CSS" tab)

Every meaningful element in the rendered SVG carries a class name, so you can restyle the
gauge per-mashup from the Mashup editor's **Custom CSS** tab — no need to edit the extension
source or reimport anything. A plain class selector is enough to win: SVG presentation
attributes (like the `fill` this widget sets in code) always lose to any CSS rule, so
`!important` is not required.

| Class | Element | Notes |
|---|---|---|
| `.crg-zone1` / `.crg-zone2` / `.crg-zone3` | Color zone arc segments | Overrides `Zone1Color`/`Zone2Color`/`Zone3Color` visually |
| `.crg-zone1-cap` / `.crg-zone3-cap` | Rounded end caps at the two true ends of the arc | Keep in sync with the zone colors above |
| `.crg-tick-major` | Major tick lines (with labels) | |
| `.crg-tick-minor` | Minor tick lines (2 per interval) | |
| `.crg-tick-label` | Tick value text | |
| `.crg-needle` | The needle polygon | Default fill `#3a3f47`; has a drop-shadow via `.crg-needle` in `runtime.css` |
| `.crg-hub-ring` / `.crg-hub-fill` | Center pivot cap (outer ring / inner dot) | |
| `.crg-target-marker` | Target triangle marker | Default fill `#2f80ed` |
| `.crg-actual-value` | Large center "actual value" text | |
| `.crg-actual-label` | "ACTUAL" sub-label | |
| `.crg-target-text` | "TARGET: x" sub-label | |
| `.crg-svg` | Root `<svg>` element | |
| `.crg-container` | Outer widget container div | |

Example — override the needle and target marker colors per-mashup:

```css
.crg-needle        { fill: #e63946; }
.crg-target-marker { fill: #ffb703; }
.crg-hub-fill       { fill: #e63946; }
```

---

## Visual Layout

```
         ┌──────────────────────────────┐
         │   [8K]              [0]      │   ← tick labels (TextColor)
         │       ╔══════════════╗       │
         │      ║  RED │YLW│GRN ║      │   ← color zone arc (240°)
         │      ║              ◀║      │   ← target triangle marker
         │      ║       ╱       ║      │   ← needle
         │       ╚══════╪═══════╝       │
         │              ●               │   ← needle pivot cap
         │           5.5K               │   ← ActualValue (large, TextColor)
         │           ACTUAL             │   ← sub-label
         │         TARGET: 6K          │   ← target sub-label
         └──────────────────────────────┘
              (Transparent background)
```

---

## Technical Notes

- **SVG viewBox**: `0 0 300 300` with `width/height: 100%` — scales to any container size.
- **Gauge angles**: total sweep is fixed at 240°, centered on the `Rotation` property (0-360°, 0 = 3 o'clock, clockwise; default `270` = straight up).
- **Arc geometry**: center-line radius `105px`, thickness `16px`.
- **Update strategy**: `updateProperty` performs surgical SVG attribute updates for `ActualValue` and `TargetValue`. Structural property changes (zones, colors, format) trigger a full redraw.
- **No external dependencies**: pure browser APIs only — no D3, jQuery, or React.

---

## Compatibility

| ThingWorx Version | Status |
|---|---|
| 9.7.x | Tested target |
| 9.x (≥ 9.0) | Compatible |
| 8.x | Not supported |

---

## Version History

| Version | Date | Notes |
|---|---|---|
| 1.0.0 | 2026-03-08 | Initial release |
