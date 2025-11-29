import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const PortalLoading: React.FC = () => {
  const portalRef = useRef<THREE.Group>(null);
  const ringRefs = useRef<THREE.Mesh[]>([]);
  const particlesRef = useRef<THREE.Points>(null);

  useFrame((state) => {
    const time = state.clock.getElapsedTime();

    // Rotate portal
    if (portalRef.current) {
      portalRef.current.rotation.z = time * 0.8;
    }

    // Animate rings
    ringRefs.current.forEach((ring, i) => {
      if (ring) {
        ring.rotation.z = time * (i % 2 === 0 ? 1.5 : -1.5);
        ring.scale.setScalar(1 + Math.sin(time * 2 + i) * 0.15);
      }
    });

    // Animate particles
    if (particlesRef.current) {
      particlesRef.current.rotation.z = time * 0.5;
      const positions = particlesRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < positions.length; i += 3) {
        positions[i + 2] = Math.sin(time * 2 + i * 0.1) * 3;
      }
      particlesRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  // Create particle geometry
  const particleCount = 300;
  const particlePositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const angle = (i / particleCount) * Math.PI * 2;
    const radius = 5 + Math.random() * 3;
    particlePositions[i * 3] = Math.cos(angle) * radius;
    particlePositions[i * 3 + 1] = Math.sin(angle) * radius;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 6;
  }

  return (
    <group ref={portalRef} position={[0, 0, 0]}>
      {/* Outer glow rings */}
      {[7, 6, 5, 4].map((radius, i) => (
        <mesh key={i} ref={(el) => { if (el) ringRefs.current[i] = el; }}>
          <ringGeometry args={[radius - 0.2, radius, 64]} />
          <meshBasicMaterial
            color={i % 2 === 0 ? "#00ffff" : "#ff00ff"}
            transparent
            opacity={0.6 - i * 0.1}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Center vortex */}
      <mesh>
        <circleGeometry args={[3.5, 64]} />
        <meshBasicMaterial
          color="#000033"
          transparent
          opacity={0.95}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Particles */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={particleCount}
            array={particlePositions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial size={0.15} color="#00ffff" transparent opacity={0.8} />
      </points>

      {/* Inner energy swirl */}
      <mesh rotation={[0, 0, Math.PI / 4]}>
        <torusGeometry args={[2, 0.3, 16, 100]} />
        <meshBasicMaterial color="#ff00ff" transparent opacity={0.7} />
      </mesh>
    </group>
  );
};

export default PortalLoading;
