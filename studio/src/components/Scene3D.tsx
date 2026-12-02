import React, { useEffect, useMemo, useState } from "react";
import { ThreeCanvas } from "@remotion/three";
import {
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Group } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

interface Scene3DProps {
  variant?: "monolith" | "orbit" | "matrix" | "glb";
  accent?: string;
  offsetX?: number;
  glbFile?: string;
}

const LoadedGlbModel: React.FC<{ glbFile: string }> = ({ glbFile }) => {
  const [sceneObj, setSceneObj] = useState<Group | null>(null);
  const [handle] = useState(() => delayRender(`Loading GLB ${glbFile}`));

  useEffect(() => {
    const loader = new GLTFLoader();
    loader.load(
      staticFile(glbFile),
      (gltf) => {
        setSceneObj(gltf.scene);
        continueRender(handle);
      },
      undefined,
      () => {
        // Fallback silently so render never hangs if GLB wasn't generated yet
        setSceneObj(null);
        continueRender(handle);
      }
    );
  }, [glbFile, handle]);

  if (!sceneObj) {
    return null;
  }
  return <primitive object={sceneObj} scale={[0.92, 0.92, 0.92]} />;
};

/**
 * Deterministic, frame-accurate Three.js 3D architectural backdrop (v3).
 * Supports real Blender-exported PBR .glb models (variant="glb") alongside procedural scenes.
 * Strictly driven by useCurrentFrame() — zero useFrame() loops.
 */
export const Scene3D: React.FC<Scene3DProps> = ({
  variant = "glb",
  accent = "#E64002",
  offsetX = 1.9,
  glbFile = "hero_monolith.glb",
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 80, mass: 1 },
  });

  const t = frame / fps;
  const rotY = t * 0.55;
  const rotX = Math.sin(t * 0.45) * 0.16;

  // Deterministic satellite nodes
  const nodes = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; size: number; isAccent: boolean; phase: number }> = [];
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const r = 1.9 + (i % 3) * 0.55;
      const y = ((i % 5) - 2) * 0.45;
      arr.push({
        x: Math.cos(angle) * r,
        y,
        z: Math.sin(angle) * r,
        size: i % 4 === 0 ? 0.16 : 0.09,
        isAccent: i % 3 === 0,
        phase: i * 0.7,
      });
    }
    return arr;
  }, []);

  const scaleIn = interpolate(enter, [0, 1], [0.72, 1]);

  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ position: [0, 0.5, 6.2], fov: 38 }}
      style={{ position: "absolute", inset: 0 }}
    >
      <hemisphereLight args={["#E2E8F0", "#0B0C10", 0.9]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[6, 8, 6]} intensity={2.6} color="#ffffff" />
      <directionalLight position={[-5, 4, 5]} intensity={1.2} color="#CBD5E1" />
      <pointLight position={[-4, -2, 4]} intensity={3.8} color={accent} distance={18} />
      <pointLight position={[4, 3, -3]} intensity={2.0} color="#93C5FD" distance={18} />

      <group position={[offsetX, 0, 0]} scale={[scaleIn, scaleIn, scaleIn]} rotation={[rotX, rotY, 0]}>
        {variant === "glb" && <LoadedGlbModel glbFile={glbFile} />}

        {variant === "monolith" && (
          <>
            <mesh position={[0, 0.78, 0]} rotation={[0, t * 0.35, 0]}>
              <boxGeometry args={[1.25, 0.24, 1.25]} />
              <meshStandardMaterial
                color={accent}
                emissive={accent}
                emissiveIntensity={0.55}
                metalness={0.25}
                roughness={0.25}
              />
            </mesh>
            <mesh position={[0, 0.0, 0]} rotation={[0, -t * 0.22, 0]}>
              <boxGeometry args={[1.85, 0.26, 1.85]} />
              <meshStandardMaterial color="#343A4D" metalness={0.45} roughness={0.28} />
            </mesh>
            <mesh position={[0, -0.78, 0]} rotation={[0, t * 0.18, 0]}>
              <boxGeometry args={[2.45, 0.28, 2.45]} />
              <meshStandardMaterial color="#232836" metalness={0.42} roughness={0.32} />
            </mesh>
            <mesh rotation={[0.35, t * 0.25, 0.15]}>
              <octahedronGeometry args={[2.15, 0]} />
              <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.14} />
            </mesh>
            <mesh rotation={[Math.PI / 2.6, 0.3, t * 0.4]}>
              <torusGeometry args={[2.55, 0.025, 16, 96]} />
              <meshStandardMaterial color="#D4D7E0" metalness={0.95} roughness={0.15} />
            </mesh>
            <mesh rotation={[-Math.PI / 3.2, -0.4, -t * 0.55]}>
              <torusGeometry args={[2.0, 0.018, 16, 96]} />
              <meshStandardMaterial
                color={accent}
                emissive={accent}
                emissiveIntensity={1.1}
                metalness={0.4}
                roughness={0.2}
              />
            </mesh>
          </>
        )}

        {variant === "orbit" && (
          <>
            <mesh rotation={[t * 0.3, t * 0.5, 0]}>
              <icosahedronGeometry args={[1.25, 1]} />
              <meshStandardMaterial color="#343A4D" metalness={0.45} roughness={0.28} flatShading />
            </mesh>
            <mesh rotation={[t * 0.3, t * 0.5, 0]}>
              <icosahedronGeometry args={[1.38, 1]} />
              <meshBasicMaterial color={accent} wireframe transparent opacity={0.5} />
            </mesh>
            <mesh rotation={[Math.PI / 2.2, 0.2, t * 0.6]}>
              <torusGeometry args={[2.2, 0.028, 16, 96]} />
              <meshStandardMaterial color="#E5E7EB" metalness={0.85} roughness={0.18} />
            </mesh>
          </>
        )}

        {variant === "matrix" && (
          <>
            {[-1, 0, 1].map((gx) =>
              [-1, 0, 1].map((gy) => {
                const isCenter = gx === 0 && gy === 0;
                const zWave = Math.sin(t * 2.2 + gx * 0.9 + gy * 0.9) * 0.32;
                return (
                  <mesh key={`${gx}_${gy}`} position={[gx * 0.85, gy * 0.85, zWave]}>
                    <boxGeometry args={[0.56, 0.56, 0.56]} />
                    <meshStandardMaterial
                      color={isCenter ? accent : "#383F54"}
                      emissive={isCenter ? accent : "#101420"}
                      emissiveIntensity={isCenter ? 0.75 : 0.25}
                      metalness={0.42}
                      roughness={0.28}
                    />
                  </mesh>
                );
              })
            )}
          </>
        )}

        {variant !== "glb" &&
          nodes.map((n, idx) => {
            const bob = Math.sin(t * 1.8 + n.phase) * 0.14;
            return (
              <mesh
                key={idx}
                position={[n.x, n.y + bob, n.z]}
                rotation={[t * 0.8 + n.phase, t * 0.6, 0]}
              >
                <boxGeometry args={[n.size, n.size, n.size]} />
                <meshStandardMaterial
                  color={n.isAccent ? accent : "#E2E5EE"}
                  emissive={n.isAccent ? accent : "#ffffff"}
                  emissiveIntensity={n.isAccent ? 1.2 : 0.2}
                  metalness={0.5}
                  roughness={0.2}
                />
              </mesh>
            );
          })}
      </group>
    </ThreeCanvas>
  );
};
