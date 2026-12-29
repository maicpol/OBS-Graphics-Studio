import type { ElementAnimation, ElementStyle, EntrancePreset, ExitPreset, ShowPreset, EasingOption } from './types.js';
export declare const ENTRANCE_PRESETS: Array<{
    value: EntrancePreset;
    label: string;
    group: string;
}>;
export declare const SHOW_PRESETS: Array<{
    value: ShowPreset;
    label: string;
    group: string;
}>;
export declare const EXIT_PRESETS: Array<{
    value: ExitPreset;
    label: string;
    group: string;
}>;
export declare const EASING_OPTIONS: Array<{
    value: EasingOption;
    label: string;
}>;
export declare function createDefaultAnimation(overrides?: Partial<ElementAnimation>): ElementAnimation;
export declare function createDefaultStyle(overrides?: Partial<ElementStyle>): ElementStyle;
//# sourceMappingURL=animations.d.ts.map