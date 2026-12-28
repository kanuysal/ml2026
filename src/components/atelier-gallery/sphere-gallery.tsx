import { shaderMaterial, useFBO, useTexture } from '@react-three/drei';
import { createPortal, extend, type ThreeElement, useFrame, useThree } from '@react-three/fiber';
import type { Easing } from 'motion';
import { animate } from 'motion/react';
import {
  type ComponentRef,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { MathUtils } from 'three';
import { useWebglReady } from './webgl-provider';
import { WebglScene, type WebglSceneProps } from './webgl-scene';

const TAU = Math.PI * 2;
const MAX_TILT = Math.PI / 4;
const SCENE_DISTANCE = 0.1 as const;
const INITIAL_DISTANCE = 2 as const;
const PEEK_DEPTH = 1.5 as const;
const PEEK_MARGIN = 0.05 as const;
const FOCUS_EASING = [0.7, 0.03, 0.26, 0.99] as Easing;
const REVEAL_EASING = [0.4, 0.2, 0.15, 1] as Easing;

const DEFAULT_PROPS = {
  gap: 0.012,
  padding: 0.018,
  cornerRadius: 0.0,
  lensBlur: 0.26,
  fov: 70,
  tileColor: '#FAF8F5' as string | null,
  sphereColor: '#FAF8F5' as string,
  reveal: true,
  revealDuration: 1.5,
  focusDuration: 0.85,
  focusScale: 1.65,
  mouseParallax: 0.2,
};

export type SphereOrientationSnapshot = {
  spin: number;
  tilt: number;
};

type LayoutTile = {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  longitude: number;
  latitude: number;
  width: number;
  height: number;
  span: THREE.Vector2;
};

type TileProps = {
  texture: THREE.Texture;
  tile: LayoutTile;
  index: number;
  activeTile: number | null;
  ready: boolean;
  interactive: boolean;
  setPointer: (on: boolean) => void;
  onSelect: () => void;
} & Pick<
  typeof DEFAULT_PROPS,
  | 'gap'
  | 'padding'
  | 'cornerRadius'
  | 'tileColor'
  | 'reveal'
  | 'revealDuration'
  | 'focusDuration'
  | 'focusScale'
>;

type PeekSlot = {
  index: number;
  texture: THREE.Texture;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  width: number;
  height: number;
};

type PeekTileProps = {
  slot: PeekSlot | null;
  setPointer: (on: boolean) => void;
  onNavigate: (index: number) => void;
  focusDuration: number;
};

type SphereSceneProps = {
  sources: string[];
  surface: RefObject<HTMLElement | null>;
  activeTile: number | null;
  initialOrientation?: SphereOrientationSnapshot | null;
  onOrientationChange?: (snapshot: SphereOrientationSnapshot) => void;
  onSelect: (index: number) => void;
  onNavigate: (index: number) => void;
  onDismiss: () => void;
  onReady?: () => void;
} & Omit<typeof DEFAULT_PROPS, 'lensBlur'>;

export type SphereGalleryItem = {
  src: string;
  alt: string;
};

export type SphereGalleryProps = {
  items: SphereGalleryItem[];
  className?: string;
  initialActiveTile?: number | null;
  initialOrientation?: SphereOrientationSnapshot | null;
  onOrientationChange?: (snapshot: SphereOrientationSnapshot) => void;
  onActiveChange?: (index: number | null) => void;
  onReady?: () => void;
} & Partial<typeof DEFAULT_PROPS> &
  Pick<WebglSceneProps, 'mode' | 'priority' | 'zIndex' | 'transparent'>;

declare module '@react-three/fiber' {
  interface ThreeElements {
    tileMaterial: ThreeElement<typeof TileMaterial>;
    lensBlurMaterial: ThreeElement<typeof LensBlurMaterial>;
  }
}

const TileMaterial = shaderMaterial(
  {
    uMap: new THREE.Texture(),
    uFocus: 0,
    uLatitude: 0,
    uAngularSpan: new THREE.Vector2(1, 1),
    uImageAspect: 0.75,
    uTileSize: new THREE.Vector2(1, 1),
    uGap: 0,
    uPadding: 0.02,
    uRadius: 0,
    uBackground: new THREE.Color('#F3EFEA'),
    uBackgroundAlpha: 1,
    uDissolve: 0,
    uSeed: 0,
    uOpacity: 1,
    uReveal: 1,
  },
  /* glsl */ `
    uniform float uFocus;
    uniform float uLatitude;
    uniform vec2 uAngularSpan;
    varying vec2 vUv;

    void main() {
      vUv = uv;

      float longitude = (uv.x - 0.5) * uAngularSpan.x;
      float latitude = uLatitude + (uv.y - 0.5) * uAngularSpan.y;

      vec3 spherePosition = vec3(
        cos(latitude) * sin(longitude),
        sin(latitude) * cos(uLatitude) - cos(latitude) * sin(uLatitude) * cos(longitude),
        1.0 - cos(latitude) * cos(uLatitude) * cos(longitude) - sin(latitude) * sin(uLatitude)
      );

      vec3 morphedPosition = mix(spherePosition, position, uFocus);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(morphedPosition, 1.0);
    }
  `,
  /* glsl */ `
    uniform sampler2D uMap;
    uniform float uImageAspect;
    uniform vec2 uTileSize;
    uniform float uGap;
    uniform float uPadding;
    uniform float uRadius;
    uniform vec3 uBackground;
    uniform float uBackgroundAlpha;
    uniform float uDissolve;
    uniform float uSeed;
    uniform float uOpacity;
    uniform float uReveal;

    varying vec2 vUv;

    float sdRoundBox(vec2 point, vec2 halfSize, float radius) {
      vec2 corner = abs(point) - halfSize + radius;
      return min(max(corner.x, corner.y), 0.0) + length(max(corner, 0.0)) - radius;
    }

    float hash(vec2 point) {
      return fract(sin(dot(point, vec2(12.9898, 78.233))) * 43758.5453);
    }

    float valueNoise(vec2 point) {
      vec2 cell = floor(point);
      vec2 offset = fract(point);
      float bottomLeft = hash(cell);
      float bottomRight = hash(cell + vec2(1.0, 0.0));
      float topLeft = hash(cell + vec2(0.0, 1.0));
      float topRight = hash(cell + vec2(1.0, 1.0));
      vec2 smoothed = offset * offset * (3.0 - 2.0 * offset);
      return mix(bottomLeft, bottomRight, smoothed.x)
        + (topLeft - bottomLeft) * smoothed.y * (1.0 - smoothed.x)
        + (topRight - bottomRight) * smoothed.x * smoothed.y;
    }

    float fbm(vec2 point) {
      float value = 0.0;
      float amplitude = 0.5;
      for (int octave = 0; octave < 3; octave++) {
        value += amplitude * valueNoise(point);
        point *= 2.0;
        amplitude *= 0.5;
      }
      return value;
    }

    void main() {
      if (uDissolve >= 0.999) {
        discard;
      }

      vec2 point = (vUv - 0.5) * uTileSize;
      vec2 halfTile = uTileSize * 0.5 - uGap;
      vec2 content = halfTile - uPadding;

      float imageHalfHeight = min(content.x / uImageAspect, content.y);
      vec2 imageHalfSize = vec2(imageHalfHeight * uImageAspect, imageHalfHeight);
      vec2 imageUv = point / (imageHalfSize * 2.0) + 0.5;

      bool inside = all(greaterThanEqual(imageUv, vec2(0.0))) &&
        all(lessThanEqual(imageUv, vec2(1.0)));

      vec3 color = inside ? texture2D(uMap, imageUv).rgb : uBackground;

      float boxDistance = sdRoundBox(point, halfTile, uRadius);
      float boxAntialias = fwidth(boxDistance);
      float alpha = smoothstep(boxAntialias, -boxAntialias, boxDistance);

      alpha *= inside ? 1.0 : uBackgroundAlpha;

      if (uDissolve > 0.0) {
        float threshold = mix(-0.1, 1.08, uDissolve);
        float noise = fbm(vUv * 3.0 + uSeed * 7.13);
        float edgeDistance = noise - threshold;
        float edgeAntialias = fwidth(edgeDistance);
        alpha *= smoothstep(-edgeAntialias, edgeAntialias, edgeDistance);

        float rim = 1.0 - smoothstep(0.0, 0.1, edgeDistance);
        color += rim * 0.25;
      }

      float finalAlpha = alpha * uOpacity * uReveal;
      if (finalAlpha <= 0.001) {
        discard;
      }

      gl_FragColor = vec4(color, finalAlpha);
    }
  `
);

const LensBlurMaterial = shaderMaterial(
  {
    uScene: new THREE.Texture(),
    uStrength: 0.1,
    uRadius: 0.42,
    uSmoothness: 0.46,
    uDispersion: 0.07,
    uMotion: 0,
    uMotionStrength: 0.2,
  },
  /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  /* glsl */ `
    uniform sampler2D uScene;
    uniform float uStrength;
    uniform float uRadius;
    uniform float uSmoothness;
    uniform float uDispersion;
    uniform float uMotion;
    uniform float uMotionStrength;

    varying vec2 vUv;
    const int SAMPLES = 24;

    void main() {
      vec2 toCenter = vUv - 0.5;
      float distanceFromCenter = length(toCenter);

      float radius = uRadius * (1.0 - 0.65 * uMotion);
      float mask = smoothstep(radius, radius + uSmoothness, distanceFromCenter);
      float amount = mask * mask * uStrength + mask * uMotion * uMotionStrength;

      if (amount <= 0.0001) {
        gl_FragColor = texture2D(uScene, vUv);
        #include <colorspace_fragment>
        return;
      }

      vec3 color = vec3(0.0);
      float alpha = 0.0;
      float total = 0.0;

      for (int sampleIndex = 0; sampleIndex < SAMPLES; sampleIndex++) {
        float progress = float(sampleIndex) / float(SAMPLES - 1);
        float weight = 1.0 - progress * 0.6;

        float scale = 1.0 - amount * progress;
        float spread = uDispersion * amount * progress;

        vec4 mid = texture2D(uScene, 0.5 + toCenter * scale);
        color.r += texture2D(uScene, 0.5 + toCenter * (scale + spread)).r * weight;
        color.g += mid.g * weight;
        color.b += texture2D(uScene, 0.5 + toCenter * (scale - spread)).b * weight;
        alpha += mid.a * weight;

        total += weight;
      }

      gl_FragColor = vec4(color / total, alpha / total);
      #include <colorspace_fragment>
    }
  `
);

extend({ TileMaterial, LensBlurMaterial });

function PostProcessing({
  surface,
  children,
  strength,
  active,
}: {
  surface: RefObject<HTMLElement | null>;
  children: ReactNode;
  strength: number;
  active: boolean;
}) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const contentScene = useMemo(() => new THREE.Scene(), []);
  const screenRef =
    useRef<THREE.Mesh<THREE.PlaneGeometry, InstanceType<typeof LensBlurMaterial>>>(null);
  const bounds = useRef({ width: 0, height: 0 });
  const motion = useRef({ previousZ: null as number | null, strength: 0 });
  const fbo = useFBO(1, 1, { samples: 4, type: THREE.HalfFloatType });

  useLayoutEffect(() => {
    fbo.texture.colorSpace = THREE.NoColorSpace;
  }, [fbo]);

  useLayoutEffect(() => {
    const target = surface.current;
    if (!target) return;

    const measure = () => {
      const rect = target.getBoundingClientRect();
      bounds.current.width = rect.width;
      bounds.current.height = rect.height;
    };

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(target);
    return () => resizeObserver.disconnect();
  }, [surface]);

  useFrame((_, delta) => {
    const screen = screenRef.current;
    const { width, height } = bounds.current;
    if (!screen || width === 0 || height === 0) return;

    screen.material.uStrength = MathUtils.damp(
      screen.material.uStrength,
      active ? 0 : strength,
      5,
      delta
    );

    const cameraZ = camera.position.z;
    const previousZ = motion.current.previousZ;
    motion.current.previousZ = cameraZ;

    if (delta > 0 && previousZ !== null) {
      const speed = Math.abs(cameraZ - previousZ) / delta;
      const target = Math.min(speed * 0.1, 1);
      motion.current.strength = MathUtils.damp(motion.current.strength, target, 14, delta);
      screen.material.uMotion = motion.current.strength;
    }

    const pixelRatio = gl.getPixelRatio();
    const fboWidth = Math.max(1, Math.ceil(width * pixelRatio));
    const fboHeight = Math.max(1, Math.ceil(height * pixelRatio));
    if (fbo.width !== fboWidth || fbo.height !== fboHeight) {
      fbo.setSize(fboWidth, fboHeight);
    }

    const aspect = width / height;
    if (camera instanceof THREE.PerspectiveCamera && camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }

    const previousClearAlpha = gl.getClearAlpha();
    gl.setRenderTarget(fbo);
    gl.setClearAlpha(0);
    gl.clear();
    gl.render(contentScene, camera);
    gl.setRenderTarget(null);
    gl.setClearAlpha(previousClearAlpha);
  }, -1);

  return (
    <>
      {createPortal(children, contentScene)}
      <mesh ref={screenRef} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <lensBlurMaterial
          key={LensBlurMaterial.key}
          uScene={fbo.texture}
          transparent
          premultipliedAlpha
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

function Tile({
  texture,
  tile,
  gap,
  padding,
  cornerRadius,
  tileColor,
  index,
  activeTile,
  ready,
  interactive,
  setPointer,
  onSelect,
  reveal,
  revealDuration,
  focusDuration,
  focusScale,
}: TileProps) {
  const [hovered, setHovered] = useState(false);
  const meshRef = useRef<THREE.Mesh<THREE.PlaneGeometry, InstanceType<typeof TileMaterial>>>(null);
  const hasRevealedRef = useRef(!reveal);
  const isFirstFocusSyncRef = useRef(!reveal);
  const image = texture.image as { width?: number; height?: number } | undefined;
  const focused = activeTile === index;
  const dissolving = activeTile !== null && !focused;

  // 1. Reveal effect: ONLY animates `uReveal` once on initial sphere boot, never overwrites `uDissolve` during focus!
  useEffect(() => {
    const material = meshRef.current?.material;
    if (!material) return;

    if (!reveal) {
      hasRevealedRef.current = true;
      material.uReveal = 1;
      return;
    }

    if (!ready || hasRevealedRef.current) return;
    hasRevealedRef.current = true;

    if (activeTile !== null) {
      material.uReveal = 1;
      return;
    }

    const controls = animate(
      material,
      { uReveal: [0, 1], uDissolve: [0.45, 0] },
      { duration: revealDuration * 1.15, ease: REVEAL_EASING }
    );
    return () => controls.stop();
  }, [reveal, ready, revealDuration, activeTile]);

  // 2. Focus & Dissolve effect: solely owns `uFocus`, `uDissolve`, `mesh.scale`, and `uBackgroundAlpha`
  useEffect(() => {
    const mesh = meshRef.current;
    const material = mesh?.material;
    if (!mesh || !material) return;

    const scale = focused ? focusScale : 1;

    // Instant snap when restoring state from product magazine return (`reveal === false` on mount)
    if (isFirstFocusSyncRef.current) {
      isFirstFocusSyncRef.current = false;
      material.uFocus = focused ? 1 : 0;
      material.uDissolve = dissolving ? 1 : 0;
      material.uGap = focused ? 0 : gap;
      material.uPadding = focused ? 0 : padding;
      material.uRadius = focused ? 0 : cornerRadius;
      material.uBackgroundAlpha = focused || dissolving || !tileColor ? 0 : 1;
      mesh.scale.set(scale, scale, scale);
      return;
    }

    const controls = animate([
      [material, { uFocus: focused ? 1 : 0 }, { duration: focusDuration, ease: FOCUS_EASING }],
      [material, { uDissolve: dissolving ? 1 : 0 }, { duration: focusDuration, ease: FOCUS_EASING, at: 0 }],
      [material, { uGap: focused ? 0 : gap }, { duration: focusDuration, ease: FOCUS_EASING, at: 0 }],
      [material, { uPadding: focused ? 0 : padding }, { duration: focusDuration, ease: FOCUS_EASING, at: 0 }],
      [material, { uRadius: focused ? 0 : cornerRadius }, { duration: focusDuration, ease: FOCUS_EASING, at: 0 }],
      [
        material,
        { uBackgroundAlpha: focused || dissolving || !tileColor ? 0 : 1 },
        { duration: focusDuration, ease: FOCUS_EASING, at: 0 },
      ],
      [mesh.scale, { x: scale, y: scale, z: scale }, { duration: focusDuration, ease: FOCUS_EASING, at: 0 }],
    ]);
    return () => controls.stop();
  }, [cornerRadius, dissolving, focused, gap, padding, tileColor, focusDuration, focusScale]);

  useEffect(() => {
    const material = meshRef.current?.material;
    if (!material) return;
    const controls = animate(
      material,
      { uOpacity: hovered && !focused ? 0.78 : 1 },
      { duration: hovered && !focused ? 0.2 : 0.3 }
    );
    return () => controls.stop();
  }, [hovered, focused]);

  return (
    <mesh
      ref={meshRef}
      position={tile.position}
      quaternion={tile.quaternion}
      renderOrder={focused ? 10 : 1}
      raycast={
        interactive && (focused || activeTile === null)
          ? THREE.Mesh.prototype.raycast
          : () => null
      }
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
        setPointer(false);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        setPointer(!focused);
      }}
      onPointerOut={() => {
        setHovered(false);
        setPointer(false);
      }}
    >
      <planeGeometry args={[tile.width, tile.height, 24, 24]} />
      <tileMaterial
        uMap={texture}
        uDissolve={dissolving && !reveal ? 1 : 0}
        uReveal={reveal ? 0 : 1}
        uLatitude={tile.latitude}
        uAngularSpan={tile.span}
        uImageAspect={image?.width && image?.height ? image.width / image.height : 0.75}
        uTileSize={new THREE.Vector2(tile.width, tile.height)}
        uGap={gap}
        uPadding={padding}
        uRadius={cornerRadius}
        uBackground={new THREE.Color(tileColor ?? '#F3EFEA')}
        uBackgroundAlpha={tileColor ? 1 : 0}
        uSeed={index}
        side={THREE.DoubleSide}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

function PeekTile({ slot, setPointer, onNavigate, focusDuration }: PeekTileProps) {
  const [displayedTile, setDisplayedTile] = useState<PeekSlot | null>(null);
  const [hovered, setHovered] = useState(false);

  const meshRef = useRef<THREE.Mesh<THREE.PlaneGeometry, InstanceType<typeof TileMaterial>>>(null);
  const image = displayedTile?.texture.image as { width?: number; height?: number } | undefined;

  useEffect(() => {
    const material = meshRef.current?.material;
    if (displayedTile !== slot) {
      if (!material || displayedTile?.index === slot?.index) {
        setDisplayedTile(slot);
        return;
      }
      const controls = animate(
        material,
        { uDissolve: 1 },
        { duration: focusDuration * 0.8, ease: FOCUS_EASING }
      );
      controls.then(() => setDisplayedTile(slot));
      return () => {
        controls.stop();
      };
    }
    if (!material) return;
    const controls = animate(
      material,
      { uDissolve: 0 },
      { duration: focusDuration * 0.8, ease: FOCUS_EASING }
    );
    return () => controls.stop();
  }, [slot, displayedTile, focusDuration]);

  useEffect(() => {
    const material = meshRef.current?.material;
    if (!material) return;
    const controls = animate(
      material,
      { uOpacity: hovered ? 0.78 : 1 },
      { duration: hovered ? 0.2 : 0.3 }
    );
    return () => controls.stop();
  }, [hovered]);

  if (displayedTile === null) return null;

  return (
    <mesh
      ref={meshRef}
      position={displayedTile.position}
      quaternion={displayedTile.quaternion}
      renderOrder={5}
      onClick={(event) => {
        event.stopPropagation();
        onNavigate(displayedTile.index);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        setPointer(true);
      }}
      onPointerOut={() => {
        setHovered(false);
        setPointer(false);
      }}
    >
      <planeGeometry args={[displayedTile.width, displayedTile.height]} />
      <tileMaterial
        uMap={displayedTile.texture}
        uFocus={1}
        uDissolve={1}
        uReveal={1}
        uImageAspect={image?.width && image?.height ? image.width / image.height : 0.75}
        uTileSize={new THREE.Vector2(displayedTile.width, displayedTile.height)}
        uPadding={0}
        uRadius={0}
        uBackgroundAlpha={0}
        uSeed={displayedTile.index}
        side={THREE.DoubleSide}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

function SphereScene({
  sources,
  surface,
  activeTile,
  initialOrientation,
  onOrientationChange,
  onSelect,
  onNavigate,
  onDismiss,
  onReady,
  gap,
  padding,
  cornerRadius,
  tileColor,
  sphereColor,
  fov,
  reveal,
  revealDuration,
  focusDuration,
  focusScale,
  mouseParallax,
}: SphereSceneProps) {
  const [revealComplete, setRevealComplete] = useState(!reveal);
  const interactive = !reveal || revealComplete;
  const orientation = useRef({
    spin: initialOrientation?.spin ?? 0,
    tilt: initialOrientation?.tilt ?? 0,
    targetSpin: initialOrientation?.spin ?? 0,
    targetTilt: initialOrientation?.tilt ?? 0,
  }).current;
  const pointerOffset = useRef(new THREE.Vector2());
  const parallax = useRef(new THREE.Vector2());
  const dragMoved = useRef(false);
  const dragging = useRef(false);
  const pointerOnTile = useRef(false);
  const animating = useRef(false);
  const groupRef = useRef<THREE.Group>(null);
  const sphereMaterialRef = useRef<THREE.MeshBasicMaterial>(null);

  const rawTextures = useTexture(sources);
  const textures = useMemo(() => {
    const arr = Array.isArray(rawTextures) ? rawTextures : [rawTextures];
    arr.forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
    });
    return arr;
  }, [rawTextures]);

  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const ready = useWebglReady({ onReady });

  const setPointer = useCallback(
    (on: boolean) => {
      pointerOnTile.current = on;
      const element = surface.current;
      if (!element || dragging.current) return;
      element.style.cursor = on ? 'pointer' : '';
    },
    [surface]
  );

  const focusDistanceFor = useCallback(
    (tile: LayoutTile) => {
      const tileSize = Math.max(tile.width, tile.height) * 1.9;
      const portraitFit = Math.max(1, size.height / size.width);
      return (tileSize / 2 / Math.tan(MathUtils.degToRad(fov) / 2)) * portraitFit;
    },
    [fov, size.width, size.height]
  );

  const tileLayout = useMemo(() => {
    const count = Math.max(1, sources.length);
    const rows = count <= 10 ? 2 : count <= 24 ? 4 : 6;
    const columns =
      count <= 10
        ? Math.max(6, count)
        : count <= 24
          ? Math.max(8, Math.ceil(count / 3.2))
          : Math.max(11, Math.ceil(count / 4.4));
    const latitudeRange = count <= 10 ? 32 : count <= 24 ? 60 : 82;

    const tiles: LayoutTile[] = [];
    const orienter = new THREE.Object3D();
    const latRange = MathUtils.degToRad(latitudeRange);
    const latSpan = (latRange * 2) / rows;

    for (let row = 0; row < rows; row++) {
      const latitude = -latRange + (row + 0.5) * latSpan;
      const cosLat = Math.cos(latitude);

      const ringColumns = Math.max(1, Math.round(columns * cosLat));
      const lonSpan = TAU / ringColumns;
      const tileW = lonSpan * cosLat;
      const tileH = Math.max(latSpan, tileW * (4 / 3));
      const span = new THREE.Vector2(lonSpan, Math.min(latSpan, tileH));

      for (let col = 0; col < ringColumns; col++) {
        const longitude = (col + (row % 2) / 2) * lonSpan;

        const position = new THREE.Vector3(
          cosLat * Math.cos(longitude),
          Math.sin(latitude),
          cosLat * Math.sin(longitude)
        );

        orienter.position.copy(position);
        orienter.lookAt(0, 0, 0);

        tiles.push({
          position,
          quaternion: orienter.quaternion.clone(),
          longitude,
          latitude,
          width: tileW,
          height: tileH,
          span,
        });
      }
    }

    return tiles;
  }, [sources.length]);

  const select = (index: number) => {
    if (dragMoved.current) return;
    onSelect(index);
  };

  const navigate = (index: number) => {
    if (dragMoved.current) return;
    onNavigate(index);
  };

  const peekSlots = useMemo(() => {
    if (activeTile === null || !tileLayout[activeTile]) return { previous: null, next: null };

    const focused = tileLayout[activeTile];
    const sideAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(focused.quaternion);
    const depthAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(focused.quaternion);
    const total = tileLayout.length;

    const peekDistance = focusDistanceFor(focused) + focused.width * PEEK_DEPTH;
    const sideOffset =
      Math.tan(MathUtils.degToRad(fov) / 2) * peekDistance * (size.width / size.height) -
      focused.width / 2 -
      focused.width * PEEK_MARGIN;

    const slot = (side: number): PeekSlot => {
      const index = (activeTile + side + total) % total;
      const neighbor = tileLayout[index]!;
      return {
        index,
        texture: textures[index % textures.length]!,
        position: focused.position
          .clone()
          .addScaledVector(sideAxis, side * sideOffset)
          .addScaledVector(depthAxis, -focused.width * PEEK_DEPTH),
        quaternion: focused.quaternion,
        width: neighbor.width,
        height: neighbor.height,
      };
    };

    return {
      previous: slot(-1),
      next: slot(1),
    };
  }, [activeTile, tileLayout, textures, focusDistanceFor, fov, size.width, size.height]);

  useEffect(() => {
    const element = surface.current;
    if (!element || !interactive) return;

    const drag = { active: false, x: 0, y: 0, spin: 0, tilt: 0 };
    const DRAG_THRESHOLD = 6;

    const beginDrag = (event: PointerEvent) => {
      drag.active = true;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.spin = orientation.targetSpin;
      drag.tilt = orientation.targetTilt;
      dragMoved.current = false;
    };

    const rotate = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      pointerOffset.current.set(
        MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1),
        MathUtils.clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1)
      );

      if (!drag.active) return;

      const deltaX = event.clientX - drag.x;
      const deltaY = event.clientY - drag.y;

      if (Math.abs(deltaX) > DRAG_THRESHOLD || Math.abs(deltaY) > DRAG_THRESHOLD) {
        dragMoved.current = true;
      }

      if (activeTile !== null) return;

      if (dragMoved.current && !dragging.current) {
        dragging.current = true;
        element.style.cursor = 'grabbing';
      }
      const width = element.offsetWidth || 1;
      orientation.targetSpin = drag.spin - (deltaX / width) * TAU;
      orientation.targetTilt = MathUtils.clamp(
        drag.tilt - (deltaY / width) * Math.PI,
        -MAX_TILT,
        MAX_TILT
      );
      onOrientationChange?.({
        spin: orientation.targetSpin,
        tilt: orientation.targetTilt,
      });
    };

    const endDrag = () => {
      drag.active = false;
      dragging.current = false;
      element.style.cursor = pointerOnTile.current ? 'pointer' : '';
    };

    element.addEventListener('pointerdown', beginDrag);
    window.addEventListener('pointermove', rotate);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    return () => {
      element.removeEventListener('pointerdown', beginDrag);
      window.removeEventListener('pointermove', rotate);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, [surface, activeTile, orientation, interactive, onOrientationChange]);

  useEffect(() => {
    if (!ready) return;
    if (camera instanceof THREE.PerspectiveCamera && camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const group = groupRef.current;
    const sphereMaterial = sphereMaterialRef.current;
    if (!group || !sphereMaterial) return;

    if (!reveal) {
      group.scale.set(1, 1, 1);
      sphereMaterial.opacity = activeTile !== null ? 0 : 0.3;
      group.rotation.set(orientation.tilt, orientation.spin, 0);
      camera.position.z = SCENE_DISTANCE * Math.max(1, size.height / size.width);
      setRevealComplete(true);
      return;
    }

    camera.position.z = INITIAL_DISTANCE;

    const controls = animate([
      [group.scale, { x: 1, y: 1, z: 1 }, { duration: revealDuration, ease: REVEAL_EASING }],
      [sphereMaterial, { opacity: 0.3 }, { duration: revealDuration, ease: REVEAL_EASING, at: 0 }],
      [group.rotation, { x: orientation.tilt }, { duration: revealDuration, ease: REVEAL_EASING, at: 0 }],
      [group.rotation, { y: orientation.spin }, { duration: revealDuration, ease: REVEAL_EASING, at: 0 }],
      [
        camera.position,
        { z: SCENE_DISTANCE },
        { duration: revealDuration * 0.7, ease: FOCUS_EASING, at: revealDuration * 0.7 },
      ],
    ]);

    controls.then(() => {
      pointerOffset.current.set(0, 0);
      setRevealComplete(true);
    });

    return () => controls.stop();
  }, [camera, fov, reveal, ready, revealDuration, orientation, size.height, size.width]);

  useEffect(() => {
    if (!revealComplete) return;
    const group = groupRef.current;
    const sphereMaterial = sphereMaterialRef.current;
    if (!group) return;

    const focused = activeTile !== null ? tileLayout[activeTile] ?? null : null;
    animating.current = true;

    let spinAngle = group.rotation.y;
    let tiltAngle = focused ? 0 : orientation.targetTilt;
    let zDistance = SCENE_DISTANCE * Math.max(1, size.height / size.width);
    let parallaxX = pointerOffset.current.x * mouseParallax;
    let parallaxY = pointerOffset.current.y * mouseParallax;

    if (focused) {
      const spin = focused.longitude + Math.PI / 2;
      spinAngle = spin + Math.round((group.rotation.y - spin) / TAU) * TAU;
      tiltAngle = -focused.latitude;
      zDistance = focusDistanceFor(focused) - 1;
      parallaxX = 0;
      parallaxY = 0;
    }

    if (sphereMaterial) {
      animate(sphereMaterial, { opacity: focused ? 0 : 0.3 }, { duration: focusDuration, ease: FOCUS_EASING });
    }

    const controls = animate([
      [
        group.rotation,
        {
          x: [group.rotation.x, tiltAngle + parallaxY],
          y: [group.rotation.y, spinAngle + parallaxX],
        },
        { duration: focusDuration, ease: FOCUS_EASING },
      ],
      [
        camera.position,
        { z: [camera.position.z, zDistance] },
        { duration: focusDuration, ease: FOCUS_EASING, at: 0 },
      ],
    ]);

    controls.then(() => {
      animating.current = false;
      parallax.current.set(parallaxX, parallaxY);
      orientation.spin = group.rotation.y - parallax.current.x;
      orientation.tilt = group.rotation.x - parallax.current.y;
      orientation.targetSpin = orientation.spin;
      orientation.targetTilt = tiltAngle;
      onOrientationChange?.({
        spin: orientation.targetSpin,
        tilt: orientation.targetTilt,
      });
    });

    return () => controls.stop();
  }, [
    revealComplete,
    camera,
    focusDistanceFor,
    activeTile,
    tileLayout,
    orientation,
    size,
    focusDuration,
    mouseParallax,
    onOrientationChange,
  ]);

  useFrame((_state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    if (revealComplete && activeTile === null && !animating.current) {
      orientation.spin = MathUtils.damp(orientation.spin, orientation.targetSpin, 12, delta);
      orientation.tilt = MathUtils.damp(orientation.tilt, orientation.targetTilt, 12, delta);

      const offset = pointerOffset.current;
      parallax.current.x = MathUtils.damp(parallax.current.x, offset.x * mouseParallax, 4, delta);
      parallax.current.y = MathUtils.damp(parallax.current.y, offset.y * mouseParallax, 4, delta);

      group.rotation.set(orientation.tilt + parallax.current.y, orientation.spin + parallax.current.x, 0);
    }
  });

  return (
    <group
      rotation-x={reveal ? 1 : orientation.tilt}
      rotation-y={reveal ? 3 : orientation.spin}
      scale={reveal ? 0.5 : 1}
      ref={groupRef}
      onPointerMissed={onDismiss}
    >
      <mesh>
        <sphereGeometry args={[0.99, 64, 64]} />
        <meshBasicMaterial
          ref={sphereMaterialRef}
          transparent
          opacity={reveal ? 0 : activeTile !== null ? 0 : 0.3}
          color={sphereColor}
        />
      </mesh>

      {tileLayout.map((tile, i) => (
        <Tile
          key={`${sources.length}-${i}`}
          texture={textures[i % textures.length]!}
          tile={tile}
          gap={gap}
          padding={padding}
          cornerRadius={cornerRadius}
          tileColor={tileColor}
          index={i}
          activeTile={activeTile}
          ready={ready}
          interactive={interactive}
          setPointer={setPointer}
          onSelect={() => select(i)}
          reveal={reveal}
          revealDuration={revealDuration}
          focusDuration={focusDuration}
          focusScale={focusScale}
        />
      ))}

      <PeekTile
        slot={peekSlots.previous}
        setPointer={setPointer}
        onNavigate={navigate}
        focusDuration={focusDuration}
      />
      <PeekTile
        slot={peekSlots.next}
        setPointer={setPointer}
        onNavigate={navigate}
        focusDuration={focusDuration}
      />
    </group>
  );
}

export function SphereGallery({
  items,
  className,
  initialActiveTile = null,
  initialOrientation = null,
  onOrientationChange,
  onActiveChange,
  onReady,
  mode,
  priority,
  zIndex,
  transparent,
  ...rest
}: SphereGalleryProps) {
  const surface = useRef<ComponentRef<'div'>>(null);
  const { lensBlur, ...sceneProps } = { ...DEFAULT_PROPS, ...rest };
  const [activeTile, setActiveTile] = useState<number | null>(() =>
    initialActiveTile !== null && items.length > 0 && initialActiveTile < items.length
      ? initialActiveTile
      : null
  );

  const allyIndex = activeTile === null || items.length === 0 ? null : activeTile % items.length;

  const prevItemsSigRef = useRef<string>(items.map((it) => it.src).join('|'));
  useEffect(() => {
    const nextSig = items.map((it) => it.src).join('|');
    if (prevItemsSigRef.current !== nextSig) {
      prevItemsSigRef.current = nextSig;
      setActiveTile(null);
    }
  }, [items]);

  const select = useCallback((index: number) => {
    setActiveTile((current) => (current !== null ? null : index));
  }, []);

  const dismiss = useCallback(() => {
    setActiveTile(null);
  }, []);

  useEffect(() => {
    onActiveChange?.(allyIndex);
  }, [allyIndex, onActiveChange]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismiss]);

  return (
    <div ref={surface} className={`touch-none select-none ${className ?? ''}`}>
      <ul className="sr-only">
        {items.map((image, index) => (
          <li key={`${image.src}-${index}`}>
            <button
              type="button"
              aria-current={allyIndex === index}
              onClick={() => {
                if (activeTile !== null) setActiveTile(index);
                else select(index);
              }}
            >
              <img src={image.src} alt={image.alt} />
            </button>
          </li>
        ))}
      </ul>

      {items.length > 0 && (
        <WebglScene
          track={surface}
          mode={mode}
          priority={priority}
          zIndex={zIndex}
          transparent={transparent}
        >
          <PostProcessing surface={surface} strength={lensBlur} active={activeTile !== null}>
            <SphereScene
              {...sceneProps}
              sources={items.map((image) => image.src)}
              surface={surface}
              activeTile={activeTile}
              initialOrientation={initialOrientation}
              onOrientationChange={onOrientationChange}
              onSelect={select}
              onNavigate={setActiveTile}
              onDismiss={dismiss}
              onReady={onReady}
            />
          </PostProcessing>
        </WebglScene>
      )}
    </div>
  );
}