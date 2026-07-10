var TW = (typeof TW !== 'undefined') ? TW : {};
TW.IDE = TW.IDE || {};
TW.IDE.Widgets = TW.IDE.Widgets || {};

TW.IDE.Widgets.CustomRadialGauge = function () {

    this.widgetProperties = function () {
        return {
            name        : 'CustomRadialGauge',
            description : 'Radial gauge with color zones, needle, and target marker.',
            category    : ['Common'],
            supportsAutoResize: true,
            properties  : {
                ActualValue : { defaultValue: 0,         isBindingTarget: true,  baseType: 'NUMBER' },
                TargetValue : { defaultValue: 0,         isBindingTarget: true,  baseType: 'NUMBER' },
                MinValue    : { defaultValue: 0,                                 baseType: 'NUMBER' },
                MaxValue    : { defaultValue: 8000,                              baseType: 'NUMBER' },
                Zone1Limit  : { defaultValue: 2500,                              baseType: 'NUMBER' },
                Zone2Limit  : { defaultValue: 4000,                              baseType: 'NUMBER' },
                Zone1Color  : { defaultValue: '#ff3b30',                         baseType: 'STRING' },
                Zone2Color  : { defaultValue: '#ffcc00',                         baseType: 'STRING' },
                Zone3Color  : { defaultValue: '#34c759',                         baseType: 'STRING' },
                TextColor   : { defaultValue: '#33383f',                         baseType: 'STRING' },
                ValueFormat : { defaultValue: 'K',                               baseType: 'STRING' },
                Rotation    : { defaultValue: 270,                               baseType: 'NUMBER' }
            }
        };
    };

    this.widgetEvents   = function () { return {}; };
    this.widgetServices = function () { return {}; };

    this.renderHtml = function () {
        return '<div class="widget-content crg-ide-container"></div>';
    };

    this.afterRender    = function () {};

    this.updateProperty = function (info) {
        this.setProperty(info.TargetProperty, info.SinglePropertyValue);
    };
};
