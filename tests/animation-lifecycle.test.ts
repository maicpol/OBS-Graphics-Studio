import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  AnimationLifecycleController,
  compileEntranceAnimation,
  compileExitAnimation,
  compileShowAnimation,
} from '@ogs/animation-engine';
import { createDefaultAnimation } from '@ogs/shared';

describe('AnimationLifecycleController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('transitions HIDDEN -> ENTERING -> VISIBLE -> EMPHASIZING -> EXITING -> HIDDEN', () => {
    const fsm = new AnimationLifecycleController();
    const states: string[] = [];
    fsm.subscribe((_id, tr) => states.push(tr.state));

    const anim = createDefaultAnimation({
      entrance: { enabled: true, preset: 'slideInLeft', duration: 0.5, delay: 0 } as any,
      show: { enabled: true, preset: 'breathing', duration: 2, delay: 0.2 } as any,
      exit: { enabled: true, preset: 'slideOutLeft', duration: 0.4, delay: 0 } as any,
    });

    fsm.triggerShow('el-1', anim);
    expect(fsm.getState('el-1')).toBe('ENTERING');

    vi.advanceTimersByTime(510);
    expect(fsm.getState('el-1')).toBe('VISIBLE');

    vi.advanceTimersByTime(210);
    expect(fsm.getState('el-1')).toBe('EMPHASIZING');

    // Trigger HIDE: must NOT jump straight to HIDDEN while exit anim is enabled
    fsm.triggerHide('el-1', anim);
    expect(fsm.getState('el-1')).toBe('EXITING');

    vi.advanceTimersByTime(200);
    expect(fsm.getState('el-1')).toBe('EXITING');

    vi.advanceTimersByTime(250);
    expect(fsm.getState('el-1')).toBe('HIDDEN');

    expect(states).toEqual(['ENTERING', 'VISIBLE', 'EMPHASIZING', 'EXITING', 'HIDDEN']);
    fsm.dispose();
  });

  it('handles rapid repeated SHOW/HIDE presses without stale timer overrides', () => {
    const fsm = new AnimationLifecycleController();
    const anim = createDefaultAnimation({
      entrance: { enabled: true, preset: 'fadeIn', duration: 0.6, delay: 0 } as any,
      show: { enabled: false, preset: 'none', duration: 1, delay: 0 } as any,
      exit: { enabled: true, preset: 'fadeOut', duration: 0.5, delay: 0 } as any,
    });

    fsm.triggerShow('el-rapid', anim);
    vi.advanceTimersByTime(100);
    fsm.triggerHide('el-rapid', anim);
    vi.advanceTimersByTime(100);
    // Interrupt exit with SHOW again
    fsm.triggerShow('el-rapid', anim);
    vi.advanceTimersByTime(650);

    // Must remain VISIBLE — the cancelled exit timer must NOT have hidden it
    expect(fsm.getState('el-rapid')).toBe('VISIBLE');
    fsm.dispose();
  });

  it('compiles all three animation phases into valid Web Animations keyframes', () => {
    const anim = createDefaultAnimation({
      show: { enabled: true, preset: 'floating', duration: 3, delay: 0 } as any,
    });

    const ent = compileEntranceAnimation(anim.entrance);
    const shw = compileShowAnimation(anim.show);
    const ext = compileExitAnimation(anim.exit);

    expect(ent.keyframes.length).toBeGreaterThanOrEqual(2);
    expect(shw.keyframes.length).toBeGreaterThanOrEqual(2);
    expect(ext.keyframes.length).toBeGreaterThanOrEqual(2);
    expect(ent.options.duration).toBeGreaterThan(0);
    expect(ext.options.fill).toBe('forwards');
  });
});
