// Photo-referenced display models, in relative units. Not manufacturing CAD.
// Regenerate with: npm run models:generate
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';

// GLTFExporter uses this browser API to assemble its binary buffers.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
  async readAsDataURL(blob) { this.result = `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`; this.onloadend?.(); }
};
const output = new URL('../public/models/', import.meta.url);
await mkdir(output, { recursive: true });
const green = new THREE.MeshStandardMaterial({ name: 'Moulded green polyethylene', color: '#009e50', roughness: .38 });
const lidGreen = new THREE.MeshStandardMaterial({ name: 'Green lid', color: '#008e46', roughness: .43 });
const ivory = new THREE.MeshStandardMaterial({ name: 'Satin CPVC', color: '#dfce9e', roughness: .36 });
const brand = new THREE.MeshStandardMaterial({ name: 'Brand mark', color: '#ffffff', roughness: .6, transparent: true });
function mesh(parent, name, geometry, material, position = [0, 0, 0]) {
  const part = new THREE.Mesh(geometry, material);
  part.name = name; part.position.set(...position); parent.add(part); return part;
}
function lathe(points) { return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 96); }
function tank() {
  const group = new THREE.Group(); group.name = 'Jagadamba green water tank';
  const profile = [[0,-1.55],[.85,-1.55],[.96,-1.51],[1,-1.44]];
  for (let i = 0; i <= 168; i++) {
    const y = -1.39 + i / 168 * 2.42;
    const groove = Math.exp(-Math.pow(Math.sin((y + 1.25) / .255 * Math.PI) * 5, 2));
    profile.push([1 - .018 * groove, y]);
  }
  profile.push([1,1.07],[.99,1.12],[.95,1.18],[.88,1.24],[.77,1.29],[.60,1.33],[0,1.33]);
  mesh(group, 'Ribbed tank body', lathe(profile), green);
  mesh(group, 'Threaded inspection lid', lathe([[0,-.035],[.44,-.035],[.47,-.01],[.47,.035],[.44,.06],[0,.06]]), lidGreen, [0,1.37,0]);
  for (let i = 0; i < 4; i++) {
    const fin = mesh(group, `Top lifting fin ${i + 1}`, new THREE.BoxGeometry(.075,.22,.43), green);
    const a = i * Math.PI / 2 + Math.PI / 4;
    fin.position.set(Math.sin(a) * .77, 1.29, Math.cos(a) * .77); fin.rotation.y = a;
  }
  const decal = new THREE.CylinderGeometry(1.003,1.003,.31,48,1,true,-.52,1.04);
  const uv = decal.getAttribute('uv');
  for (let i=0; i<uv.count; i++) uv.setY(i,1-uv.getY(i));
  mesh(group, 'Jagadamba label', decal, brand, [0,.05,0]);
  return group;
}
function socket() {
  const group = new THREE.Group(); group.name = 'CPVC socket coupler';
  const profile = [[.53,-.95],[.62,-.95],[.655,-.925],[.665,-.89],[.665,.89],[.655,.925],[.62,.95],[.53,.95],[.53,.12],[.49,.12],[.49,-.12],[.53,-.12],[.53,-.95]];
  mesh(group,'Hollow socket with internal pipe stop',lathe(profile),ivory).rotation.z = Math.PI/2;
  return group;
}
class ElbowPath extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const straight = .63, radius = .65, arc = radius * Math.PI/2, distance = t * (straight*2+arc);
    if (distance < straight) return target.set(0,distance-straight,0);
    if (distance < straight+arc) { const a = Math.PI-(distance-straight)/radius; return target.set(radius+radius*Math.cos(a),radius*Math.sin(a),0); }
    return target.set(radius+distance-straight-arc,radius,0);
  }
}
function reverseSurface(geometry) {
  const indices=geometry.index.array, normals=geometry.getAttribute('normal');
  for(let i=0;i<indices.length;i+=3) [indices[i],indices[i+2]]=[indices[i+2],indices[i]];
  for(let i=0;i<normals.count;i++) normals.setXYZ(i,-normals.getX(i),-normals.getY(i),-normals.getZ(i));
  return geometry;
}
function elbow() {
  const group = new THREE.Group(); group.name = 'CPVC 90 degree elbow';
  const path=new ElbowPath();
  mesh(group,'Continuous elbow wall',new THREE.TubeGeometry(path,72,.43,48,false),ivory);
  mesh(group,'Open inner bore',reverseSurface(new THREE.TubeGeometry(path,72,.34,48,false)),ivory);
  const profile=[[.34,-.32],[.45,-.32],[.477,-.30],[.485,-.27],[.485,.27],[.465,.31],[.43,.32],[.34,.32],[.34,-.32]];
  mesh(group,'Lower socket collar',lathe(profile),ivory,[0,-.315,0]);
  mesh(group,'Side socket collar',lathe(profile),ivory,[.965,.65,0]).rotation.z=-Math.PI/2;
  return group;
}

// Add a PNG to the self-contained GLB. No external textures, decoders or CDN.
function embedLabel(buffer, png) {
  const raw=Buffer.from(buffer), jsonLength=raw.readUInt32LE(12);
  const json=JSON.parse(raw.subarray(20,20+jsonLength).toString('utf8'));
  const binStart=20+jsonLength+8, previous=raw.subarray(binStart);
  const byteOffset=previous.length, padding=(4-png.length%4)%4;
  const binary=Buffer.concat([previous,png,Buffer.alloc(padding)]);
  const view=json.bufferViews.length;
  json.bufferViews.push({buffer:0,byteOffset,byteLength:png.length});
  json.images=[{bufferView:view,mimeType:'image/png'}];
  json.samplers=[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}];
  json.textures=[{sampler:0,source:0}];
  json.materials.find(m=>m.name==='Brand mark').pbrMetallicRoughness.baseColorTexture={index:0};
  json.buffers[0].byteLength=binary.length;
  const text=Buffer.from(JSON.stringify(json)), jsonPadding=Buffer.alloc((4-text.length%4)%4,0x20);
  const header=Buffer.alloc(20); header.writeUInt32LE(0x46546c67,0); header.writeUInt32LE(2,4);
  header.writeUInt32LE(28+text.length+jsonPadding.length+binary.length,8);
  header.writeUInt32LE(text.length+jsonPadding.length,12); header.writeUInt32LE(0x4e4f534a,16);
  const binHeader=Buffer.alloc(8); binHeader.writeUInt32LE(binary.length,0); binHeader.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,text,jsonPadding,binHeader,binary]);
}
for (const [name, create, reference] of [
  ['green-tank',tank,'products/01_Green_Tank.jpg'],
  ['cpvc-elbow-90',elbow,'products/05_Elbow_90.png'],
  ['cpvc-coupler',socket,'products/10_Socket-Coupler.png'],
]) {
  const group=create(); group.userData={reference,illustrative:true,units:'relative; not to scale'};
  group.updateMatrixWorld(true);
  let binary=Buffer.from(await new GLTFExporter().parseAsync(group,{binary:true}));
  if(name==='green-tank') binary=embedLabel(binary,await readFile(new URL('./model-assets/tank-label.png',import.meta.url)));
  await writeFile(new URL(`${name}.glb`,output),binary);
  await writeFile(new URL(`${name}.obj`,output),new OBJExporter().parse(group));
  console.log(`${name}: ${(binary.length/1024).toFixed(0)} KB GLB`);
}
