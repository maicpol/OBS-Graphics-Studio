export function sampleTrackAtTime(track, timeSec) {
    if (!track.keyframes.length)
        return null;
    const sorted = [...track.keyframes].sort((a, b) => a.time - b.time);
    if (timeSec <= sorted[0].time)
        return sorted[0].value;
    if (timeSec >= sorted[sorted.length - 1].time)
        return sorted[sorted.length - 1].value;
    for (let i = 0; i < sorted.length - 1; i++) {
        const a = sorted[i];
        const b = sorted[i + 1];
        if (timeSec >= a.time && timeSec <= b.time) {
            const span = b.time - a.time;
            if (span <= 0)
                return b.value;
            const t = (timeSec - a.time) / span;
            if (typeof a.value === 'number' && typeof b.value === 'number') {
                const eased = applySimpleEasing(t, a.easing);
                return a.value + (b.value - a.value) * eased;
            }
            return t < 0.5 ? a.value : b.value;
        }
    }
    return sorted[sorted.length - 1].value;
}
function applySimpleEasing(t, easing) {
    switch (easing) {
        case 'ease-in':
            return t * t;
        case 'ease-out':
        case 'cubic-bezier(0.22, 1, 0.36, 1)':
        case 'cubic-bezier(0.16, 1, 0.3, 1)':
            return 1 - (1 - t) * (1 - t);
        case 'ease-in-out':
        case 'ease':
            return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        case 'cubic-bezier(0.34, 1.56, 0.64, 1)': {
            const c1 = 1.70158;
            const c3 = c1 + 1;
            return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        }
        default:
            return t;
    }
}
export function createKeyframe(property, time, value, easing = 'ease-in-out') {
    return {
        id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        property,
        time: Math.max(0, Number(time.toFixed(2))),
        value,
        easing,
    };
}
//# sourceMappingURL=timeline.js.map