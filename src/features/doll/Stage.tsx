/**
 * Lighting & environment shared by every doll view: a soft studio key light,
 * warm fill, cool rim and a locally generated room environment for the satin
 * reflections (no downloaded HDRs).
 */
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function SoftEnvironment({ intensity = 0.4 }: { intensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, intensity]);
  return null;
}

/** Studio lighting for portraits and the lab. */
export function StudioLights({ shadows = true }: { shadows?: boolean }) {
  return (
    <>
      <hemisphereLight args={['#fff3e6', '#d9c2b4', 0.55]} />
      <directionalLight
        position={[1.6, 3.2, 2.6]}
        intensity={1.55}
        color="#fff4e6"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1}
        shadow-camera-right={1}
        shadow-camera-top={1.4}
        shadow-camera-bottom={-0.4}
        shadow-bias={-0.0004}
        shadow-radius={6}
      />
      <directionalLight position={[-2.2, 1.4, 1.2]} intensity={0.7} color="#ffe2d6" />
      <directionalLight position={[-0.6, 1.8, -2.5]} intensity={1.1} color="#dfe9ff" />
    </>
  );
}
