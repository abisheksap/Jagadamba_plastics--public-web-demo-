import * as THREE from 'three';

// A small photographic studio, baked once when the viewer opens. The dark
// gaps between softboxes give satin plastic and metal distinct reflections.
// It is local geometry: no HDR download or continuous postprocessing passes.
export function createProductEnvironment(renderer: THREE.WebGLRenderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color().setRGB(.32, .32, .32);
  const panel = (position: [number, number, number], width: number, height: number, intensity: number) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(intensity, intensity, intensity), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(...position); mesh.lookAt(0, 0, 0); studio.add(mesh);
  };
  panel([-3.5, 1, 4], 2.2, 5.5, 6);
  panel([4, 1.5, 2], 3, 4.5, 3);
  panel([1, 3.5, -4], 2.5, 3, 5);
  panel([0, 5, 0], 3.5, 3.5, 2);
  panel([0, 1, 6], 5, 4, 1.2);
  panel([-1, 2, -5], 4, 2, 3);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(studio, .025);
  studio.traverse(object => {
    if (object instanceof THREE.Mesh) { object.geometry.dispose(); object.material.dispose(); }
  });
  pmrem.dispose();
  return environment;
}

// Tiny roughness and normal variation catches light like a moulded surface.
// A shared 64 KB texture is generated locally and mipmapped to avoid shimmer.
export function createMouldedFinish(renderer: THREE.WebGLRenderer) {
  const size = 128, data = new Uint8Array(size * size * 4);
  let seed = 7919;
  for (let i = 0; i < size * size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = (seed >>> 16) / 65535;
    data[i * 4] = 112 + Math.round(grain * 32);
    data[i * 4 + 1] = 224 + Math.round(grain * 30);
    data[i * 4 + 2] = 255; data[i * 4 + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6); texture.generateMipmaps = true;
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}
