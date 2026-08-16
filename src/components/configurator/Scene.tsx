import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createElement } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { LightboxModel } from "./LightboxModel";
import { getStackLayout } from "./lightboxLayout";
import { useConfigurator } from "@/store/configurator";
import { SIZES, getSignDimensions } from "@/config/sizes";
import { useIsMobile } from "@/hooks/use-mobile";
import { useI18n } from "@/lib/i18n-context";

function CameraRig({
  radius,
  centerX,
  mobile,
}: {
  radius: number;
  centerX: number;
  mobile: boolean;
}) {
  const { camera } = useThree();
  const target = useMemo(
    () =>
      new THREE.Vector3(
        centerX + radius * 0.82,
        radius * (mobile ? 0.54 : 0.58),
        radius * (mobile ? 2.42 : 2.16),
      ),
    [centerX, radius, mobile],
  );

  useEffect(() => {
    camera.position.lerp(target, 1);
    camera.updateProjectionMatrix();
  }, [camera, target]);

  return null;
}

export function ConfiguratorScene({
  artwork,
  onContextLost,
}: {
  artwork: HTMLImageElement | null;
  onContextLost: () => void;
}) {
  const panels = useConfigurator((s) => s.panels);
  const environmentMode = useConfigurator((s) => s.environmentMode);
  const lightEnabled = useConfigurator((s) => s.lightEnabled);
  const powerType = useConfigurator((s) => s.powerType);
  const animationRevision = useConfigurator((s) => s.animationRevision);

  const mobile = useIsMobile();
  const night = environmentMode === "night";
  const stageColor = night ? "#0c0a09" : "#f4ede3";
  const panelDims = panels.map((panel) => getSignDimensions(SIZES[panel.size]));
  const {
    totalHeight: stackHeight,
    maxWidth: stackWidth,
    centerX,
    centerY,
  } = getStackLayout(
    panels.map((_, index) => panelDims[index] ?? { width: 0, height: 0, depth: 0 }),
  );
  // Layout bounds include every real panel width and the contact-to-contact stack height.
  const radius = Math.max(stackWidth, stackHeight, 0.5) * 1.28;
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);

  return (
    <SceneCanvas mobile={mobile}>
      <color attach="background" args={[stageColor]} />
      <fog attach="fog" args={[stageColor, radius * 3.6, radius * 11]} />
      <CanvasContextGuard onContextLost={onContextLost} />

      <CameraRig radius={radius} centerX={centerX} mobile={mobile} />

      <ambientLight intensity={night ? 0.1 : 0.48} />
      <directionalLight
        castShadow={!mobile}
        position={[radius * 1.9, radius * 2.8, radius * 2.35]}
        intensity={night ? 0.28 : 1.42}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0001}
      />
      <directionalLight
        position={[-radius * 1.8, radius * 1.05, -radius * 1.1]}
        intensity={night ? 0.08 : 0.4}
        color={night ? "#b7b0a8" : "#f2dcc2"}
      />

      <Suspense fallback={null}>
        <LightboxModel
          panels={panels}
          lightEnabled={lightEnabled}
          night={night}
          powerType={powerType}
          artwork={artwork}
          animationRevision={animationRevision}
        />
      </Suspense>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
        <circleGeometry args={[radius * 5.5, 96]} />
        <meshStandardMaterial
          color={night ? "#171310" : "#e7ddd0"}
          roughness={0.96}
          metalness={0.02}
        />
      </mesh>
      {!mobile && night && lightEnabled && <LampBloom />}

      <OrbitControls
        ref={controls}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        target={[centerX, centerY, 0]}
        minDistance={radius * 1.14}
        maxDistance={radius * 3.3}
        minPolarAngle={Math.PI * 0.18}
        maxPolarAngle={Math.PI * 0.48}
      />
    </SceneCanvas>
  );
}

/** Keep editor instrumentation and unknown DOM attributes away from R3F's root. */
function SceneCanvas({ mobile, children }: { mobile: boolean; children: ReactNode }) {
  return createElement(
    Canvas,
    {
      shadows: !mobile,
      dpr: mobile ? [1, 1.5] : [1.25, 2],
      gl: {
        antialias: true,
        alpha: false,
        stencil: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      },
      camera: { fov: mobile ? 42 : 35, near: 0.05, far: 100 },
      style: { display: "block", width: "100%", height: "100%" },
      onCreated: ({ gl }: { gl: THREE.WebGLRenderer }) => {
        RectAreaLightUniformsLib.init();
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.toneMappingExposure = 1;
        gl.shadowMap.enabled = !mobile;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      },
    },
    children,
  );
}

function CanvasContextGuard({ onContextLost }: { onContextLost: () => void }) {
  const { gl } = useThree();
  const onContextLostRef = useRef(onContextLost);
  onContextLostRef.current = onContextLost;

  useEffect(() => {
    const canvas = gl.domElement;
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      onContextLostRef.current();
    };
    canvas.addEventListener("webglcontextlost", handleContextLost, false);
    return () => canvas.removeEventListener("webglcontextlost", handleContextLost, false);
  }, [gl]);

  return null;
}

function LampBloom() {
  return createElement(
    EffectComposer as never,
    { multisampling: 4, enableNormalPass: false },
    createElement(Bloom, {
      intensity: 0.12,
      luminanceThreshold: 0.86,
      luminanceSmoothing: 0.22,
      mipmapBlur: true,
    }),
  );
}

/** Client-only wrapper with loading + WebGL error fallback. */
export function SceneStage({ artwork }: { artwork: HTMLImageElement | null }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);

  useEffect(() => {
    setReady(true);
  }, []);

  const handleContextLost = useCallback(() => setFailed(true), []);
  const retryPreview = useCallback(() => {
    setFailed(false);
    setCanvasKey((key) => key + 1);
  }, []);

  if (!ready) {
    return (
      <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
        {t.preparingPreview}
      </div>
    );
  }

  if (failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm font-medium text-foreground">{t.previewUnavailable}</p>
        <p className="max-w-xs text-xs text-muted-foreground">{t.previewUnavailableHelp}</p>
        <button
          type="button"
          className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium"
          onClick={retryPreview}
        >
          {t.retryPreview}
        </button>
      </div>
    );
  }

  return (
    <SceneErrorBoundary
      key={canvasKey}
      fallback={
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-sm font-medium text-foreground">{t.previewUnavailable}</p>
          <p className="max-w-xs text-xs text-muted-foreground">{t.previewUnavailableHelp}</p>
          <button
            type="button"
            className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium"
            onClick={retryPreview}
          >
            {t.retryPreview}
          </button>
        </div>
      }
    >
      <ConfiguratorScene artwork={artwork} onContextLost={handleContextLost} />
    </SceneErrorBoundary>
  );
}

interface SceneErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  override state: SceneErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error) {
    console.error("3D preview failed", error);
  }

  override render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
