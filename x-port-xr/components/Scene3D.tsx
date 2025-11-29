import React, { useRef, useEffect, useState } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { OrbitControls, Stars, Text, Html } from '@react-three/drei';
import { XR, createXRStore } from '@react-three/xr';
import * as THREE from 'three';
import PortalLoading from './PortalLoading';

interface Scene3DProps {
  imageUrl: string | null;
  isGenerating: boolean;
}

const SphereView = ({ imageUrl }: { imageUrl: string }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const texture = useLoader(THREE.TextureLoader, imageUrl);
  
  useEffect(() => {
    if (texture) {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
    }
  }, [texture]);

  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.05; // Slow rotation
    }
  });

  return (
    <mesh ref={meshRef} scale={[-1, 1, 1]}>
      <sphereGeometry args={[500, 60, 40]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} />
    </mesh>
  );
};

const Placeholder = ({ isGenerating }: { isGenerating?: boolean }) => (
  <group>
    <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
    <mesh>
      <sphereGeometry args={[500, 60, 40]} />
      <meshBasicMaterial color="#050510" side={THREE.BackSide} />
    </mesh>
    <gridHelper args={[100, 100, 0x00ffff, 0x222222]} position={[0, -10, 0]} />

    {isGenerating ? (
      <>
        <PortalLoading />
        <Html position={[0, -10, 0]} transform center>
          <div className="text-cyan-400 text-center font-mono animate-pulse">
            <h1 className="text-4xl font-bold tracking-widest mb-2">GENERATING PORTAL</h1>
            <p className="text-lg opacity-70">Constructing destination...</p>
          </div>
        </Html>
      </>
    ) : (
      <Html position={[0, 0, -20]} transform center>
        <div className="text-cyan-400 text-center font-mono animate-pulse">
          <h1 className="text-6xl font-bold tracking-widest mb-4">X-PORT READY</h1>
          <p className="text-xl opacity-70">INITIATING VISUAL CORTEX...</p>
        </div>
      </Html>
    )}
  </group>
);

const xrStore = createXRStore();

const Scene3D: React.FC<Scene3DProps> = ({ imageUrl, isGenerating }) => {
  return (
    <div className="absolute inset-0 z-0 bg-black">
      <Canvas camera={{ position: [0, 0, 0.1], fov: 75 }}>
        <XR store={xrStore}>
          {imageUrl && !isGenerating ? (
             <React.Suspense fallback={<Placeholder isGenerating={isGenerating} />}>
               <SphereView imageUrl={imageUrl} />
             </React.Suspense>
          ) : (
            <Placeholder isGenerating={isGenerating} />
          )}
          <OrbitControls
              enableZoom={false}
              enablePan={false}
              rotateSpeed={-0.5}
              autoRotate={isGenerating}
              autoRotateSpeed={2}
          />
        </XR>
      </Canvas>

      {/* VR Button */}
      <button
        onClick={() => xrStore.enterVR()}
        className="absolute bottom-8 left-8 z-50 bg-purple-500/20 hover:bg-purple-500/40 backdrop-blur-md border border-purple-500/50 text-purple-300 px-6 py-3 rounded-lg font-mono text-sm transition-all shadow-[0_0_20px_rgba(168,85,247,0.3)] hover:shadow-[0_0_30px_rgba(168,85,247,0.5)]"
      >
        🥽 ENTER VR MODE
      </button>
    </div>
  );
};

export default Scene3D;
