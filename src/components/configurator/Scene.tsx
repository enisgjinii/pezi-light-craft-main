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
import { OrbitControls, ContactShadows } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { applyConfiguratorColorManagement } from "@/lib/configurator/colorPipeline";
import {
  contactShadowOpacity,
  roomHemisphere,
  roomKeyLight,
  roomRimLight,
  stageSurface,
} from "@/lib/configurator/lampLighting";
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
  const stage = stageSurface(night);
  const hemisphere = roomHemisphere(night);
  const key = roomKeyLight(night);
  const rim = roomRimLight(night);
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
  const useShadows = !mobile && night;

  return (
    <SceneCanvas mobile={mobile} night={night}>
      <color attach="background" args={[stage.background]} />
      {night ? (
        <fog attach="fog" args={[stage.background, radius * 3.2, radius * 9.5]} />
      ) : null}
      <CanvasContextGuard onContextLost={onContextLost} />

      <CameraRig radius={radius} centerX={centerX} mobile={mobile} />

      {!night ? <ambientLight color="#ffffff" intensity={0.62} /> : null}
      <hemisphereLight
        color={hemisphere.color}
        groundColor={hemisphere.groundColor}
        intensity={hemisphere.intensity}
      />
      <directionalLight
        castShadow={useShadows}
        position={[radius * 1.35, radius * 2.15, radius * 1.7]}
        intensity={key.intensity}
        color={key.color}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.00018}
        shadow-normalBias={0.03}
        shadow-intensity={key.shadowIntensity}
      />
      <directionalLight
        position={[-radius * 2.1, radius * 0.85, radius * 0.35]}
        intensity={rim.intensity}
        color={rim.color}
      />
      {!night ? (
        <directionalLight
          position={[radius * 0.4, radius * 1.1, radius * 2.4]}
          intensity={0.14}
          color="#fffefb"
        />
      ) : null}

      <Suspense fallback={null}>
        <LightboxModel
          panels={panels}
          lightEnabled={lightEnabled}
          night={night}
          powerType={powerType}
          artwork={artwork}
          animationRevision={animationRevision}
          advancedLighting={!mobile}
        />
      </Suspense>

      {night ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow={useShadows}>
          <circleGeometry args={[radius * 5.5, 96]} />
          <meshStandardMaterial color={stage.ground} roughness={0.96} metalness={0} />
        </mesh>
      ) : null}
      {useShadows ? (
        <ContactShadows
          position={[centerX, 0.001, 0]}
          opacity={contactShadowOpacity(night, lightEnabled)}
          scale={Math.max(stackWidth * 2.4, 2.2)}
          blur={2.8}
          far={0.65}
          resolution={512}
          color="#1a1410"
        />
      ) : null}
      {!mobile && night && lightEnabled && <LampBloom />}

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
function SceneCanvas({
  mobile,
  night,
  children,
}: {
  mobile: boolean;
  night: boolean;
  children: ReactNode;
}) {
  const useShadows = !mobile && night;
  return createElement(
    Canvas,
    {
      shadows: useShadows,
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
        gl.shadowMap.enabled = useShadows;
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
      intensity: 0.045,
      luminanceThreshold: 0.97,
      luminanceSmoothing: 0.28,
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
