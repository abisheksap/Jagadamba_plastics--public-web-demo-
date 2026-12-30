import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Render small moulding details above screen resolution, with a fixed pixel
// budget so a large display cannot allocate an unbounded 3D framebuffer.
export function productPixelRatio(width: number, height: number, deviceRatio: number, compact: boolean) {
  const preferred = Math.min(compact ? 2 : 2.5, Math.max(1.5, deviceRatio));
  return Math.min(preferred, Math.sqrt((compact ? 650_000 : 1_800_000) / Math.max(1, width * height)));
}

export function createProductClarity(renderer: THREE.WebGLRenderer) {
  // Devices without a floating-point colour target retain native MSAA.
  if (!renderer.extensions.has('EXT_color_buffer_float')) return {
    render: (scene: THREE.Scene, camera: THREE.Camera) => renderer.render(scene, camera),
    resize: () => {}, dispose: () => {},
  };
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const supportedSamples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array;
  // Some mobile drivers expose 4x MSAA without 2x. Keep the supported mode
  // and bound mobile memory through the smaller framebuffer pixel budget.
  const samples = Array.from(supportedSamples ?? []).filter(value => value <= 4).reduce((highest, value) => Math.max(highest, value), 0);
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, resolveDepthBuffer: false });
  target.texture.name = 'Product detail colour';
  const output = new OutputPass();
  output.renderToScreen = true;
  output.uniforms.texelSize = { value: new THREE.Vector2(1, 1) };
  output.material.fragmentShader = output.material.fragmentShader
    .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform vec2 texelSize;')
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );', `
      vec4 centre = texture2D(tDiffuse, vUv);
      vec4 north = texture2D(tDiffuse, vUv + vec2(0., texelSize.y));
      vec4 south = texture2D(tDiffuse, vUv - vec2(0., texelSize.y));
      vec4 east = texture2D(tDiffuse, vUv + vec2(texelSize.x, 0.));
      vec4 west = texture2D(tDiffuse, vUv - vec2(texelSize.x, 0.));
      vec3 low = min(centre.rgb, min(min(north.rgb, south.rgb), min(east.rgb, west.rgb)));
      vec3 high = max(centre.rgb, max(max(north.rgb, south.rgb), max(east.rgb, west.rgb)));
      vec3 detail = centre.rgb - .25 * (north.rgb + south.rgb + east.rgb + west.rgb);
      float coverage = min(centre.a, min(min(north.a, south.a), min(east.a, west.a)));
      // Restrict enhancement to opaque interiors and existing local colours:
      // transparent silhouettes, source colours and soft shadows stay clean.
      gl_FragColor = vec4(mix(centre.rgb, clamp(centre.rgb + .3 * detail, low, high), smoothstep(.98, 1., coverage)), centre.a);
    `)
    // Resolved MSAA pixels and transparent shadows contain premultiplied
    // linear RGB. Convert straight colours, then restore canvas coverage.
    .replace('// tone mapping', 'gl_FragColor.rgb /= max(gl_FragColor.a, .00001);\n// tone mapping')
    .replace(/\}\s*$/, 'gl_FragColor.rgb *= gl_FragColor.a;\n}');
  return {
    render: (scene: THREE.Scene, camera: THREE.Camera) => {
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      output.render(renderer, target, target, 0, false);
    },
    resize: () => {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      target.setSize(size.x, size.y);
      output.uniforms.texelSize.value.set(1 / size.x, 1 / size.y);
    },
    dispose: () => { target.dispose(); output.dispose(); },
  };
}
