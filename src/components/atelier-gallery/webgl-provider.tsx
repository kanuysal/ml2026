import {
  advance,
  Canvas,
  type CanvasProps,
  createPortal,
  useFrame,
  useStore,
  useThree,
} from '@react-three/fiber';
import { EffectComposer } from '@react-three/postprocessing';
import { cancelFrame, type FrameData, frame } from 'motion';
import { type ComponentRef, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type Camera, NoToneMapping, Scene, SRGBColorSpace, UnsignedByteType } from 'three';
import { effectTeleport, overlayTeleport, WebglPortal } from './webgl-portal';

type WebglProviderProps = Omit<CanvasProps, 'children' | 'eventSource'> & {
  children: ReactNode;
  className?: string;
  contained?: boolean;
};

type WebglReadyOptions = {
  scene?: Scene;
  camera?: Camera;
  enabled?: boolean;
  onReady?: () => void;
};

export function useWebglReady({ scene, camera, enabled = true, onReady }: WebglReadyOptions = {}) {
  const [ready, setReady] = useState(false);
  const gl = useThree((state) => state.gl);
  const defaultScene = useThree((state) => state.scene);
  const defaultCamera = useThree((state) => state.camera);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  const targetScene = scene ?? defaultScene;
  const targetCamera = camera ?? defaultCamera;

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    gl.compileAsync(targetScene, targetCamera).then(() => {
      if (!active) return;
      requestAnimationFrame(() => {
        if (!active) return;
        setReady(true);
        onReadyRef.current?.();
      });
    });

    return () => {
      active = false;
    };
  }, [gl, targetScene, targetCamera, enabled]);

  return ready;
}

type CanvasStore = ReturnType<typeof useStore>;
const canvasStores = new Set<CanvasStore>();
let clockStart: number | null = null;

function tick(data: FrameData) {
  if (clockStart === null) clockStart = data.timestamp;
  const elapsed = (data.timestamp - clockStart) / 1000;

  let runGlobalEffects = true;
  for (const store of canvasStores) {
    const state = store.getState();
    if (state.internal.active) {
      advance(elapsed, runGlobalEffects, state);
      runGlobalEffects = false;
    }
  }
}

function MotionFrameloop() {
  const store = useStore();

  useEffect(() => {
    canvasStores.add(store);
    if (canvasStores.size === 1) frame.postRender(tick, true);
    return () => {
      canvasStores.delete(store);
      if (canvasStores.size === 0) cancelFrame(tick);
    };
  }, [store]);

  return null;
}

function RootRender() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  useFrame(() => gl.render(scene, camera), 1);
  return null;
}

function OverlayRender() {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const scene = useMemo(() => new Scene(), []);

  useFrame(() => {
    const previousAutoClear = gl.autoClear;
    gl.autoClear = false;
    gl.clearDepth();
    gl.render(scene, camera);
    gl.autoClear = previousAutoClear;
  }, 2);

  return createPortal(<overlayTeleport.Out />, scene);
}

function Effects() {
  const effects = effectTeleport.useItems();
  const gl = useThree((state) => state.gl);
  const mounted = effects.length > 0;

  useEffect(() => {
    if (!mounted) return;
    return () => {
      gl.autoClear = true;
    };
  }, [mounted, gl]);

  if (!mounted) return <RootRender />;

  return (
    <EffectComposer key={effects.length} multisampling={0} frameBufferType={UnsignedByteType}>
      <effectTeleport.Out />
    </EffectComposer>
  );
}

export function WebglProvider({
  children,
  className = '',
  contained = false,
  ...props
}: WebglProviderProps) {
  const [eventSource, setEventSource] = useState<HTMLElement | null>(null);
  const wrapperRef = useRef<ComponentRef<'div'>>(null);

  useEffect(() => {
    setEventSource(contained ? wrapperRef.current : document.body);
  }, [contained]);

  return (
    <div ref={wrapperRef} className={contained ? 'relative overflow-hidden' : ''}>
      <div
        className={`${contained ? 'absolute' : 'fixed'} inset-0 w-screen h-dvh pointer-events-none ${className}`}
      >
        <Canvas
          {...props}
          frameloop="never"
          dpr={[1, 2]}
          eventSource={eventSource ?? undefined}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            outputColorSpace: SRGBColorSpace,
            toneMapping: NoToneMapping,
            ...props.gl,
          }}
        >
          <MotionFrameloop />
          <WebglPortal />
          <Effects />
          <OverlayRender />
        </Canvas>
      </div>
      {children}
    </div>
  );
}
