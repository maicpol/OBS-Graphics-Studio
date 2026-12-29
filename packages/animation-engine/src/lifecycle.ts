import type { AnimationLifecycleState, ElementAnimation } from '@ogs/shared';

export interface LifecycleTransition {
  state: AnimationLifecycleState;
  seq: number;
  enteredAt: number;
}

export type LifecycleListener = (elementId: string, transition: LifecycleTransition) => void;

interface ManagedItem {
  state: AnimationLifecycleState;
  seq: number;
  enteredAt: number;
  timer?: ReturnType<typeof setTimeout>;
  animation?: ElementAnimation;
}

/**
 * Deterministic 5-state animation lifecycle controller:
 * HIDDEN -> ENTERING -> VISIBLE -> EMPHASIZING -> EXITING -> HIDDEN
 *
 * Safely handles rapid SHOW/HIDE presses and interrupted transitions
 * by incrementing a monotonic sequence counter and clearing pending timers.
 * Exit animations ALWAYS complete before the state returns to HIDDEN
 * unless forceImmediate is explicitly requested.
 */
export class AnimationLifecycleController {
  private items = new Map<string, ManagedItem>();
  private listeners = new Set<LifecycleListener>();

  subscribe(listener: LifecycleListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getState(elementId: string): AnimationLifecycleState {
    return this.items.get(elementId)?.state ?? 'HIDDEN';
  }

  getSnapshot(elementId: string): LifecycleTransition {
    const item = this.items.get(elementId);
    if (!item) {
      return { state: 'HIDDEN', seq: 0, enteredAt: 0 };
    }
    return { state: item.state, seq: item.seq, enteredAt: item.enteredAt };
  }

  private clearTimer(item: ManagedItem): void {
    if (item.timer !== undefined) {
      clearTimeout(item.timer);
      item.timer = undefined;
    }
  }

  private emit(elementId: string, item: ManagedItem): void {
    const payload: LifecycleTransition = {
      state: item.state,
      seq: item.seq,
      enteredAt: item.enteredAt,
    };
    for (const listener of this.listeners) {
      listener(elementId, payload);
    }
  }

  private ensureItem(elementId: string): ManagedItem {
    let item = this.items.get(elementId);
    if (!item) {
      item = { state: 'HIDDEN', seq: 0, enteredAt: Date.now() };
      this.items.set(elementId, item);
    }
    return item;
  }

  /**
   * Triggers SHOW lifecycle:
   * 1. Cancels any pending exit/show timers.
   * 2. If entrance is enabled (preset !== 'none'), enters ENTERING then transitions to VISIBLE/EMPHASIZING.
   * 3. Otherwise moves directly to VISIBLE/EMPHASIZING.
   */
  triggerShow(elementId: string, animation: ElementAnimation, forceImmediate = false): LifecycleTransition {
    const item = this.ensureItem(elementId);
    this.clearTimer(item);
    item.animation = animation;
    item.seq += 1;
    const currentSeq = item.seq;

    const hasEntrance =
      !forceImmediate &&
      animation.entrance.enabled &&
      animation.entrance.preset !== 'none' &&
      animation.entrance.duration > 0;

    if (!hasEntrance) {
      const nextState: AnimationLifecycleState =
        animation.show.enabled && animation.show.preset !== 'none' && !animation.show.paused
          ? 'EMPHASIZING'
          : 'VISIBLE';
      item.state = nextState;
      item.enteredAt = Date.now();
      this.emit(elementId, item);
      return this.getSnapshot(elementId);
    }

    item.state = 'ENTERING';
    item.enteredAt = Date.now();
    this.emit(elementId, item);

    const speed = Math.max(0.1, animation.entrance.speed || 1);
    const totalMs = Math.max(
      16,
      (animation.entrance.delay + animation.entrance.duration / speed) * 1000
    );

    item.timer = setTimeout(() => {
      const latest = this.items.get(elementId);
      if (!latest || latest.seq !== currentSeq) return;
      latest.timer = undefined;
      latest.state = 'VISIBLE';
      latest.enteredAt = Date.now();
      this.emit(elementId, latest);

      const showCfg = latest.animation?.show;
      if (showCfg && showCfg.enabled && showCfg.preset !== 'none' && !showCfg.paused) {
        const showDelayMs = Math.max(0, showCfg.delay * 1000);
        if (showDelayMs === 0) {
          latest.state = 'EMPHASIZING';
          latest.enteredAt = Date.now();
          this.emit(elementId, latest);
        } else {
          latest.timer = setTimeout(() => {
            const afterDelay = this.items.get(elementId);
            if (!afterDelay || afterDelay.seq !== currentSeq) return;
            afterDelay.timer = undefined;
            afterDelay.state = 'EMPHASIZING';
            afterDelay.enteredAt = Date.now();
            this.emit(elementId, afterDelay);
          }, showDelayMs);
        }
      }
    }, totalMs);

    return this.getSnapshot(elementId);
  }

  /**
   * Triggers HIDE lifecycle:
   * 1. Stops any show/entrance timer immediately.
   * 2. If already HIDDEN, stays HIDDEN.
   * 3. If exit animation is enabled (preset !== 'none'), enters EXITING and waits until duration+delay complete before HIDDEN.
   */
  triggerHide(elementId: string, animation: ElementAnimation, forceImmediate = false): LifecycleTransition {
    const item = this.ensureItem(elementId);
    this.clearTimer(item);
    item.animation = animation;
    item.seq += 1;
    const currentSeq = item.seq;

    if (item.state === 'HIDDEN') {
      return this.getSnapshot(elementId);
    }

    const hasExit =
      !forceImmediate &&
      animation.exit.enabled &&
      animation.exit.preset !== 'none' &&
      animation.exit.duration > 0;

    if (!hasExit) {
      item.state = 'HIDDEN';
      item.enteredAt = Date.now();
      this.emit(elementId, item);
      return this.getSnapshot(elementId);
    }

    item.state = 'EXITING';
    item.enteredAt = Date.now();
    this.emit(elementId, item);

    const totalMs = Math.max(16, (animation.exit.delay + animation.exit.duration) * 1000);

    item.timer = setTimeout(() => {
      const latest = this.items.get(elementId);
      if (!latest || latest.seq !== currentSeq) return;
      latest.timer = undefined;
      latest.state = 'HIDDEN';
      latest.enteredAt = Date.now();
      this.emit(elementId, latest);
    }, totalMs);

    return this.getSnapshot(elementId);
  }

  /**
   * Allows a renderer to notify the FSM that an exit animation finished early/exactly on DOM event.
   */
  completeExit(elementId: string, seq: number): void {
    const item = this.items.get(elementId);
    if (!item || item.seq !== seq || item.state !== 'EXITING') return;
    this.clearTimer(item);
    item.state = 'HIDDEN';
    item.enteredAt = Date.now();
    this.emit(elementId, item);
  }

  dispose(elementId?: string): void {
    if (elementId) {
      const item = this.items.get(elementId);
      if (item) {
        this.clearTimer(item);
        this.items.delete(elementId);
      }
      return;
    }
    for (const item of this.items.values()) {
      this.clearTimer(item);
    }
    this.items.clear();
  }
}
