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
import { applyConfiguratorColorManagement } from "@/lib/configurator/colorPipeline";
import {
  nightBloomSettings,
  roomAmbient,
  roomFillLight,
  roomHemisphere,
  roomKeyLight,
  roomRimLight,
  stageSurface,
  useNightBloom,
  useStudioRig,
} from "@/lib/configurator/lampLighting";
import { LightboxModel } from "./LightboxModel";
import { NightGround } from "./NightGround";
import { getStackLayout } from "./lightboxLayout";
import { useConfigurator } from "@/store/configurator";
import { SIZES, getSignDimensions } from "@/config/sizes";
import { useIsMobile } from "@/hooks/use-mobile";
import { useI18n } from "@/lib/i18n-context";
import { registerViewport } from "@/lib/stack/viewport";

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
        centerX + radius * (mobile ? 0.42 : 0.28),
        radius * (mobile ? 0.46 : 0.44),
        radius * (mobile ? 1.52 : 1.28),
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
  artworkByPanel,
  onContextLost,
}: {
  /** Per-lamp artwork previews, keyed by panel id. */
  artworkByPanel: Record<string, HTMLImageElement>;
  onContextLost: () => void;
}) {
  const panels = useConfigurator((s) => s.panels);
  const environmentMode = useConfigurator((s) => s.environmentMode);
  const lightEnabled = useConfigurator((s) => s.lightEnabled);
  const powerType = useConfigurator((s) => s.powerType);
  const animationRevision = useConfigurator((s) => s.animationRevision);

  const mobile = useIsMobile();
  const night = environmentMode === "night";
  const stage = stageSurface(night);
  const hemisphere = roomHemisphere(night);
  const key = roomKeyLight(night);
  const rim = roomRimLight(night);
  const ambient = roomAmbient(night, lightEnabled);
  const fill = roomFillLight(night);
  const studioRig = useStudioRig(night, lightEnabled);
  const nightBloom = useNightBloom(night, lightEnabled);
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
  const radius = Math.max(stackWidth, stackHeight, 0.5) * 0.98;
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);

  return (
    <SceneCanvas mobile={mobile}>
      <color attach="background" args={[stage.background]} />
      <CanvasContextGuard onContextLost={onContextLost} />
      <ViewportBridge />

      <CameraRig radius={radius} centerX={centerX} mobile={mobile} />

      <ambientLight color={night ? "#1a1816" : "#ffffff"} intensity={ambient} />
      {studioRig ? (
        <>
          <hemisphereLight
            color={hemisphere.color}
            groundColor={hemisphere.groundColor}
            intensity={hemisphere.intensity}
          />
          <directionalLight
            castShadow={false}
            position={[radius * 1.35, radius * 2.15, radius * 1.7]}
            intensity={key.intensity}
            color={key.color}
          />
          <directionalLight
            position={[-radius * 2.1, radius * 0.85, radius * 0.35]}
            intensity={rim.intensity}
            color={rim.color}
          />
          <directionalLight
            position={[radius * 0.4, radius * 1.1, radius * 2.4]}
            intensity={fill}
            color="#fffefb"
          />
        </>
      ) : null}

      <NightGround
        night={night}
        lightEnabled={lightEnabled}
        centerX={centerX}
        stackWidth={stackWidth}
        depth={Math.max(...panelDims.map((panel) => panel.depth), 0.08)}
      />

      <Suspense fallback={null}>
        <LightboxModel
          panels={panels}
          lightEnabled={lightEnabled}
          night={night}
          powerType={powerType}
          artworkByPanel={artworkByPanel}
          animationRevision={animationRevision}
          advancedLighting={!mobile}
        />
      </Suspense>

      {nightBloom ? <LampBloom /> : null}

      <OrbitControls
        ref={controls}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        target={[centerX, centerY, 0]}
        minDistance={radius * 0.72}
        maxDistance={radius * 2.05}
        minPolarAngle={Math.PI * 0.2}
        maxPolarAngle={Math.PI * 0.46}
      />
    </SceneCanvas>
  );
}

/** Keep editor instrumentation and unknown DOM attributes away from R3F's root. */
function SceneCanvas({ mobile, children }: { mobile: boolean; children: ReactNode }) {
  return createElement(
    Canvas,
    {
      shadows: false,
      dpr: mobile ? [1, 1.5] : [1.25, 2],
      gl: {
        antialias: true,
        alpha: false,
        stencil: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      },
      camera: { fov: mobile ? 44 : 40, near: 0.05, far: 100 },
      style: { display: "block", width: "100%", height: "100%" },
      onCreated: ({ gl }: { gl: THREE.WebGLRenderer }) => {
        RectAreaLightUniformsLib.init();
        applyConfiguratorColorManagement(gl);
        gl.shadowMap.enabled = false;
      },
    },
    children,
  );
}

function ViewportBridge() {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    registerViewport({ gl, scene, camera });
    return () => registerViewport({ gl: null, scene: null, camera: null });
  }, [gl, scene, camera]);

  return null;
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
  const bloom = nightBloomSettings();
  return createElement(
    EffectComposer as never,
    { multisampling: 4, enableNormalPass: false },
    createElement(Bloom, {
      intensity: bloom.intensity,
      luminanceThreshold: bloom.luminanceThreshold,
      luminanceSmoothing: bloom.luminanceSmoothing,
      mipmapBlur: true,
    }),
  );
}

/** Client-only wrapper with loading + WebGL error fallback. */
export function SceneStage({
  artworkByPanel,
}: {
  artworkByPanel: Record<string, HTMLImageElement>;
}) {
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
      <ConfiguratorScene artworkByPanel={artworkByPanel} onContextLost={handleContextLost} />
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
