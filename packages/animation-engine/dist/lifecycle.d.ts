import type { AnimationLifecycleState, ElementAnimation } from '@ogs/shared';
export interface LifecycleTransition {
    state: AnimationLifecycleState;
    seq: number;
    enteredAt: number;
}
export type LifecycleListener = (elementId: string, transition: LifecycleTransition) => void;
/**
 * Deterministic 5-state animation lifecycle controller:
 * HIDDEN -> ENTERING -> VISIBLE -> EMPHASIZING -> EXITING -> HIDDEN
 *
 * Safely handles rapid SHOW/HIDE presses and interrupted transitions
 * by incrementing a monotonic sequence counter and clearing pending timers.
 * Exit animations ALWAYS complete before the state returns to HIDDEN
 * unless forceImmediate is explicitly requested.
 */
export declare class AnimationLifecycleController {
    private items;
    private listeners;
    subscribe(listener: LifecycleListener): () => void;
    getState(elementId: string): AnimationLifecycleState;
    getSnapshot(elementId: string): LifecycleTransition;
    private clearTimer;
    private emit;
    private ensureItem;
    /**
     * Triggers SHOW lifecycle:
     * 1. Cancels any pending exit/show timers.
     * 2. If entrance is enabled (preset !== 'none'), enters ENTERING then transitions to VISIBLE/EMPHASIZING.
     * 3. Otherwise moves directly to VISIBLE/EMPHASIZING.
     */
    triggerShow(elementId: string, animation: ElementAnimation, forceImmediate?: boolean): LifecycleTransition;
    /**
     * Triggers HIDE lifecycle:
     * 1. Stops any show/entrance timer immediately.
     * 2. If already HIDDEN, stays HIDDEN.
     * 3. If exit animation is enabled (preset !== 'none'), enters EXITING and waits until duration+delay complete before HIDDEN.
     */
    triggerHide(elementId: string, animation: ElementAnimation, forceImmediate?: boolean): LifecycleTransition;
    /**
     * Allows a renderer to notify the FSM that an exit animation finished early/exactly on DOM event.
     */
    completeExit(elementId: string, seq: number): void;
    dispose(elementId?: string): void;
}
//# sourceMappingURL=lifecycle.d.ts.map