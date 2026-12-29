import type { EntranceAnimationConfig, ExitAnimationConfig, ShowAnimationConfig } from '@ogs/shared';
export interface CompiledKeyframeAnimation {
    keyframes: Keyframe[];
    options: KeyframeAnimationOptions;
}
export declare function compileEntranceAnimation(cfg: EntranceAnimationConfig): CompiledKeyframeAnimation;
export declare function compileShowAnimation(cfg: ShowAnimationConfig): CompiledKeyframeAnimation;
export declare function compileExitAnimation(cfg: ExitAnimationConfig): CompiledKeyframeAnimation;
//# sourceMappingURL=presets.d.ts.map