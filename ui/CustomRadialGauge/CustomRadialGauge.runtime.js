var TW = (typeof TW !== 'undefined') ? TW : {};
TW.Runtime = TW.Runtime || {};
TW.Runtime.Widgets = TW.Runtime.Widgets || {};

TW.Runtime.Widgets.CustomRadialGauge = function () {
    'use strict';

    // -----------------------------------------------------------------------
    // Internal state
    // -----------------------------------------------------------------------
    var me = this;
    var svgNS = 'http://www.w3.org/2000/svg';

    // Cached SVG element references — populated in afterRender
    var svgEl        = null;
    var needleEl     = null;
    var targetMarker = null;
    var actualText   = null;
    var targetText   = null;

    // Gauge geometry constants (relative to a 300×300 viewBox)
    var CX            = 150;
    var CY            = 150;
    var ARC_RADIUS    = 105;   // center-line radius of the arc band
    var ARC_THICKNESS = 16;
    var NEEDLE_LENGTH = 80;
    var NEEDLE_BASE   = 6;     // half-width of needle base
    var TICK_INNER    = ARC_RADIUS + ARC_THICKNESS / 2 + 4;
    var TICK_OUTER    = TICK_INNER + 10;
    var LABEL_RADIUS  = TICK_OUTER + 14;
    var MARKER_RADIUS = ARC_RADIUS + ARC_THICKNESS / 2 + 20; // triangle tip radius
    var SWEEP_DEG     = 240;   // total arc sweep, in degrees

    // Flat-modern palette for the needle, target marker, and center hub
    var NEEDLE_COLOR   = '#3a3f47';
    var TARGET_COLOR   = '#2f80ed';
    var HUB_FILL       = '#3a3f47';
    var HUB_RING       = '#ffffff';

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------

    /** Convert degrees (0=right, clockwise) to SVG-friendly radians */
    function toRad(deg) {
        return deg * Math.PI / 180;
    }

    /** Cartesian point on a circle */
    function polarPoint(cx, cy, r, angleDeg) {
        var a = toRad(angleDeg);
        return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
    }

    /**
     * Current gauge start/end angles, derived from the Rotation property.
     * Rotation is the compass direction (0-360°, 0 = right/3 o'clock,
     * clockwise) that the middle of the arc points toward. Default 270°
     * points the arc's peak straight up (classic speedometer look).
     */
    function getAngleRange() {
        var rotation = parseFloat(me.getProperty('Rotation'));
        if (isNaN(rotation)) rotation = 270;
        var half = SWEEP_DEG / 2;
        return { start: rotation - half, end: rotation + half };
    }

    /** Map a value within [min,max] to a gauge angle in degrees */
    function valueToAngle(val, min, max) {
        var range = getAngleRange();
        var ratio = (val - min) / (max - min);
        ratio = Math.max(0, Math.min(1, ratio));
        return range.start + ratio * SWEEP_DEG;
    }

    /**
     * Format a number using the ValueFormat suffix.
     * Supported formats: 'K' (thousands), 'M' (millions), '' (raw).
     */
    function formatValue(val, fmt) {
        if (fmt === undefined || fmt === null) fmt = '';
        fmt = fmt.toUpperCase().trim();
        if (fmt === 'K') {
            if (Math.abs(val) >= 1000) {
                var k = val / 1000;
                return (k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)) + 'K';
            }
            return val.toFixed(0);
        }
        if (fmt === 'M') {
            if (Math.abs(val) >= 1000000) {
                var m = val / 1000000;
                return (m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)) + 'M';
            }
            if (Math.abs(val) >= 1000) {
                var k2 = val / 1000;
                return (k2 % 1 === 0 ? k2.toFixed(0) : k2.toFixed(1)) + 'K';
            }
            return val.toFixed(0);
        }
        return val.toFixed(0);
    }

    /** Create and set attributes on an SVG element */
    function svgElem(tag, attrs) {
        var el = document.createElementNS(svgNS, tag);
        for (var k in attrs) {
            if (Object.prototype.hasOwnProperty.call(attrs, k)) {
                el.setAttribute(k, attrs[k]);
            }
        }
        return el;
    }

    /**
     * Build an SVG arc path between two angles.
     * Returns a <path> element (no fill, stroked).
     */
    function makeArcPath(cx, cy, r, startDeg, endDeg, color, strokeWidth, className) {
        var s = polarPoint(cx, cy, r, startDeg);
        var e = polarPoint(cx, cy, r, endDeg);
        var largeArc = (endDeg - startDeg > 180) ? 1 : 0;
        var d = [
            'M', s.x, s.y,
            'A', r, r, 0, largeArc, 1, e.x, e.y
        ].join(' ');
        var attrs = {
            d: d,
            fill: 'none',
            stroke: color,
            'stroke-width': strokeWidth,
            'stroke-linecap': 'butt'
        };
        if (className) attrs['class'] = className;
        return svgElem('path', attrs);
    }

    /**
     * Build the needle <polygon> pointing at angleDeg.
     * The needle is a thin triangle from center to tip.
     */
    function buildNeedlePoints(angleDeg) {
        var tip  = polarPoint(CX, CY, NEEDLE_LENGTH, angleDeg);
        var base = polarPoint(CX, CY, -10, angleDeg); // small tail
        var left  = polarPoint(CX, CY, NEEDLE_BASE, angleDeg - 90);
        var right = polarPoint(CX, CY, NEEDLE_BASE, angleDeg + 90);
        return [
            tip.x,  tip.y,
            left.x, left.y,
            base.x, base.y,
            right.x, right.y
        ].join(' ');
    }

    /**
     * Build the target marker (inward-pointing triangle) at the outer edge.
     * The triangle tip points toward the center.
     */
    function buildTargetMarkerPoints(angleDeg) {
        var tipR  = MARKER_RADIUS - 14;
        var baseR = MARKER_RADIUS + 2;
        var tip   = polarPoint(CX, CY, tipR, angleDeg);
        var left  = polarPoint(CX, CY, baseR, angleDeg - 5);
        var right = polarPoint(CX, CY, baseR, angleDeg + 5);
        return [
            tip.x, tip.y,
            left.x, left.y,
            right.x, right.y
        ].join(' ');
    }

    // -----------------------------------------------------------------------
    // Full SVG build (called once in afterRender)
    // -----------------------------------------------------------------------
    function buildGauge(container) {
        var min    = parseFloat(me.getProperty('MinValue'))   || 0;
        var max    = parseFloat(me.getProperty('MaxValue'))   || 8000;
        var z1     = parseFloat(me.getProperty('Zone1Limit')) || 2500;
        var z2     = parseFloat(me.getProperty('Zone2Limit')) || 4000;
        var c1     = me.getProperty('Zone1Color')  || '#ff3b30';
        var c2     = me.getProperty('Zone2Color')  || '#ffcc00';
        var c3     = me.getProperty('Zone3Color')  || '#34c759';
        var tc     = me.getProperty('TextColor')   || '#33383f';
        var fmt    = me.getProperty('ValueFormat') || 'K';
        var actual = parseFloat(me.getProperty('ActualValue'))  || 0;
        var target = parseFloat(me.getProperty('TargetValue'))  || 0;

        // Clamp zone boundaries within scale
        z1 = Math.min(Math.max(z1, min), max);
        z2 = Math.min(Math.max(z2, min), max);

        var range = getAngleRange();
        var angZ1 = valueToAngle(z1, min, max);
        var angZ2 = valueToAngle(z2, min, max);

        // ---- Root SVG --------------------------------------------------
        svgEl = svgElem('svg', {
            xmlns: svgNS,
            viewBox: '0 0 300 300',
            width: '100%',
            height: '100%',
            'class': 'crg-svg'
        });

        // ---- Background cap (round end at start/end of full arc) --------
        // Thin invisible arc to force correct bounding — not rendered
        var bgArc = makeArcPath(CX, CY, ARC_RADIUS, range.start, range.end, 'transparent', ARC_THICKNESS + 2);
        svgEl.appendChild(bgArc);

        // ---- Color zone arcs -------------------------------------------
        svgEl.appendChild(makeArcPath(CX, CY, ARC_RADIUS, range.start, angZ1,     c1, ARC_THICKNESS, 'crg-zone1'));
        svgEl.appendChild(makeArcPath(CX, CY, ARC_RADIUS, angZ1,       angZ2,     c2, ARC_THICKNESS, 'crg-zone2'));
        svgEl.appendChild(makeArcPath(CX, CY, ARC_RADIUS, angZ2,       range.end, c3, ARC_THICKNESS, 'crg-zone3'));

        // ---- Rounded caps at the two true ends of the arc (flat-modern polish) ----
        var capR = ARC_THICKNESS / 2;
        var startCap = polarPoint(CX, CY, ARC_RADIUS, range.start);
        var endCap   = polarPoint(CX, CY, ARC_RADIUS, range.end);
        svgEl.appendChild(svgElem('circle', { cx: startCap.x, cy: startCap.y, r: capR, fill: c1, 'class': 'crg-zone1-cap' }));
        svgEl.appendChild(svgElem('circle', { cx: endCap.x,   cy: endCap.y,   r: capR, fill: c3, 'class': 'crg-zone3-cap' }));

        // ---- Tick marks and labels ------------------------------------
        var numTicks = 8; // one per major interval (0,1K…8K for default)
        for (var i = 0; i <= numTicks; i++) {
            var tickVal = min + (max - min) * (i / numTicks);
            var tickAng = valueToAngle(tickVal, min, max);
            var p1 = polarPoint(CX, CY, TICK_INNER, tickAng);
            var p2 = polarPoint(CX, CY, TICK_OUTER, tickAng);

            var tickLine = svgElem('line', {
                x1: p1.x, y1: p1.y,
                x2: p2.x, y2: p2.y,
                stroke: tc,
                'stroke-width': 1.5,
                'stroke-linecap': 'round',
                'class': 'crg-tick-major'
            });
            svgEl.appendChild(tickLine);

            // Label
            var lp = polarPoint(CX, CY, LABEL_RADIUS, tickAng);
            var label = svgElem('text', {
                x: lp.x,
                y: lp.y,
                'text-anchor': 'middle',
                'dominant-baseline': 'middle',
                fill: tc,
                'font-size': '9',
                'font-family': 'Arial, sans-serif',
                'font-weight': '500',
                'class': 'crg-tick-label'
            });
            label.textContent = formatValue(tickVal, fmt);
            svgEl.appendChild(label);

            // Minor ticks (2 between each major tick)
            if (i < numTicks) {
                for (var j = 1; j <= 2; j++) {
                    var mVal = tickVal + (max - min) * (j / (numTicks * 3));
                    var mAng = valueToAngle(mVal, min, max);
                    var mp1  = polarPoint(CX, CY, TICK_INNER, mAng);
                    var mp2  = polarPoint(CX, CY, TICK_INNER + 5, mAng);
                    svgEl.appendChild(svgElem('line', {
                        x1: mp1.x, y1: mp1.y,
                        x2: mp2.x, y2: mp2.y,
                        stroke: tc,
                        'stroke-width': 0.8,
                        opacity: '0.6',
                        'class': 'crg-tick-minor'
                    }));
                }
            }
        }

        // ---- Target marker (outer triangle) ----------------------------
        var tAng = valueToAngle(target, min, max);
        targetMarker = svgElem('polygon', {
            points: buildTargetMarkerPoints(tAng),
            fill: TARGET_COLOR,
            'class': 'crg-target-marker'
        });
        svgEl.appendChild(targetMarker);

        // ---- Needle ----------------------------------------------------
        var nAng = valueToAngle(actual, min, max);
        needleEl = svgElem('polygon', {
            points: buildNeedlePoints(nAng),
            fill: NEEDLE_COLOR,
            'class': 'crg-needle'
        });
        svgEl.appendChild(needleEl);

        // Needle center hub — flat two-tone cap
        svgEl.appendChild(svgElem('circle', {
            cx: CX, cy: CY, r: 9,
            fill: HUB_RING,
            'class': 'crg-hub-ring'
        }));
        svgEl.appendChild(svgElem('circle', {
            cx: CX, cy: CY, r: 5.5,
            fill: HUB_FILL,
            'class': 'crg-hub-fill'
        }));

        // ---- Center text -----------------------------------------------
        // Actual value (large)
        actualText = svgElem('text', {
            x: CX,
            y: CY + 22,
            'text-anchor': 'middle',
            fill: tc,
            'font-size': '28',
            'font-family': 'Arial, sans-serif',
            'font-weight': 'bold',
            'class': 'crg-actual-value'
        });
        actualText.textContent = formatValue(actual, fmt);
        svgEl.appendChild(actualText);

        // "ACTUAL" sub-label
        var actualLabel = svgElem('text', {
            x: CX,
            y: CY + 40,
            'text-anchor': 'middle',
            fill: tc,
            'font-size': '9',
            'font-family': 'Arial, sans-serif',
            'font-weight': '600',
            'letter-spacing': '1',
            opacity: '0.75',
            'class': 'crg-actual-label'
        });
        actualLabel.textContent = 'ACTUAL';
        svgEl.appendChild(actualLabel);

        // "TARGET: xxx" sub-label
        targetText = svgElem('text', {
            x: CX,
            y: CY + 54,
            'text-anchor': 'middle',
            fill: tc,
            'font-size': '9',
            'font-family': 'Arial, sans-serif',
            'font-weight': '500',
            opacity: '0.85',
            'class': 'crg-target-text'
        });
        targetText.textContent = 'TARGET: ' + formatValue(target, fmt);
        svgEl.appendChild(targetText);

        container.appendChild(svgEl);
    }

    // -----------------------------------------------------------------------
    // Widget lifecycle — renderHtml
    // -----------------------------------------------------------------------
    this.renderHtml = function () {
        return '<div class="widget-content crg-container"></div>';
    };

    // -----------------------------------------------------------------------
    // Widget lifecycle — afterRender
    // -----------------------------------------------------------------------
    this.afterRender = function () {
        var container = document.getElementById(me.jqElementId);
        if (!container) return;
        buildGauge(container);
    };

    // -----------------------------------------------------------------------
    // Widget lifecycle — updateProperty
    // Called by ThingWorx runtime whenever a bound property changes.
    // We do surgical DOM updates instead of a full redraw.
    // -----------------------------------------------------------------------
    this.updateProperty = function (info) {
        // Persist the new value into widget state
        me.setProperty(info.TargetProperty, info.SinglePropertyValue);

        // Bail early if SVG hasn't been built yet
        if (!svgEl) return;

        var min    = parseFloat(me.getProperty('MinValue'))   || 0;
        var max    = parseFloat(me.getProperty('MaxValue'))   || 8000;
        var fmt    = me.getProperty('ValueFormat') || 'K';
        var actual = parseFloat(me.getProperty('ActualValue'));
        var target = parseFloat(me.getProperty('TargetValue'));

        if (isNaN(actual)) actual = 0;
        if (isNaN(target)) target = 0;

        switch (info.TargetProperty) {
            case 'ActualValue':
                // Update needle
                if (needleEl) {
                    var nAng = valueToAngle(actual, min, max);
                    needleEl.setAttribute('points', buildNeedlePoints(nAng));
                }
                // Update center actual text
                if (actualText) {
                    actualText.textContent = formatValue(actual, fmt);
                }
                break;

            case 'TargetValue':
                // Update target triangle marker
                if (targetMarker) {
                    var tAng = valueToAngle(target, min, max);
                    targetMarker.setAttribute('points', buildTargetMarkerPoints(tAng));
                }
                // Update target sub-text
                if (targetText) {
                    targetText.textContent = 'TARGET: ' + formatValue(target, fmt);
                }
                break;

            // For structural property changes (zones, colors, format)
            // a full redraw is simplest and correct
            case 'MinValue':
            case 'MaxValue':
            case 'Zone1Limit':
            case 'Zone2Limit':
            case 'Zone1Color':
            case 'Zone2Color':
            case 'Zone3Color':
            case 'TextColor':
            case 'ValueFormat':
            case 'Rotation': {
                var container = document.getElementById(me.jqElementId);
                if (!container) break;
                // Reset references
                svgEl = null; needleEl = null; targetMarker = null;
                actualText = null; targetText = null;
                // Clear and rebuild
                while (container.firstChild) {
                    container.removeChild(container.firstChild);
                }
                buildGauge(container);
                break;
            }

            default:
                break;
        }
    };

    // -----------------------------------------------------------------------
    // Widget lifecycle — resize
    // -----------------------------------------------------------------------
    this.resize = function (w, h) {
        // SVG uses viewBox + percentage dimensions — nothing extra needed
    };

    // -----------------------------------------------------------------------
    // Widget lifecycle — beforeDestroy
    // -----------------------------------------------------------------------
    this.beforeDestroy = function () {
        svgEl = null;
        needleEl = null;
        targetMarker = null;
        actualText = null;
        targetText = null;
    };
};
