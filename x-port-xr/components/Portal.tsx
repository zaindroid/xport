import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface PortalProps {
  position?: [number, number, number];
  onEnter?: () => void;
}

const Portal: React.FC<PortalProps> = ({ position = [0, 0, -10], onEnter }) => {
  const portalRef = useRef<THREE.Group>(null);
  const ringRefs = useRef<THREE.Mesh[]>([]);
  const particlesRef = useRef<THREE.Points>(null);

  useFrame((state) => {
    const time = state.clock.getElapsedTime();

    // Rotate portal rings
    if (portalRef.current) {
      portalRef.current.rotation.z = time * 0.5;
    }

    // Animate individual rings
    ringRefs.current.forEach((ring, i) => {
      if (ring) {
        ring.rotation.z = time * (i % 2 === 0 ? 1 : -1) * 0.3;
        ring.scale.setScalar(1 + Math.sin(time + i) * 0.1);
      }
    });

    // Animate particles
    if (particlesRef.current) {
      particlesRef.current.rotation.z = time * 0.2;
      const positions = particlesRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < positions.length; i += 3) {
        positions[i + 2] = Math.sin(time + i * 0.1) * 2;
      }
      particlesRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  // Create particle geometry
  const particleCount = 200;
  const particlePositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const angle = (i / particleCount) * Math.PI * 2;
    const radius = 3 + Math.random() * 2;
    particlePositions[i * 3] = Math.cos(angle) * radius;
    particlePositions[i * 3 + 1] = Math.sin(angle) * radius;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 4;
  }

  return (
    <group ref={portalRef} position={position}>
      {/* Outer glow */}
      <mesh>
        <ringGeometry args={[4.5, 5.5, 64]} />
        <meshBasicMaterial color="#00ffff" transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>

      {/* Main portal rings */}
      {[3.5, 3, 2.5, 2].map((radius, i) => (
        <mesh key={i} ref={(el) => { if (el) ringRefs.current[i] = el; }}>
          <ringGeometry args={[radius - 0.1, radius, 64]} />
          <meshBasicMaterial
            color={i % 2 === 0 ? "#00ffff" : "#ff00ff"}
            transparent
            opacity={0.7 - i * 0.1}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Center portal vortex */}
      <mesh>
        <circleGeometry args={[2, 64]} />
        <meshBasicMaterial color="#000033" transparent opacity={0.9} side={THREE.DoubleSide} />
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
        <pointsMaterial size={0.1} color="#00ffff" transparent opacity={0.8} />
      </points>

      {/* Interactive hitbox */}
      <mesh
        onClick={onEnter}
        onPointerEnter={(e) => { document.body.style.cursor = 'pointer'; }}
        onPointerLeave={(e) => { document.body.style.cursor = 'default'; }}
      >
        <circleGeometry args={[3.5, 32]} />
        <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>

      {/* Portal label */}
      <Html position={[0, -5, 0]} center>
        <div className="text-cyan-400 font-mono text-sm animate-pulse pointer-events-none">
          ENTER PORTAL
        </div>
      </Html>
    </group>
  );
};

export default Portal;
