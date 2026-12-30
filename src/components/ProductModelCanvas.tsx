import { ProductImage } from "./ProductImage";
import { useEffect, useId, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createMouldedFinish, createProductEnvironment } from './productStudio';
import { createProductClarity, productPixelRatio } from './productClarity';
import type { ProductModel } from '../data/productModels';

interface Controls { turn: (horizontal: number, vertical?: number) => void; zoom: (factor: number) => void; reset: () => void }
function disposeModel(object: THREE.Object3D) {
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
  });
}

export default function ProductModelCanvas({ model, image, name }: { model: ProductModel; image: string; name: string }) {
  const host = useRef<HTMLDivElement>(null);
  const actions = useRef<Controls>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const instructions = useId();

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let alive = true, raf = 0, root: THREE.Object3D | undefined;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); }
    catch { setStatus('error'); return; }
    setStatus('loading');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const canvas = renderer.domElement;
    canvas.tabIndex = 0; canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', name+', interactive 3D model');
    canvas.setAttribute('aria-describedby', instructions);
    element.appendChild(canvas);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(model.fov ?? 35, 1, .1, 100);
    const clarity = createProductClarity(renderer);
    camera.zoom = model.zoom ?? 1;
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = .12;
    controls.rotateSpeed = .7; controls.zoomSpeed = .7;
    controls.minPolarAngle = .08; controls.maxPolarAngle = Math.PI - .08;
    const environment = createProductEnvironment(renderer);
    const mouldedFinish = createMouldedFinish(renderer);
    scene.environment = environment.texture; scene.environmentIntensity = .65;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9ba1a8, .18));
    const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(-3.5,5,5); scene.add(key);
    const shadowResolution = window.matchMedia('(max-width: 600px)').matches ? 1024 : 2048;
    key.castShadow=true; key.shadow.mapSize.set(shadowResolution,shadowResolution);
    Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:15});
    key.shadow.bias=-.00008; key.shadow.normalBias=.002; key.shadow.radius=6;
    key.shadow.intensity=.82;
    key.shadow.camera.updateProjectionMatrix();
    const fill = new THREE.DirectionalLight(0xffffff, .3); fill.position.set(4,1,3); scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, .75); rim.position.set(2,4,-4); scene.add(rim);
    const shadowCanvas=document.createElement('canvas'); shadowCanvas.width=128; shadowCanvas.height=128;
    const shadowContext=shadowCanvas.getContext('2d')!;
    const gradient=shadowContext.createRadialGradient(64,64,8,64,64,64);
    gradient.addColorStop(0,'rgba(16,43,70,.16)'); gradient.addColorStop(.45,'rgba(16,43,70,.09)'); gradient.addColorStop(1,'rgba(16,43,70,0)');
    shadowContext.fillStyle=gradient; shadowContext.fillRect(0,0,128,128);
    const shadowTexture=new THREE.CanvasTexture(shadowCanvas);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4,4), new THREE.MeshBasicMaterial({ map:shadowTexture,transparent:true,depthWrite:false }));
    floor.rotation.x=-Math.PI/2; scene.add(floor);
    const contact=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.ShadowMaterial({color:0x243b4b,opacity:.055}));
    contact.rotation.x=-Math.PI/2;contact.receiveShadow=true;scene.add(contact);
    const render = () => {
      raf = 0;
      if (!alive || document.hidden) return;
      controls.update(); clarity.render(scene, camera);
    };
    const invalidate = () => { if (alive && !raf) raf = requestAnimationFrame(render); };
    controls.addEventListener('change', invalidate);
    let fitDistance = 1, radius = 1.7, hasModel = false;
    const direction = new THREE.Vector3().fromArray(model.viewFrom ?? [.28,.30,1]).normalize();
    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setPixelRatio(productPixelRatio(width, height, window.devicePixelRatio, window.matchMedia('(max-width: 600px)').matches));
      renderer.setSize(width,height,false); clarity.resize(); camera.aspect=width/height; camera.updateProjectionMatrix();
      const fov=Math.min(THREE.MathUtils.degToRad(camera.fov/2), Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect));
      const distance=radius/Math.sin(fov)*1.05;
      if (hasModel) camera.position.multiplyScalar(distance/fitDistance);
      else camera.position.copy(direction).multiplyScalar(distance);
      fitDistance=distance; controls.minDistance=distance*.48; controls.maxDistance=distance*2.3;
      controls.update(); controls.saveState(); invalidate();
    };
    const observer = new ResizeObserver(resize); observer.observe(element);
    const fail = () => { if (alive) setStatus('error'); };
    const contextLost = (event: Event) => { event.preventDefault(); fail(); };
    canvas.addEventListener('webglcontextlost',contextLost);
    document.addEventListener('visibilitychange',invalidate);
    const spherical = new THREE.Spherical();
    actions.current = {
      turn: (horizontal, vertical=0) => {
        spherical.setFromVector3(camera.position.clone().sub(controls.target));
        spherical.theta+=horizontal; spherical.phi=THREE.MathUtils.clamp(spherical.phi+vertical,.1,Math.PI-.1);
        camera.position.setFromSpherical(spherical).add(controls.target); controls.update(); invalidate();
      },
      zoom: factor => {
        const delta=camera.position.clone().sub(controls.target);
        delta.setLength(THREE.MathUtils.clamp(delta.length()*factor,controls.minDistance,controls.maxDistance));
        camera.position.copy(controls.target).add(delta); controls.update(); invalidate();
      },
      reset: () => { controls.reset(); controls.target.set(0,0,0); camera.position.copy(direction).multiplyScalar(fitDistance); controls.update(); invalidate(); },
    };
    const keyboard = (event: KeyboardEvent) => {
      const keys: Record<string, () => void> = {
        ArrowLeft:()=>actions.current?.turn(-.18), ArrowRight:()=>actions.current?.turn(.18),
        ArrowUp:()=>actions.current?.turn(0,-.18), ArrowDown:()=>actions.current?.turn(0,.18),
        '+':()=>actions.current?.zoom(.85), '=':()=>actions.current?.zoom(.85), '-':()=>actions.current?.zoom(1.18),
        r:()=>actions.current?.reset(), R:()=>actions.current?.reset(), Home:()=>actions.current?.reset(),
      };
      if (keys[event.key]) { event.preventDefault(); keys[event.key](); }
    };
    canvas.addEventListener('keydown',keyboard);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => { controller.abort(); fail(); },20000);
    resize();
    (async () => {
      try {
        const response=await fetch(model.src,{signal:controller.signal});
        if(!response.ok) throw new Error('Model unavailable');
        const gltf=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
        if(!alive) { disposeModel(gltf.scene); return; }
        root=gltf.scene;
        const finished = new Set<THREE.Material>();
        root.traverse(part=>{if(part instanceof THREE.Mesh) {
          const printed=part.material instanceof THREE.Material && part.material.name==='Brand mark';
          part.castShadow=!printed&&!part.userData.branding;
          part.receiveShadow=!printed;
          for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
            if (finished.has(material)) continue;
            if (material instanceof THREE.MeshStandardMaterial && material.metalness > .5) material.envMapIntensity = 1.45;
            if (material instanceof THREE.MeshPhysicalMaterial && material.metalness < .1 && part.geometry.hasAttribute('uv')) {
              material.roughnessMap = mouldedFinish; material.roughness *= 1.067;
              material.bumpMap = mouldedFinish; material.bumpScale = .00075;
            }
            finished.add(material);
          }
        }});
        let box=new THREE.Box3().setFromObject(root);
        root.scale.multiplyScalar(2.7/Math.max(...box.getSize(new THREE.Vector3()).toArray()));
        box=new THREE.Box3().setFromObject(root); root.position.sub(box.getCenter(new THREE.Vector3()));
        scene.add(root); box=new THREE.Box3().setFromObject(root); floor.position.y=box.min.y-.015;
        contact.position.y=floor.position.y+.002;
        radius=box.getBoundingSphere(new THREE.Sphere()).radius; resize(); hasModel=true;
        setStatus('ready'); invalidate();
      } catch { fail(); }
      finally { window.clearTimeout(timeout); }
    })();
    return () => {
      alive=false; controller.abort(); window.clearTimeout(timeout); cancelAnimationFrame(raf); observer.disconnect();
      controls.dispose(); actions.current=undefined;
      canvas.removeEventListener('keydown',keyboard); canvas.removeEventListener('webglcontextlost',contextLost);
      document.removeEventListener('visibilitychange',invalidate);
      if(root) disposeModel(root); floor.geometry.dispose(); (floor.material as THREE.Material).dispose();
      contact.geometry.dispose();contact.material.dispose();key.shadow.map?.dispose();
      clarity.dispose(); environment.dispose(); mouldedFinish.dispose(); shadowTexture.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    };
  }, [model.src, model.viewFrom, model.fov, model.zoom, name, instructions, attempt]);

  return <div className="model-viewer" data-model-status={status}>
    <div className="model-canvas" ref={host} hidden={status==='error'} />
    {status==='loading' && <div className="model-loading" role="status"><span className="model-spinner" />Opening 3D view…</div>}
    {status==='error' && <div className="model-unavailable" role="status">
      <ProductImage src={image} alt={name} /><p>3D couldn’t load on this device. You can still explore the product photo.</p>
      <button type="button" onClick={()=>setAttempt(value=>value+1)}>Try 3D again</button>
    </div>}
    {status==='ready' && <figure className="model-reference"><ProductImage src={image} alt={'Original photo of '+name}/><figcaption>Original photo</figcaption></figure>}
    <div className="model-tools" aria-label="3D view controls">
      <span id={instructions}>Drag to rotate · Scroll or pinch to zoom<span className="sr-only">. Keyboard: arrow keys rotate, plus and minus zoom, R resets.</span></span>
      <div>
        <button type="button" aria-label="Rotate model left" disabled={status!=='ready'} onClick={()=>actions.current?.turn(-.3)}>↶</button>
        <button type="button" aria-label="Rotate model right" disabled={status!=='ready'} onClick={()=>actions.current?.turn(.3)}>↷</button>
        <button type="button" aria-label="Zoom in" disabled={status!=='ready'} onClick={()=>actions.current?.zoom(.83)}>+</button>
        <button type="button" aria-label="Zoom out" disabled={status!=='ready'} onClick={()=>actions.current?.zoom(1.2)}>−</button>
        <button type="button" className="model-reset" disabled={status!=='ready'} onClick={()=>actions.current?.reset()}>Reset</button>
      </div>
    </div>
  </div>;
}
