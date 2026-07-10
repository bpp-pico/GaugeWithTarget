# Handoff: Fix CustomRadialGauge ThingWorx Widget (Import/Composer Issue)

## Repo
https://github.com/bpp-pico/GaugeWithTarget

## Summary
The `CustomRadialGauge` ThingWorx widget extension does not register correctly
in Composer. Root cause identified: a namespace casing typo in the IDE-side
JS file. There is also a packaging step that must be followed carefully when
zipping the extension for import.

## Bug #1 (primary, confirmed) — Wrong namespace casing in ide.js
File: `ui/CustomRadialGauge/CustomRadialGauge.ide.js`

Current (incorrect):
```js
var TW = (typeof TW !== 'undefined') ? TW : {};
TW.ide = TW.ide || {};
TW.ide.Widgets = TW.ide.Widgets || {};
TW.ide.Widgets.CustomRadialGauge = function () { ... };
```

Problem: ThingWorx Composer's actual global namespace is `TW.IDE.Widgets`
(capital IDE), not `TW.ide.Widgets` (lowercase). JavaScript is case-sensitive,
so this code silently creates an unused `TW.ide` object instead of
registering with the real Composer widget registry. As a result the widget
definition is invisible to Composer.

Confirmation: `CustomRadialGauge.runtime.js` already uses the correct casing
(`TW.Runtime.Widgets`), so this is an inconsistency/typo isolated to the
`.ide.js` file only.

Fix required:
```js
var TW = (typeof TW !== 'undefined') ? TW : {};
TW.IDE = TW.IDE || {};
TW.IDE.Widgets = TW.IDE.Widgets || {};
TW.IDE.Widgets.CustomRadialGauge = function () { ... };
```
Replace every occurrence of `TW.ide` with `TW.IDE` in this file. Do not touch
`CustomRadialGauge.runtime.js` — its `TW.Runtime.Widgets` casing is already correct.

## Item #2 (packaging — verify, not a code bug)
Per `README.md`, the extension zip must be built by running this command
**from inside** the `GaugeWithTarget/` directory:
```powershell
Compress-Archive -Path metadata.xml, ui -DestinationPath CustomRadialGauge-1.0.0.zip -Force
```
If run from the parent folder instead, the zip will contain an extra wrapping
`GaugeWithTarget/` folder, and `metadata.xml` will not be at the zip root —
this causes ThingWorx import to fail. Please double-check the zip contents
after packaging: `metadata.xml` and `ui/` must be at the top level of the archive.

## What to do
1. Fix the `TW.ide` → `TW.IDE` casing bug in `CustomRadialGauge.ide.js`.
2. Re-zip following the exact packaging command above, run from the correct directory.
3. Verify the resulting zip has `metadata.xml` at the root (not nested inside another folder).
4. (Optional sanity check) Confirm `metadata.xml`'s `<Widget name="CustomRadialGauge">`
   and the JS registrations (`TW.IDE.Widgets.CustomRadialGauge`,
   `TW.Runtime.Widgets.CustomRadialGauge`) all use the exact same widget name string.

## Not yet verified (server-side, needs the user to check on their own ThingWorx instance)
- `platform-settings.json` → `ExtensionPackageImportPolicy`: `importEnabled`,
  `allowJavascriptResources`, `allowCSSResources`, `allowJSONResources` must be
  `true` during import, or the extension upload will be blocked regardless of
  code correctness. This is environment-side config, not part of this repo.
