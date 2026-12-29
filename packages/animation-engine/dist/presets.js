function tracksToKeyframes(tracks, durationSec) {
    if (!tracks || tracks.length === 0 || durationSec <= 0)
        return null;
    const times = new Set([0, durationSec]);
    for (const t of tracks) {
        for (const kf of t.keyframes) {
            times.add(Math.max(0, Math.min(durationSec, kf.time)));
        }
    }
    const sorted = Array.from(times).sort((a, b) => a - b);
    return sorted.map((time) => {
        const offset = time / durationSec;
        const frame = { offset };
        const transforms = [];
        let blurVal = null;
        for (const track of tracks) {
            const match = findNearestOrInterpolated(track, time);
            if (match === undefined)
                continue;
            if (track.property === 'opacity')
                frame.opacity = Number(match);
            else if (track.property === 'x')
                transforms.push(`translateX(${Number(match)}px)`);
            else if (track.property === 'y')
                transforms.push(`translateY(${Number(match)}px)`);
            else if (track.property === 'scaleX')
                transforms.push(`scaleX(${Number(match)})`);
            else if (track.property === 'scaleY')
                transforms.push(`scaleY(${Number(match)})`);
            else if (track.property === 'rotation')
                transforms.push(`rotate(${Number(match)}deg)`);
            else if (track.property === 'blur')
                blurVal = Number(match);
            else if (track.property === 'fill')
                frame.backgroundColor = String(match);
            else if (track.property === 'borderRadius')
                frame.borderRadius = `${Number(match)}px`;
        }
        if (transforms.length > 0)
            frame.transform = transforms.join(' ');
        if (blurVal !== null)
            frame.filter = `blur(${blurVal}px)`;
        return frame;
    });
}
function findNearestOrInterpolated(track, time) {
    if (track.keyframes.length === 0)
        return undefined;
    const kfs = [...track.keyframes].sort((a, b) => a.time - b.time);
    if (time <= kfs[0].time)
        return kfs[0].value;
    if (time >= kfs[kfs.length - 1].time)
        return kfs[kfs.length - 1].value;
    for (let i = 0; i < kfs.length - 1; i++) {
        const a = kfs[i];
        const b = kfs[i + 1];
        if (time >= a.time && time <= b.time) {
            if (typeof a.value === 'number' && typeof b.value === 'number') {
                const span = b.time - a.time || 1;
                const t = (time - a.time) / span;
                return a.value + (b.value - a.value) * t;
            }
            return tValue(time, a.time, b.time, a.value, b.value);
        }
    }
    return kfs[0].value;
}
function tValue(time, ta, tb, va, vb) {
    return time - ta < tb - time ? va : vb;
}
export function compileEntranceAnimation(cfg) {
    const speed = Math.max(0.1, cfg.speed || 1);
    const durationMs = Math.max(50, (cfg.duration / speed) * 1000);
    const delayMs = Math.max(0, cfg.delay * 1000);
    const d = cfg.distance || 120;
    const o0 = cfg.startOpacity ?? 0;
    const s0 = cfg.startScale ?? 0.96;
    const r0 = cfg.startRotation ?? 0;
    if (cfg.preset === 'custom' && cfg.keyframes.length > 0) {
        const custom = tracksToKeyframes(cfg.keyframes, cfg.duration);
        if (custom) {
            return {
                keyframes: custom,
                options: { duration: durationMs, delay: delayMs, easing: cfg.easing, fill: 'both' },
            };
        }
    }
    let keyframes;
    switch (cfg.preset) {
        case 'none':
            keyframes = [{ opacity: 1 }, { opacity: 1 }];
            break;
        case 'fadeIn':
            keyframes = [{ opacity: o0 }, { opacity: 1 }];
            break;
        case 'slideInLeft':
            keyframes = [
                { opacity: o0, transform: `translate3d(-${d}px, 0, 0) scale(${s0}) rotate(${r0}deg)` },
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' },
            ];
            break;
        case 'slideInRight':
            keyframes = [
                { opacity: o0, transform: `translate3d(${d}px, 0, 0) scale(${s0}) rotate(${r0}deg)` },
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' },
            ];
            break;
        case 'slideInTop':
            keyframes = [
                { opacity: o0, transform: `translate3d(0, -${d}px, 0) scale(${s0}) rotate(${r0}deg)` },
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' },
            ];
            break;
        case 'slideInBottom':
            keyframes = [
                { opacity: o0, transform: `translate3d(0, ${d}px, 0) scale(${s0}) rotate(${r0}deg)` },
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' },
            ];
            break;
        case 'zoomIn':
            keyframes = [
                { opacity: o0, transform: `scale(${Math.min(0.4, s0)})` },
                { opacity: 1, transform: 'scale(1)' },
            ];
            break;
        case 'scaleUp':
            keyframes = [
                { opacity: o0, transform: `scale(${s0})` },
                { opacity: 1, transform: 'scale(1)' },
            ];
            break;
        case 'scaleDown':
            keyframes = [
                { opacity: o0, transform: `scale(${Math.max(1.25, 1 + (1 - s0))})` },
                { opacity: 1, transform: 'scale(1)' },
            ];
            break;
        case 'rotateIn':
            keyframes = [
                { opacity: o0, transform: `rotate(${r0 || -18}deg) scale(${s0})` },
                { opacity: 1, transform: 'rotate(0deg) scale(1)' },
            ];
            break;
        case 'flipIn':
            keyframes = [
                { opacity: o0, transform: 'perspective(900px) rotateX(-70deg) scale(0.95)' },
                { opacity: 1, transform: 'perspective(900px) rotateX(0deg) scale(1)' },
            ];
            break;
        case 'bounceIn':
            keyframes = [
                { opacity: 0, transform: 'scale(0.65)', offset: 0 },
                { opacity: 1, transform: 'scale(1.06)', offset: 0.6 },
                { opacity: 1, transform: 'scale(0.98)', offset: 0.8 },
                { opacity: 1, transform: 'scale(1)', offset: 1 },
            ];
            break;
        case 'elasticIn':
            keyframes = [
                { opacity: 0, transform: 'scale(0.55) translateY(16px)', offset: 0 },
                { opacity: 1, transform: 'scale(1.08) translateY(-4px)', offset: 0.55 },
                { opacity: 1, transform: 'scale(0.96) translateY(2px)', offset: 0.78 },
                { opacity: 1, transform: 'scale(1) translateY(0)', offset: 1 },
            ];
            break;
        case 'blurIn':
            keyframes = [
                { opacity: o0, filter: 'blur(18px)', transform: `scale(${s0})` },
                { opacity: 1, filter: 'blur(0px)', transform: 'scale(1)' },
            ];
            break;
        case 'wipeLeft':
            keyframes = [
                { opacity: 1, clipPath: 'inset(0 100% 0 0)' },
                { opacity: 1, clipPath: 'inset(0 0% 0 0)' },
            ];
            break;
        case 'wipeRight':
            keyframes = [
                { opacity: 1, clipPath: 'inset(0 0 0 100%)' },
                { opacity: 1, clipPath: 'inset(0 0 0 0%)' },
            ];
            break;
        case 'wipeUp':
            keyframes = [
                { opacity: 1, clipPath: 'inset(100% 0 0 0)' },
                { opacity: 1, clipPath: 'inset(0% 0 0 0)' },
            ];
            break;
        case 'wipeDown':
            keyframes = [
                { opacity: 1, clipPath: 'inset(0 0 100% 0)' },
                { opacity: 1, clipPath: 'inset(0 0 0% 0)' },
            ];
            break;
        case 'reveal':
        case 'maskReveal':
            keyframes = [
                { opacity: 0.2, clipPath: 'inset(0 50% 0 50%)' },
                { opacity: 1, clipPath: 'inset(0 0% 0 0%)' },
            ];
            break;
        case 'typewriter':
        case 'letterByLetter':
        case 'wordByWord':
            keyframes = [
                { opacity: 1, clipPath: 'inset(0 100% 0 0)' },
                { opacity: 1, clipPath: 'inset(0 0% 0 0)' },
            ];
            break;
        default:
            keyframes = [{ opacity: o0 }, { opacity: 1 }];
    }
    return {
        keyframes,
        options: {
            duration: cfg.preset === 'none' ? 1 : durationMs,
            delay: cfg.preset === 'none' ? 0 : delayMs,
            easing: cfg.easing,
            fill: 'both',
        },
    };
}
export function compileShowAnimation(cfg) {
    const durationMs = Math.max(200, cfg.duration * 1000);
    const intensity = Math.max(0.1, Math.min(2.0, cfg.intensity || 0.5));
    const iterations = cfg.loopMode === 'once' ? 1 : cfg.loopMode === 'count' ? Math.max(1, cfg.repeatCount) : Infinity;
    if (cfg.preset === 'custom' && cfg.keyframes.length > 0) {
        const custom = tracksToKeyframes(cfg.keyframes, cfg.duration);
        if (custom) {
            return {
                keyframes: custom,
                options: {
                    duration: durationMs,
                    easing: cfg.easing,
                    iterations,
                    direction: cfg.reverse ? 'alternate-reverse' : 'normal',
                    fill: 'both',
                },
            };
        }
    }
    let keyframes;
    switch (cfg.preset) {
        case 'none':
            keyframes = [{ opacity: 1 }, { opacity: 1 }];
            break;
        case 'pulse':
            keyframes = [
                { opacity: 1 },
                { opacity: Math.max(0.4, 1 - 0.25 * intensity) },
                { opacity: 1 },
            ];
            break;
        case 'glow':
            keyframes = [
                { filter: 'drop-shadow(0 0 0px rgba(96,165,250,0))' },
                { filter: `drop-shadow(0 0 ${Math.round(20 * intensity)}px rgba(96,165,250,0.85))` },
                { filter: 'drop-shadow(0 0 0px rgba(96,165,250,0))' },
            ];
            break;
        case 'floating':
            keyframes = [
                { transform: 'translate3d(0, 0, 0)' },
                { transform: `translate3d(0, -${Math.round(10 * intensity)}px, 0)` },
                { transform: 'translate3d(0, 0, 0)' },
            ];
            break;
        case 'gentleBounce':
            keyframes = [
                { transform: 'translate3d(0, 0, 0)' },
                { transform: `translate3d(0, -${Math.round(8 * intensity)}px, 0)` },
                { transform: 'translate3d(0, 0, 0)' },
                { transform: `translate3d(0, -${Math.round(3 * intensity)}px, 0)` },
                { transform: 'translate3d(0, 0, 0)' },
            ];
            break;
        case 'breathing':
            keyframes = [
                { transform: 'scale(1)' },
                { transform: `scale(${1 + 0.025 * intensity})` },
                { transform: 'scale(1)' },
            ];
            break;
        case 'shimmer':
        case 'lightSweep':
            keyframes = [
                { filter: 'brightness(1)' },
                { filter: `brightness(${1 + 0.22 * intensity})` },
                { filter: 'brightness(1)' },
            ];
            break;
        case 'colorShift':
            keyframes = [
                { filter: 'hue-rotate(0deg)' },
                { filter: `hue-rotate(${Math.round(35 * intensity)}deg)` },
                { filter: 'hue-rotate(0deg)' },
            ];
            break;
        case 'scalePulse':
            keyframes = [
                { transform: 'scale(1)' },
                { transform: `scale(${1 + 0.06 * intensity})` },
                { transform: 'scale(1)' },
            ];
            break;
        case 'rotation':
            keyframes = [
                { transform: 'rotate(0deg)' },
                { transform: `rotate(${Math.round(4 * intensity)}deg)` },
                { transform: `rotate(-${Math.round(4 * intensity)}deg)` },
                { transform: 'rotate(0deg)' },
            ];
            break;
        case 'shake':
            keyframes = [
                { transform: 'translateX(0)' },
                { transform: `translateX(-${Math.round(6 * intensity)}px)` },
                { transform: `translateX(${Math.round(6 * intensity)}px)` },
                { transform: `translateX(-${Math.round(4 * intensity)}px)` },
                { transform: 'translateX(0)' },
            ];
            break;
        case 'wave':
            keyframes = [
                { transform: 'translateY(0) rotate(0deg)' },
                { transform: `translateY(-${Math.round(6 * intensity)}px) rotate(${1.5 * intensity}deg)` },
                { transform: `translateY(${Math.round(3 * intensity)}px) rotate(-${1.5 * intensity}deg)` },
                { transform: 'translateY(0) rotate(0deg)' },
            ];
            break;
        case 'textHighlight':
        case 'underlineReveal':
            keyframes = [
                { filter: 'brightness(1) saturate(1)' },
                { filter: `brightness(${1 + 0.18 * intensity}) saturate(${1 + 0.3 * intensity})` },
                { filter: 'brightness(1) saturate(1)' },
            ];
            break;
        default:
            keyframes = [{ opacity: 1 }, { opacity: 1 }];
    }
    return {
        keyframes,
        options: {
            duration: cfg.preset === 'none' ? 1000 : durationMs,
            easing: cfg.easing,
            iterations: cfg.preset === 'none' ? 1 : iterations,
            direction: cfg.reverse ? 'alternate-reverse' : 'normal',
            fill: 'both',
        },
    };
}
export function compileExitAnimation(cfg) {
    const durationMs = Math.max(50, cfg.duration * 1000);
    const delayMs = Math.max(0, cfg.delay * 1000);
    const d = cfg.distance || 120;
    const o1 = cfg.endOpacity ?? 0;
    const s1 = cfg.endScale ?? 0.96;
    const r1 = cfg.endRotation ?? 0;
    if (cfg.preset === 'custom' && cfg.keyframes.length > 0) {
        const custom = tracksToKeyframes(cfg.keyframes, cfg.duration);
        if (custom) {
            return {
                keyframes: custom,
                options: { duration: durationMs, delay: delayMs, easing: cfg.easing, fill: 'forwards' },
            };
        }
    }
    let keyframes;
    switch (cfg.preset) {
        case 'none':
            keyframes = [{ opacity: 1 }, { opacity: 0 }];
            break;
        case 'fadeOut':
        case 'dissolve':
            keyframes = [{ opacity: 1 }, { opacity: o1 }];
            break;
        case 'slideOutLeft':
            keyframes = [
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' },
                { opacity: o1, transform: `translate3d(-${d}px, 0, 0) scale(${s1}) rotate(${r1}deg)` },
            ];
            break;
        case 'slideOutRight':
            keyframes = [
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' },
                { opacity: o1, transform: `translate3d(${d}px, 0, 0) scale(${s1}) rotate(${r1}deg)` },
            ];
            break;
        case 'slideOutTop':
            keyframes = [
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' },
                { opacity: o1, transform: `translate3d(0, -${d}px, 0) scale(${s1}) rotate(${r1}deg)` },
            ];
            break;
        case 'slideOutBottom':
            keyframes = [
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' },
                { opacity: o1, transform: `translate3d(0, ${d}px, 0) scale(${s1}) rotate(${r1}deg)` },
            ];
            break;
        case 'zoomOut':
            keyframes = [
                { opacity: 1, transform: 'scale(1)' },
                { opacity: o1, transform: `scale(${Math.min(0.4, s1)})` },
            ];
            break;
        case 'scaleDown':
        case 'collapse':
            keyframes = [
                { opacity: 1, transform: 'scale(1)' },
                { opacity: o1, transform: `scale(${s1}, ${cfg.preset === 'collapse' ? 0.05 : s1})` },
            ];
            break;
        case 'rotateOut':
            keyframes = [
                { opacity: 1, transform: 'rotate(0deg) scale(1)' },
                { opacity: o1, transform: `rotate(${r1 || 18}deg) scale(${s1})` },
            ];
            break;
        case 'flipOut':
            keyframes = [
                { opacity: 1, transform: 'perspective(900px) rotateX(0deg)' },
                { opacity: o1, transform: 'perspective(900px) rotateX(70deg)' },
            ];
            break;
        case 'blurOut':
            keyframes = [
                { opacity: 1, filter: 'blur(0px)', transform: 'scale(1)' },
                { opacity: o1, filter: 'blur(18px)', transform: `scale(${s1})` },
            ];
            break;
        case 'wipeOut':
            keyframes = [
                { opacity: 1, clipPath: 'inset(0 0% 0 0)' },
                { opacity: o1, clipPath: 'inset(0 100% 0 0)' },
            ];
            break;
        default:
            keyframes = [{ opacity: 1 }, { opacity: o1 }];
    }
    return {
        keyframes,
        options: {
            duration: cfg.preset === 'none' ? 1 : durationMs,
            delay: cfg.preset === 'none' ? 0 : delayMs,
            easing: cfg.easing,
            fill: 'forwards',
        },
    };
}
//# sourceMappingURL=presets.js.map