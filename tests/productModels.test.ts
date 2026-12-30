import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRODUCT_MODEL_IDS, productModelFor } from '../src/data/productModels';
import { PRODUCT_MODEL_CATALOG } from '../src/data/productModelCatalog';
import { productImageFor } from '../src/data/productImages';
import { SEED_PRODUCTS } from '../src/data/seedCatalog';
import { DoubleSide, Mesh, Raycaster, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

describe('shipped product models',()=>{
  it('matches supported photo references after Convex assigns database IDs',()=>{
    const hosted=SEED_PRODUCTS.map((product,index)=>({...product,id:'database-id-'+index,image:productImageFor(product)}));
    const supported=hosted.filter(product=>productModelFor(product));
    expect(supported.map(product=>product.name).sort()).toEqual(PRODUCT_MODEL_CATALOG.filter(entry=>hosted.some(product=>product.name===entry.label)).map(entry=>entry.label).sort());
    expect(supported.length).toBeGreaterThan(44);
    expect(supported.map(product=>product.name)).toEqual(expect.arrayContaining(['Concealed Valve','CPVC Triple Brass Elbow','PVC Multi Floor Trap','PVC Nahani Trap','PVC Bend 87.5°','PVC Door Bend 87.5°','PVC Reducer']));
    expect(productModelFor({id:'db-reducer',name:'CPVC Reducer (Coupler)',category:'CPVC Fittings'})).toBeUndefined();
    expect(productModelFor({id:'db-pvc',name:'CPVC Coupler',category:'PVC Fittings'})).toBeUndefined();
  });
  it('embeds readable branding in both tanks without external texture requests',()=>{
    for(const id of ['water-tank','black-tank']) {
      const model=productModelFor({id})!;
      const bytes=readFileSync('public'+new URL(model.src,'http://local').pathname);
      const jsonLength=bytes.readUInt32LE(12);
      const gltf=JSON.parse(bytes.subarray(20,20+jsonLength).toString());
      const body=gltf.nodes.find((node:{name?:string})=>node.name?.includes('Seven-band body'));
      expect(body).toBeDefined();
      const brand=gltf.materials.find((material:{name:string})=>material.name==='Brand mark');
      expect(brand.pbrMetallicRoughness.baseColorTexture.index).toBe(0);
      const image=gltf.images[0], view=gltf.bufferViews[image.bufferView];
      const png=bytes.subarray(28+jsonLength+view.byteOffset,28+jsonLength+view.byteOffset+view.byteLength);
      expect(png.subarray(1,4).toString()).toBe('PNG');
      expect(png.readUInt32BE(16)).toBeGreaterThanOrEqual(250);
      expect(png.readUInt32BE(20)).toBeGreaterThanOrEqual(75);
    }
  });
  it('keeps moulded branding attached to the product surface in every fitting asset',()=>{
    const fittings=new Set(PRODUCT_MODEL_CATALOG.filter(entry=>entry.category.endsWith('Fittings')).map(entry=>entry.src));
    expect(fittings.size).toBe(34);
    for(const src of fittings) {
      const bytes=readFileSync('public'+new URL(src,'http://local').pathname);
      const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
      const marks=gltf.nodes.filter((node:{extras?:{branding?:string}})=>node.extras?.branding==='JP / Jagadamba');
      expect(marks,src).toHaveLength(1);
      const mark=marks[0], index=gltf.nodes.indexOf(mark);
      expect(mark.extras).toMatchObject({source:'supplied company artwork',method:'surface-conforming embossed geometry'});
      // Parenting to a moulding keeps the mark attached during rotation and in exported files.
      const surface=gltf.nodes.find((node:{mesh?:number;children?:number[]})=>node.mesh!==undefined&&node.children?.includes(index));
      expect(surface,src).toBeDefined();
      const base=gltf.materials[gltf.meshes[surface.mesh].primitives[0].material].pbrMetallicRoughness;
      for(const primitive of gltf.meshes[mark.mesh].primitives) {
        const position=gltf.accessors[primitive.attributes.POSITION];
        expect(position.count,src).toBeGreaterThan(100);
        expect(position.max.every((value:number,axis:number)=>value>position.min[axis]),src).toBe(true);
        expect(gltf.accessors[primitive.indices].count,src).toBeGreaterThan(300);
        const moulding=gltf.materials[primitive.material].pbrMetallicRoughness;
        expect(moulding.baseColorTexture).toBeUndefined();
        expect(moulding.metallicFactor).toBe(base.metallicFactor);
        for(let channel=0;channel<3;channel++) {
          const ratio=moulding.baseColorFactor[channel]/base.baseColorFactor[channel];
          expect(ratio,src).toBeGreaterThan(.5);
          expect(ratio,src).toBeLessThanOrEqual(1.05);
        }
      }
    }
  });
  it('retains embedded photograph-derived printing on pipe bundles and single-pipe details',()=>{
    const pipes=PRODUCT_MODEL_CATALOG.filter(entry=>entry.category.endsWith('Pipe'));
    const assets=pipes.flatMap(entry=>{const model=productModelFor({id:entry.id})!;return model.detail?[model.src,model.detail.src]:[model.src];});
    for(const src of new Set(assets)) {
      const bytes=readFileSync('public'+new URL(src,'http://local').pathname);
      const length=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.subarray(20,20+length).toString());
      const print=gltf.materials.find((material:{name:string})=>material.name==='Brand mark');
      expect(print?.pbrMetallicRoughness.baseColorTexture,src).toBeDefined();
      const texture=gltf.textures[print.pbrMetallicRoughness.baseColorTexture.index];
      const image=gltf.images[texture.source],view=gltf.bufferViews[image.bufferView];
      const png=bytes.subarray(28+length+view.byteOffset,28+length+view.byteOffset+view.byteLength);
      expect(png.subarray(1,4).toString(),src).toBe('PNG');
      expect(png.readUInt32BE(16),src).toBeGreaterThan(30);
      expect(png.readUInt32BE(20),src).toBeGreaterThan(100);
    }
  });
  it('includes real brand geometry in downloadable fitting OBJ files',()=>{
    for(const name of ['cpvc-coupler','cpvc-elbow-90']) {
      const obj=readFileSync('public/models/'+name+'.obj','utf8');
      const mark=obj.split('o Embedded JP logo and Jagadamba wordmark\n')[1];
      expect(mark,name).toBeDefined();
      expect(mark.match(/^v /gm)?.length,name).toBeGreaterThan(100);
      expect(mark.match(/^f /gm)?.length,name).toBeGreaterThan(100);
    }
  });
  it('offers 3D only for products with self-contained GLB meshes',()=>{
    expect(productModelFor({id:'unmodelled-product'})).toBeUndefined();
    const assets=PRODUCT_MODEL_IDS.flatMap(id=>{const model=productModelFor({id})!;return model.detail?[model.src,model.detail.src]:[model.src];});
    for(const src of new Set(assets)) {
      const bytes=readFileSync('public'+new URL(src,'http://local').pathname);
      expect(bytes.readUInt32LE(0)).toBe(0x46546c67);
      expect(bytes.readUInt32LE(4)).toBe(2);
      expect(bytes.readUInt32LE(8)).toBe(bytes.length);
      const length=bytes.readUInt32LE(12);
      const gltf=JSON.parse(bytes.subarray(20,20+length).toString());
      expect(gltf.meshes.length).toBeGreaterThan(0);
      expect(gltf.buffers.every((buffer:{uri?:string})=>!buffer.uri)).toBe(true);
      expect((gltf.images??[]).every((image:{bufferView?:number})=>typeof image.bufferView==='number')).toBe(true);
      for(const mesh of gltf.meshes) for(const primitive of mesh.primitives) {
        const position=gltf.accessors[primitive.attributes.POSITION];
        expect(position.count).toBeGreaterThan(20);
        expect(position.min.every(Number.isFinite)).toBe(true);
        expect(position.max.every(Number.isFinite)).toBe(true);
      }
    }
  });
  it('does not pair a replaced photo or unrelated product with an existing mesh',()=>{
    for(const entry of PRODUCT_MODEL_CATALOG) {
      const product={id:'hosted-id',name:entry.label,category:entry.category,image:entry.reference};
      expect(productModelFor(product)?.reference).toBe(entry.reference);
      expect(productModelFor({...product,image:'https://example.com/new-product.png'})).toBeUndefined();
      expect(productModelFor({...product,image:'/images/products-v2/unrelated.png'})).toBeUndefined();
    }
    expect(productModelFor({id:'cpvc-elbow-90',name:'CPVC End Cap',category:'CPVC Fittings'})).toBeUndefined();
    expect(productModelFor({id:'hosted',name:'  CPVC   Elbow 90° ',category:'CPVC Fittings'})).toBe(productModelFor({id:'cpvc-elbow-90'}));
  });
  it('corrects the legacy elbow photo for the socket coupler, preserving uploaded photos',()=>{
    expect(productImageFor({id:'cpvc-coupler',image:'/images/products-v2/cpvc-coupler.png'})).toBe('/images/products-v2/cpvc-socket-coupler.png');
    expect(productImageFor({id:'cpvc-coupler',image:'https://example.com/uploaded.png'})).toBe('https://example.com/uploaded.png');
    expect(productImageFor({id:'database-id',name:'CPVC Coupler',category:'CPVC Fittings',image:'/images/products-v2/cpvc-coupler.png'})).toBe('/images/products-v2/cpvc-socket-coupler.png');
  });
  it('pairs the plain bend, inspection bend and reducer with the corresponding supplied photographs',()=>{
    for(const [name,from,to] of [
      ['PVC Bend 87.5°','pvc-bend-87-5.png','pvc-bend-87-5-b.png'],
      ['PVC Door Bend 87.5°','pvc-bend-87-5-b.png','pvc-bend-87-5.png'],
      ['PVC Reducer','pvc-coupler.png','pvc-socket-plug.png'],
    ]) {
      const product={id:'hosted-id',name,category:'PVC Fittings',image:'/images/products-v2/'+from};
      const image=productImageFor(product);
      expect(image).toBe('/images/products-v2/'+to);
      expect(productModelFor({...product,image})?.reference).toBe(image);
      const custom={...product,image:'https://example.com/custom.png'};
      expect(productImageFor(custom)).toBe(custom.image);
      expect(productModelFor(custom)).toBeUndefined();
    }
  });
  it('offers a separate single-pipe mesh only for photographed pipe bundles',()=>{
    for(const id of ['pvc-pipe','pvc-pipe-commercial','cpvc-pipe-sdr11','hdpe-pipe']) {
      const model=productModelFor({id})!;
      expect(model.detail?.src).not.toBe(model.src);
      expect(model.detail?.src).toMatch(/-single\.glb\?v=/);
      expect(model.detail?.viewFrom.every(Number.isFinite)).toBe(true);
    }
    for(const id of ['pvc-coupler','cpvc-coupler','water-tank','borewell-casing-pipe','ug-drainage-pipe']) expect(productModelFor({id})?.detail).toBeUndefined();
  });
  it('keeps tee sockets, the tapered Nahani outlet and both P-trap shoulders open',async()=>{
    const upper={origin:[0,1.3,0],direction:[0,-1,0],far:1.3};
    const right={origin:[1.4,.03,0],direction:[-1,0,0],far:1.4};
    const cases=[
      {id:'pvc-single-tee',rays:[upper,right]},
      {id:'pvc-double-tee',rays:[upper,right,{origin:[-1.4,.03,0],direction:[1,0,0],far:1.4}]},
      {id:'pvc-nahani-trap',rays:[{origin:[1.8,-.08,0],direction:[-1,0,0],far:1.8}]},
      {id:'pvc-p-trap',rays:[{origin:[-.85,1,0],direction:[0,-1,0],far:.75},{origin:[1.8,.47,0],direction:[-1,0,0],far:1.1}]},
    ];
    for(const {id,rays} of cases) {
      const bytes=readFileSync('public'+new URL(productModelFor({id})!.src,'http://local').pathname);
      const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
      scene.traverse(part=>{if(part instanceof Mesh)for(const material of Array.isArray(part.material)?part.material:[part.material])material.side=DoubleSide;});
      scene.updateMatrixWorld(true);
      // Check through the socket/neck into the bore, stopping before the far chamber wall or bend.
      for(const {origin,direction,far} of rays) {
        const hits=new Raycaster(new Vector3(...origin),new Vector3(...direction),0,far).intersectObject(scene,true);
        expect(hits,id+' from '+origin.join(',')).toHaveLength(0);
      }
    }
  });
  it('keeps all four multi-floor sockets open and the photographed half-deck above the closed chamber floor',async()=>{
    const model=productModelFor({id:'pvc-multi-floor-trap'})!;
    const bytes=readFileSync('public'+new URL(model.src,'http://local').pathname);
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    scene.traverse(part=>{if(part instanceof Mesh)for(const material of Array.isArray(part.material)?part.material:[part.material])material.side=DoubleSide;});
    scene.updateMatrixWorld(true);
    const cast=(origin:number[],direction:number[],far=5)=>new Raycaster(new Vector3(...origin),new Vector3(...direction),0,far).intersectObject(scene,true);
    for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      expect(cast([x*1.3,-.14,z*1.3],[-x,0,-z],.8)).toHaveLength(0);
    }
    // A point just inside the thin inlet lip must remain open.
    expect(cast([.54,2,0],[0,-1,0],1.6)).toHaveLength(0);
    const deck=cast([-.3,2,.1],[0,-1,0])[0];
    const floor=cast([.3,2,-.1],[0,-1,0])[0];
    expect(deck?.point.y).toBeCloseTo(.30,2);
    expect(floor?.point.y).toBeCloseTo(-.555,2);
  });
  it('keeps the reducer bush bore open and its shallow branding on the flat top flange',async()=>{
    const model=productModelFor({id:'cpvc-reducer-bush'})!;
    const bytes=readFileSync('public'+new URL(model.src,'http://local').pathname);
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    scene.updateMatrixWorld(true);
    for(const x of [0,.333]) {
      expect(new Raycaster(new Vector3(x,2,0),new Vector3(0,-1,0),0,4).intersectObject(scene,true)).toHaveLength(0);
    }
    for(const radius of [.47,.585]) {
      const flange=new Raycaster(new Vector3(radius,2,0),new Vector3(0,-1,0)).intersectObject(scene,true)[0];
      expect(flange.point.y).toBeCloseTo(.571,3);
      expect(flange.normal!.y).toBeGreaterThan(.98);
    }
    for(const y of [.50,.55]) {
      const band=new Raycaster(new Vector3(.8,y,0),new Vector3(-1,0,0),0,.3).intersectObject(scene,true)[0];
      expect(band.point.x).toBeCloseTo(.605,3);
      expect(band.normal!.x).toBeGreaterThan(.998);
    }
    let mark:Mesh|undefined;
    scene.traverse(part=>{if(part instanceof Mesh&&part.userData.branding)mark=part;});
    expect(mark).toBeDefined();
    const positions=mark!.geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++) {
      const radius=Math.hypot(positions.getX(i),positions.getZ(i));
      expect(radius).toBeGreaterThan(.39);
      expect(radius).toBeLessThan(.569);
      expect(positions.getY(i)).toBeGreaterThan(.569);
      expect(positions.getY(i)).toBeLessThan(.574);
    }
  });
  it('keeps the CPVC coupler annular ends flat almost to their outer edges',async()=>{
    const bytes=readFileSync('public'+new URL(productModelFor({id:'cpvc-coupler'})!.src,'http://local').pathname);
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const body=scene.getObjectByName('Hollow_socket_with_internal_pipe_stop') as Mesh;
    expect(body).toBeDefined();scene.updateMatrixWorld(true);
    for(const side of [-1,1]) {
      const origin=body.localToWorld(new Vector3(.65,side*1.2,0));
      const direction=new Vector3(0,-side,0).transformDirection(body.matrixWorld);
      const end=new Raycaster(origin,direction,0,.3).intersectObject(body,false)[0];
      expect(body.worldToLocal(end.point.clone()).y).toBeCloseTo(side*1.05,3);
      expect(end.normal!.y*side).toBeGreaterThan(.98);
    }
    const origin=body.localToWorld(new Vector3(0,1.2,0));
    const direction=new Vector3(0,-1,0).transformDirection(body.matrixWorld);
    expect(new Raycaster(origin,direction,0,2.4).intersectObject(scene,true)).toHaveLength(0);
  });
  it('retains flat-cut single-pipe ends with only a narrow manufacturing edge break',async()=>{
    for(const id of ['pvc-pipe','cpvc-pipe-sdr11','hdpe-pipe']) {
      const bytes=readFileSync('public'+new URL(productModelFor({id})!.detail!.src,'http://local').pathname);
      // Texture pixels are checked separately; these probes only need the shipped geometry.
      const loader=new GLTFLoader().register(()=>({name:'geometry-only',loadTexture:async()=>new Texture()}));
      const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
      const pipe=scene.getObjectByName('Straight_hollow_pipe') as Mesh;
      expect(pipe,id).toBeDefined();scene.updateMatrixWorld(true);
      for(const side of [-1,1]) {
        const origin=pipe.localToWorld(new Vector3(.24,side*2,0));
        const direction=new Vector3(0,-side,0).transformDirection(pipe.matrixWorld);
        const end=new Raycaster(origin,direction,0,.2).intersectObject(pipe,false)[0];
        expect(pipe.worldToLocal(end.point.clone()).y,id).toBeCloseTo(side*1.9,3);
        expect(end.normal!.y*side,id).toBeGreaterThan(.98);
      }
      const origin=pipe.localToWorld(new Vector3(0,2,0));
      const direction=new Vector3(0,-1,0).transformDirection(pipe.matrixWorld);
      expect(new Raycaster(origin,direction,0,4).intersectObject(pipe,false),id).toHaveLength(0);
    }
  });
  it('preserves the PVC reducer shoulder plane without smoothing it into its cylinders',async()=>{
    const model=productModelFor({id:'pvc-reducer'})!;
    const bytes=readFileSync('public'+new URL(model.src,'http://local').pathname);
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const body=scene.getObjectByName('Open_concentric_reducer_with_tapered_shoulder') as Mesh;
    const position=body.geometry.getAttribute('position'),normal=body.geometry.getAttribute('normal');
    for(const y of [.05,.29]) {
      const boundaryNormals=[];
      for(let i=0;i<position.count;i++) if(Math.abs(position.getY(i)-y)<1e-5&&position.getZ(i)>.4&&Math.abs(position.getX(i))<1e-5)boundaryNormals.push(normal.getY(i));
      expect(boundaryNormals.some(value=>Math.abs(value)<.01)).toBe(true);
      expect(boundaryNormals.some(value=>value>.6&&value<.75)).toBe(true);
    }
  });
  it('keeps screw crests distinct from their flanks without blocking the threaded openings',async()=>{
    for(const id of ['cpvc-mta-brass','cpvc-male-adapter-plastic','cpvc-fta','cpvc-end-plug','cpvc-triple-female-elbow']) {
      const bytes=readFileSync('public'+new URL(productModelFor({id})!.src,'http://local').pathname);
      const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
      const threads:Mesh[]=[];
      scene.traverse(part=>{if(part instanceof Mesh) {
        if(part.name.startsWith('Continuous_')&&part.name.includes('thread'))threads.push(part);
        for(const material of Array.isArray(part.material)?part.material:[part.material])material.side=DoubleSide;
      }});
      scene.updateMatrixWorld(true);
      expect(threads.length,id).toBeGreaterThan(0);
      for(const thread of threads) {
        const position=thread.geometry.getAttribute('position'),normal=thread.geometry.getAttribute('normal');
        const shared=new Map<string,Vector3>();let crispEdges=0;
        for(let i=0;i<position.count;i++) {
          const p=new Vector3().fromBufferAttribute(position,i),n=new Vector3().fromBufferAttribute(normal,i);
          expect([...p.toArray(),...n.toArray()].every(Number.isFinite),id).toBe(true);
          expect(n.length(),id).toBeCloseTo(1,4);
          const key=p.toArray().map(value=>value.toFixed(6)).join(',');
          const previous=shared.get(key);
          if(previous&&previous.dot(n)<.9)crispEdges++;
          else shared.set(key,n);
        }
        // A rounded cord has one smooth normal across its section; a screw
        // crest must retain the real change of plane at its flank boundaries.
        expect(crispEdges,id).toBeGreaterThan(20);
        thread.geometry.computeBoundingBox();
        const bounds=thread.geometry.boundingBox!;
        const origin=thread.localToWorld(new Vector3(0,bounds.max.y+.05,0));
        const direction=new Vector3(0,-1,0).transformDirection(thread.matrixWorld);
        const depth=bounds.max.y-bounds.min.y+.05;
        expect(new Raycaster(origin,direction,0,depth).intersectObject(scene,true),id).toHaveLength(0);
      }
    }
  });
  it('retains narrow bevel planes and open bores on the male adapter wrench grips',async()=>{
    for(const id of ['cpvc-mta-brass','cpvc-male-adapter-plastic']) {
      const bytes=readFileSync('public'+new URL(productModelFor({id})!.src,'http://local').pathname);
      const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
      const grip=scene.getObjectByName('Hexagonal_wrench_grip') as Mesh;
      expect(grip,id).toBeDefined();
      const position=grip.geometry.getAttribute('position'),normal=grip.geometry.getAttribute('normal');
      let upperBevel=false,lowerBevel=false;
      for(let i=0;i<position.count;i++) {
        const radial=Math.hypot(position.getX(i),position.getZ(i)),y=position.getY(i),ny=normal.getY(i);
        if(radial>.53&&Math.abs(ny)>.4&&Math.abs(ny)<.9) {
          if(y>.08&&ny>0)upperBevel=true;
          if(y<-.08&&ny<0)lowerBevel=true;
        }
      }
      expect(upperBevel,id).toBe(true);expect(lowerBevel,id).toBe(true);
      scene.updateMatrixWorld(true);
      const origin=grip.localToWorld(new Vector3(0,.2,0));
      const direction=new Vector3(0,-1,0).transformDirection(grip.matrixWorld);
      expect(new Raycaster(origin,direction,0,.4).intersectObject(grip,true),id).toHaveLength(0);
    }
  });
});
