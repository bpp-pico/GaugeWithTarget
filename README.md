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
| `TextColor` | STRING | `#FFFFFF` | — | Color for all text (labels, values, target) |
| `ValueFormat` | STRING | `K` | — | Suffix for value formatting (see table below) |
| `Width` | NUMBER | `300` | — | Widget width in pixels |
| `Height` | NUMBER | `300` | — | Widget height in pixels |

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
- **Gauge angles**: `START_DEG = -120°`, `END_DEG = +120°` (0° = 3 o'clock, clockwise). Total sweep = 240°.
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
