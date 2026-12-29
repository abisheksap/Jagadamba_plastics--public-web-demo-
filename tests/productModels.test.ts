import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PILOT_MODEL_IDS, productModelFor } from '../src/data/productModels';
import { productImageFor } from '../src/data/productImages';
import { SEED_PRODUCTS } from '../src/data/seedCatalog';

describe('shipped product models',()=>{
  it('finds the same three models after Convex assigns database IDs',()=>{
    const hosted=SEED_PRODUCTS.map((product,index)=>({...product,id:'database-id-'+index}));
    const supported=hosted.filter(product=>productModelFor(product));
    expect(supported.map(product=>product.name).sort()).toEqual(['CPVC Coupler','CPVC Elbow 90','Jagadamba Water Tank']);
    expect(productModelFor({id:'db-reducer',name:'CPVC Reducer (Coupler)',category:'CPVC Fittings'})).toBeUndefined();
    expect(productModelFor({id:'db-pvc',name:'CPVC Coupler',category:'PVC Fittings'})).toBeUndefined();
  });
  it('offers 3D only for products with self-contained GLB meshes',()=>{
    expect(productModelFor({id:'unmodelled-product'})).toBeUndefined();
    for(const id of PILOT_MODEL_IDS) {
      const model=productModelFor({id})!;
      const bytes=readFileSync('public'+model.src);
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
  it('corrects the legacy elbow photo for the socket coupler, preserving uploaded photos',()=>{
    expect(productImageFor({id:'cpvc-coupler',image:'/images/products-v2/cpvc-coupler.png'})).toBe('/images/products-v2/cpvc-socket-coupler.png');
    expect(productImageFor({id:'cpvc-coupler',image:'https://example.com/uploaded.png'})).toBe('https://example.com/uploaded.png');
    expect(productImageFor({id:'database-id',name:'CPVC Coupler',category:'CPVC Fittings',image:'/images/products-v2/cpvc-coupler.png'})).toBe('/images/products-v2/cpvc-socket-coupler.png');
  });
});
