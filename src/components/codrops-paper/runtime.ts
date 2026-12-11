import Lenis from 'lenis';
import { Spring } from '@domgl/motion';
import { ref, onMounted, onBeforeUnmount, onScopeDispose, type Ref } from 'vue';

const SNAPPY = [
  0, 0.0191, 0.062, 0.1566, 0.3378, 0.5335, 0.6892, 0.8, 0.8686, 0.912, 0.9469, 0.964, 0.9741, 0.981,
  0.9859, 0.9896, 0.9923, 0.9946, 0.9961, 0.9976, 0.9984, 0.9991, 0.9996, 0.9998, 1,
];

export const snappy = (t: number) => {
  const x = Math.min(1, Math.max(0, t)) * (SNAPPY.length - 1);
  const i = Math.min(Math.floor(x), SNAPPY.length - 2);
  return SNAPPY[i]! + (SNAPPY[i + 1]! - SNAPPY[i]!) * (x - i);
};

export type Hand = { x: number; y: number; pull: number };
export type MobileHeroMotionMode = 'auto' | 'on' | 'off';

const POINTER = '(hover: hover) and (pointer: fine)';
const MAX_RATIO = 4;

let initialized = false;
let mouseMode = true;
let lenisInstance: Lenis | null = null;
let rootEl: HTMLElement | null = null;
const writers = new Set<(ratio: number) => void>();
const listeners = new Set<(ratio: number) => void>();
let prevTime = 0;

let lastTouchScrollY = 0;
let touchVelocity = 0;
let phantomHandEnabled = false;
let phantomPhase = 0;
let phantomIdleTimer: number | null = null;

const handState: Hand = { x: 0, y: 0, pull: 0 };
const handX = new Spring(0, { response: 0.24, dampingRatio: 0.92 });
const handY = new Spring(0, { response: 0.24, dampingRatio: 0.92 });
const handPull = new Spring(0, { response: 0.3, dampingRatio: 0.92 });
let handPrimed = false;

function isCapableMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  return cores >= 4 && memory >= 2;
}

export function configureMobileHeroMotion(mode: MobileHeroMotionMode = 'auto') {
  if (mouseMode) {
    phantomHandEnabled = false;
    return;
  }
  if (mode === 'on') {
    phantomHandEnabled = true;
  } else if (mode === 'off') {
    phantomHandEnabled = false;
    handPull.setTarget(0);
  } else {
    phantomHandEnabled = isCapableMobileDevice();
  }
}

function readLiveScrollY(): number {
  if (lenisInstance) return lenisInstance.scroll;
  const scroller = rootEl ?? document.querySelector<HTMLElement>('.scroll-root');
  if (scroller) {
    rootEl = scroller;
    return scroller.scrollTop;
  }
  return window.scrollY || window.pageYOffset || 0;
}

export function initPaperRuntime() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const html = document.documentElement;
  if (!html.classList.contains('mouse') && !html.classList.contains('touch')) {
    html.classList.add(window.matchMedia(POINTER).matches ? 'mouse' : 'touch');
  }

  mouseMode = html.classList.contains('mouse');
  if (!mouseMode) {
    phantomHandEnabled = isCapableMobileDevice();
  }

  lenisInstance = mouseMode ? new Lenis({ lerp: 0.11 }) : null;
  if (lenisInstance) {
    (lenisInstance as unknown as { updateClassName: () => void }).updateClassName = () => {};
  }

  const updatePointerTarget = (clientX: number, clientY: number) => {
    if (!handPrimed) {
      handX.snap(clientX);
      handY.snap(clientY);
      handState.x = clientX;
      handState.y = clientY;
      handPrimed = true;
    }
    handX.setTarget(clientX);
    handY.setTarget(clientY);
    handPull.setTarget(1);
  };

  const triggerPhantomFromScroll = (deltaY: number) => {
    if (mouseMode || !phantomHandEnabled) return;
    const w = Math.max(window.innerWidth, 1);
    const h = Math.max(window.innerHeight, 1);
    phantomPhase += Math.min(Math.max(Math.abs(deltaY) * 0.025, 0.14), 0.55);
    const ghostX = w * (0.5 + Math.cos(phantomPhase) * 0.34);
    const ghostY = h * (0.45 + Math.sin(phantomPhase * 0.9) * 0.26);
    updatePointerTarget(ghostX, ghostY);

    if (phantomIdleTimer !== null) {
      window.clearTimeout(phantomIdleTimer);
    }
    phantomIdleTimer = window.setTimeout(() => {
      handPull.setTarget(0);
      phantomIdleTimer = null;
    }, 450);
  };

  const onMove = (e: PointerEvent) => {
    updatePointerTarget(e.clientX, e.clientY);
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') {
      updatePointerTarget(e.clientX, e.clientY);
    }
  };
  const onUpOrLeave = () => handPull.setTarget(0);
  const onNativeScroll = () => {
    if (mouseMode) return;
    const currentY = readLiveScrollY();
    const rawDelta = currentY - lastTouchScrollY;
    if (Math.abs(rawDelta) > 0.5) {
      triggerPhantomFromScroll(rawDelta);
    }
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerup', onUpOrLeave, { passive: true });
  window.addEventListener('pointercancel', onUpOrLeave, { passive: true });
  window.addEventListener('scroll', onNativeScroll, { passive: true, capture: true });
  document.documentElement.addEventListener('pointerleave', onUpOrLeave);

  writers.add((ratio: number) => {
    if (!mouseMode) {
      const currentY = readLiveScrollY();
      const rawDelta = currentY - lastTouchScrollY;
      lastTouchScrollY = currentY;
      const instantVel = rawDelta / Math.max(ratio, 0.5);
      touchVelocity += (instantVel - touchVelocity) * 0.24;
      if (Math.abs(touchVelocity) < 0.01) touchVelocity = 0;
      if (Math.abs(rawDelta) > 0.5) {
        triggerPhantomFromScroll(rawDelta);
      }
    }

    if (handX.sleeping && handY.sleeping && handPull.sleeping) return;
    const dt = Math.max(ratio, 0.25) / 60;
    handX.step(dt);
    handY.step(dt);
    handPull.step(dt);
    handState.x = handX.value;
    handState.y = handY.value;
    handState.pull = handPull.value;
  });

  const frame = (time: number) => {
    requestAnimationFrame(frame);
    const ratio = prevTime ? Math.min((time - prevTime) / (1000 / 60), MAX_RATIO) : 1;
    prevTime = time;
    lenisInstance?.raf(time);
    for (const fn of writers) fn(ratio);
    for (const fn of listeners) fn(ratio);
  };

  requestAnimationFrame(frame);
}

export const isMouseMode = () => {
  initPaperRuntime();
  return mouseMode;
};

export const getScroller = (): HTMLElement | null => {
  if (mouseMode) return document.scrollingElement as HTMLElement | null;
  rootEl ??= document.querySelector<HTMLElement>('.scroll-root');
  return rootEl;
};

export const getScrollY = (): number => readLiveScrollY();

export const getVelocity = (): number => (lenisInstance ? lenisInstance.velocity : touchVelocity);

export const getHand = (): Readonly<Hand> => handState;

export const scrollToTarget = (target: HTMLElement | 'bottom') => {
  if (lenisInstance) {
    lenisInstance.scrollTo(target, { duration: 1, easing: snappy });
    return;
  }
  const root = getScroller();
  if (!root) return;
  if (target === 'bottom') root.scrollTo({ top: root.scrollHeight, behavior: 'smooth' });
  else target.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

export const onTick = (fn: (ratio: number) => void) => {
  initPaperRuntime();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const onWrite = (fn: (ratio: number) => void) => {
  initPaperRuntime();
  writers.add(fn);
  return () => {
    writers.delete(fn);
  };
};

export const useParallax = () => {
  const on = ref(false);
  onMounted(() => {
    const mql = window.matchMedia('(min-width: 360px)');
    on.value = mql.matches;
    const read = () => {
      on.value = mql.matches;
    };
    mql.addEventListener('change', read);
    onScopeDispose(() => mql.removeEventListener('change', read));
  });
  return on;
};

export function useDragCarousel(options: {
  elRef: Ref<HTMLElement | null>;
  count: () => number;
  step: () => number;
  onMotion?: (u: number) => void;
}) {
  const u = ref(0);
  const target = ref(0);
  const active = ref(false);
  const visible = ref(false);

  const wrap = (i: number) => {
    const n = Math.max(1, options.count());
    return ((Math.round(i) % n) + n) % n;
  };

  let t = 0;
  let tc = 0;
  let id = -1;
  let dragging = false;
  let cx = 0;
  let ox = 0;
  let ot = 0;
  let lx = 0;
  let lt = 0;
  let vx = 0;
  let speed = 2;

  const FLICK = 0.25;
  const STALE = 80;
  const CLICK = 10;
  const SETTLED = 1e-4;
  const lerp = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, k);
  const step = () => Math.max(1, options.step());
  const aim = () => {
    target.value = wrap(t);
  };

  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const dt = e.timeStamp - lt;
    if (dt > 0) vx = lerp(vx, (e.clientX - lx) / dt, 0.3);
    lx = e.clientX;
    lt = e.timeStamp;
    if (!dragging && Math.abs(e.clientX - cx) >= CLICK) {
      dragging = true;
      try {
        options.elRef.value?.setPointerCapture(id);
      } catch {
        // ignore pointer capture error
      }
    }
    t = ox - (e.clientX * speed) / step();
    aim();
  };

  const end = () => {
    active.value = false;
    id = -1;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
  };

  const snap = (v: number) => {
    const dir = v < 0 ? 1 : -1;
    t = Math.abs(v) > FLICK ? (dir > 0 ? Math.floor(tc) + 1 : Math.ceil(tc) - 1) : Math.round(tc);
    aim();
  };

  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    end();
    if (Math.abs(e.clientX - cx) < CLICK) {
      t = ot;
      aim();
      return;
    }
    snap(e.timeStamp - lt < STALE ? vx : 0);
  };

  const cancel = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    end();
    t = ot;
    aim();
  };

  const down = (e: PointerEvent) => {
    if (active.value || !e.isPrimary || e.button !== 0) return;
    active.value = true;
    dragging = false;
    id = e.pointerId;
    speed = window.matchMedia('(width < 650px)').matches ? 3.5 : 2;
    cx = e.clientX;
    lx = e.clientX;
    lt = e.timeStamp;
    vx = 0;
    ot = t;
    ox = t + (e.clientX * speed) / step();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };

  const next = () => {
    t += 1;
    aim();
  };
  const previous = () => {
    t -= 1;
    aim();
  };

  const onFrame = (ratio: number) => {
    if (!visible.value) return;
    tc = Math.abs(t - tc) < SETTLED ? t : lerp(tc, t, 0.1 * ratio);
    if (tc === u.value) return;
    u.value = tc;
    options.onMotion?.(tc);
  };

  const noDrag = (e: DragEvent) => e.preventDefault();
  let unWrite: (() => void) | null = null;
  let io: IntersectionObserver | null = null;

  onMounted(() => {
    const el = options.elRef.value;
    if (!el) return;
    el.addEventListener('pointerdown', down);
    el.addEventListener('dragstart', noDrag);
    io = new IntersectionObserver(([entry]) => {
      visible.value = !!entry?.isIntersecting;
    });
    io.observe(el);
    unWrite = onWrite(onFrame);
  });

  onBeforeUnmount(() => {
    options.elRef.value?.removeEventListener('pointerdown', down);
    options.elRef.value?.removeEventListener('dragstart', noDrag);
    end();
    io?.disconnect();
    unWrite?.();
  });

  return { u, target, active, visible, next, previous };
}