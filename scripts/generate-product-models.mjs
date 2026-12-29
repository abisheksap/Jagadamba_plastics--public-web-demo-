// Photo-referenced display models, in relative units. Not manufacturing CAD.
// Regenerate with: npm run models:generate
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { createHash } from 'node:crypto';

// GLTFExporter uses this browser API to assemble its binary buffers.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
  async readAsDataURL(blob) { this.result = `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`; this.onloadend?.(); }
};
const output = new URL('../public/models/', import.meta.url);
await mkdir(output, { recursive: true });
const green = new THREE.MeshStandardMaterial({ name: 'Moulded green polyethylene', color: '#009c50', roughness: .48 });
const lidGreen = new THREE.MeshStandardMaterial({ name: 'Green lid', color: '#008e46', roughness: .43 });
const ivory = new THREE.MeshStandardMaterial({ name: 'Satin CPVC', color: '#e8d5a0', roughness: .56 });
const grey = new THREE.MeshStandardMaterial({ name: 'Grey PVC', color: '#939daa', roughness: .52 });
const black = new THREE.MeshStandardMaterial({ name: 'Black polyethylene', color: '#202022', roughness: .52 });
const blue = new THREE.MeshStandardMaterial({ name: 'Blue casing pipe', color: '#0871ab', roughness: .46 });
const orange = new THREE.MeshStandardMaterial({ name: 'Orange drainage pipe', color: '#ed7b06', roughness: .5 });
const pale = new THREE.MeshStandardMaterial({ name: 'Pale grey PVC pipe', color: '#c8d6dc', roughness: .5 });
const brass = new THREE.MeshStandardMaterial({ name: 'Brass thread', color: '#bc9146', metalness: .65, roughness: .4 });
const steel = new THREE.MeshStandardMaterial({ name: 'Steel clip', color: '#a6acb2', metalness: .7, roughness: .42 });
const brand = new THREE.MeshStandardMaterial({ name: 'Brand mark', color: '#ffffff', roughness: .6, transparent: true });
function mesh(parent, name, geometry, material, position = [0, 0, 0]) {
  const part = new THREE.Mesh(geometry, material);
  part.name = name; part.position.set(...position); parent.add(part); return part;
}
function lathe(points, segments=64) { return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments); }
function tank(material=green) {
  const group = new THREE.Group(); group.name = 'Jagadamba green water tank';
  const profile = [[0,-1.32],[.85,-1.32],[.96,-1.29],[1,-1.24]];
  for (let i = 0; i <= 168; i++) {
    const y = -1.2 + i / 168 * 2.07;
    const groove = Math.exp(-Math.pow(Math.sin((y + 1.17) / .19 * Math.PI) * 5, 2));
    profile.push([1 - .018 * groove, y]);
  }
  profile.push([1,.91],[.99,.96],[.95,1.01],[.88,1.06],[.77,1.10],[.60,1.13],[0,1.13]);
  mesh(group, 'Ribbed tank body', lathe(profile), material);
  mesh(group, 'Threaded inspection lid', lathe([[0,-.035],[.44,-.035],[.47,-.01],[.47,.035],[.44,.06],[0,.06]]), material===green?lidGreen:material, [0,1.17,0]);
  for (let i = 0; i < 4; i++) {
    const fin = mesh(group, `Top lifting fin ${i + 1}`, new THREE.BoxGeometry(.075,.26,.55), material);
    const a = i * Math.PI / 2;
    fin.position.set(Math.sin(a) * .77, 1.13, Math.cos(a) * .77); fin.rotation.y = a;
  }
  const decal = new THREE.CylinderGeometry(1.003,1.003,.31,48,1,true,-.52,1.04);
  const uv = decal.getAttribute('uv');
  for (let i=0; i<uv.count; i++) uv.setY(i,1-uv.getY(i));
  mesh(group, 'Jagadamba label', decal, brand, [0,.05,0]);
  return group;
}
function socket() {
  const group = new THREE.Group(); group.name = 'CPVC socket coupler';
  const profile = [[.55,-1.05],[.64,-1.05],[.655,-1.035],[.66,-1.01],[.66,1.01],[.655,1.035],[.64,1.05],[.55,1.05],[.55,.12],[.51,.12],[.51,-.12],[.55,-.12],[.55,-1.05]];
  mesh(group,'Hollow socket with internal pipe stop',lathe(profile),ivory).rotation.z = Math.PI/2;
  return group;
}
class ElbowPath extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const straight = .4, radius = .52, arc = radius * Math.PI/2, distance = t * (straight*2+arc);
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
  mesh(group,'Compact smooth elbow wall',new THREE.TubeGeometry(path,64,.5,48,false),ivory);
  mesh(group,'Open inner bore',reverseSurface(new THREE.TubeGeometry(path,64,.415,48,false)),ivory);
  mesh(group,'Lower socket rim',new THREE.RingGeometry(.415,.5,48),ivory,[0,-.4,0]).rotation.x=Math.PI/2;
  mesh(group,'Side socket rim',new THREE.RingGeometry(.415,.5,48),ivory,[.92,.52,0]).rotation.y=Math.PI/2;
  return group;
}

function openTube(parent,name,outer,inner,length,material,position=[0,0,0],axis='y') {
  const end=length/2;
  const part=mesh(parent,name,lathe([[inner,-end],[outer-.012,-end],[outer,-end+.012],[outer,end-.012],[outer-.012,end],[inner,end],[inner,-end]]),material,position);
  if(axis==='x') part.rotation.z=-Math.PI/2;
  return part;
}
function brandBand(parent,radius,height,position,material=brand) {
  const geometry=new THREE.CylinderGeometry(radius,radius,height,32,1,true,-.62,1.24);
  const uv=geometry.getAttribute('uv');
  for(let i=0;i<uv.count;i++) uv.setY(i,1-uv.getY(i));
  return mesh(parent,'Photograph-derived brand mark',geometry,material,position);
}
function pipeModel(material,bundled=true,flared=true) {
  const group=new THREE.Group();
  const offsets=bundled?[[-.29,0,0],[.29,.08,0],[0,.22,-.47],[-.54,-.1,-.36],[.54,-.08,-.36]]:[[0,0,0]];
  for(const [x,y,z] of offsets) {
    openTube(group,'Hollow pipe',.245,.204,3.8,material,[x,y,z]);
    if(flared) openTube(group,'Socket mouth',.27,.235,.36,material,[x,y+1.73,z]);
    const ink=material===pale||material===ivory?brand.clone():brand;
    ink.color.set(material===pale||material===ivory?'#30444b':'#ffffff');
    const marking=brandBand(group,.247,.13,[x,y+.15,z],ink);
    // The original printed brand is repeated along the pipe, as in the photograph.
    const second=marking.clone(); second.position.y-=.95; group.add(second);
  }
  return group;
}
function curvedTube(parent,path,outer,inner,material) {
  mesh(parent,'Smooth moulded bend',new THREE.TubeGeometry(path,64,outer,40,false),material);
  mesh(parent,'Hollow bore',reverseSurface(new THREE.TubeGeometry(path,64,inner,40,false)),material);
  for(const t of [0,1]) {
    const rim=mesh(parent,'Open socket rim',new THREE.RingGeometry(inner,outer,40),material,path.getPoint(t).toArray());
    const normal=path.getTangent(t).multiplyScalar(t?1:-1);
    rim.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
  }
}
class Bend45Path extends THREE.Curve {
  getPoint(t,target=new THREE.Vector3()) {
    const straight=.38,radius=.72,angle=Math.PI/4,arc=radius*angle,d=t*(straight*2+arc);
    if(d<straight) return target.set(0,d-.75,0);
    if(d<straight+arc) {const a=(d-straight)/radius;return target.set(-radius*(1-Math.cos(a)),straight-.75+radius*Math.sin(a),0);}
    const tail=d-straight-arc;
    return target.set(-radius*(1-Math.cos(angle))-tail*Math.sin(angle),straight-.75+radius*Math.sin(angle)+tail*Math.cos(angle),0);
  }
}
function bend45(material=ivory,collared=false) {
  const group=new THREE.Group(),path=new Bend45Path();
  curvedTube(group,path,.4,.326,material);
  if(collared) {
    const end=path.getPoint(1),direction=path.getTangent(1);
    const collar=openTube(group,'Flared SWR socket',.455,.396,.36,material,end.clone().addScaledVector(direction,-.14).toArray());
    collar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
    const bead=mesh(group,'Socket moulding ring',new THREE.TorusGeometry(.455,.015,8,48),material,end.clone().addScaledVector(direction,-.04).toArray());
    bead.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction);
  }
  return group;
}
function pvcCoupler() {
  const group=new THREE.Group();
  mesh(group,'Stepped hollow PVC socket',lathe([[.49,-.9],[.59,-.9],[.61,-.86],[.61,-.62],[.565,-.58],[.565,.58],[.61,.62],[.61,.86],[.59,.9],[.49,.9],[.49,-.9]]),grey);
  for(const y of [-.75,-.57,.57,.75]) mesh(group,'Moulded socket ring',new THREE.TorusGeometry(.596,.016,8,64),grey,[0,y,0]).rotation.x=Math.PI/2;
  return group;
}
function reducerBush() {
  const group=new THREE.Group();
  mesh(group,'Open reducing bush',lathe([[.32,-.58],[.49,-.58],[.5,-.54],[.5,.36],[.58,.4],[.58,.54],[.55,.58],[.32,.58],[.32,-.58]]),ivory);
  return group;
}
function endCap() {
  const group=new THREE.Group();
  mesh(group,'Closed-bottom PVC end cap',lathe([[0,-.48],[.56,-.48],[.62,-.43],[.64,-.32],[.64,.49],[.54,.49],[.54,-.32],[.5,-.37],[0,-.37]]),grey);
  return group;
}
function adapter(metal=true,female=false) {
  const group=new THREE.Group();
  openTube(group,'CPVC socket body',.49,.37,1.1,ivory,[0,-.26,0]);
  mesh(group,'Hexagonal wrench grip',lathe([[.36,-.12],[.56,-.12],[.56,.12],[.36,.12],[.36,-.12]],6),female?ivory:metal?brass:ivory,[0,.36,0]);
  const insertMaterial=female?steel:metal?brass:ivory;
  openTube(group,female?'Female threaded insert':'Male threaded spigot',female?.42:.4,female?.32:.3,.62,insertMaterial,[0,.62,0]);
  for(let i=0;i<9;i++) {
    const ring=mesh(group,'Thread crest',new THREE.TorusGeometry(female?.323:.405,.012,6,48),insertMaterial,[0,.37+i*.06,0]);
    ring.rotation.x=Math.PI/2;
  }
  if(female) {
    openTube(group,'Ribbed outer collar',.51,.42,.9,ivory,[0,.42,0]);
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      const rib=mesh(group,'Moulded grip rib',new THREE.BoxGeometry(.055,.65,.07),ivory,[Math.sin(a)*.51,.3,Math.cos(a)*.51]); rib.rotation.y=a;
    }
    group.rotation.z=Math.PI/2;
  }
  return group;
}
// Blend the moulded junction as one hollow wall, rather than intersecting tubes.
function junctionGeometry(cross) {
  const size=72,extent=1.34;
  const field=new MarchingCubes(size,grey,false,false,65000);
  field.isolation=0;
  const cylinder=(radial,axial,radius,halfLength)=>{
    const a=radial-radius,b=Math.abs(axial)-halfLength;
    return Math.min(Math.max(a,b),0)+Math.hypot(Math.max(a,0),Math.max(b,0));
  };
  const blend=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
  for(let z=0;z<size;z++) for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const px=(x/size*2-1)*extent,py=(y/size*2-1)*extent,pz=(z/size*2-1)*extent;
    const main=cylinder(Math.hypot(px,pz),py,.43,.95);
    const branch=cylinder(Math.hypot(py-.03,pz),px-(cross?0:.52),.43,cross?1.1:.58);
    const outer=blend(main,branch,.2);
    const boreMain=cylinder(Math.hypot(px,pz),py,.345,1.25);
    const boreBranch=cylinder(Math.hypot(py-.03,pz),px-(cross?0:.6),.345,cross?1.32:.72);
    field.field[z*size*size+y*size+x]=-Math.max(outer,-blend(boreMain,boreBranch,.1));
  }
  field.update();
  const geometry=new THREE.BufferGeometry();
  for(const attribute of ['position','normal']) geometry.setAttribute(attribute,new THREE.BufferAttribute(field.geometry.getAttribute(attribute).array.slice(0,field._vertexCount*3),3));
  geometry.setIndex(new THREE.BufferAttribute(field.geometry.index.array.slice(0,field._indexCount),1));
  geometry.scale(extent,extent,extent);field.geometry.dispose();
  return geometry;
}
function fitting(material=grey,{cross=false,door=false,plain=false}={}) {
  const group=new THREE.Group();
  mesh(group,'Continuous hollow moulded junction',junctionGeometry(cross),material);
  if(!plain) openTube(group,'Upper socket',.49,.422,.43,material,[0,.79,0]);
  const branches=cross?[-1,1]:[1];
  for(const side of branches) {
    if(!plain) openTube(group,'Branch socket',.49,.422,.4,material,[side*.98,.03,0],'x');
  }
  if(!plain) {
    for(const y of [.66,.9]) mesh(group,'Upper socket ring',new THREE.TorusGeometry(.49,.015,8,48),material,[0,y,0]).rotation.x=Math.PI/2;
  }
  if(door) {
    const doorPart=mesh(group,'Inspection access cover',new THREE.CylinderGeometry(.39,.39,.16,48),material,[0,.05,.46]);
    doorPart.rotation.x=Math.PI/2;
    mesh(group,'Cover grip horizontal',new THREE.BoxGeometry(.46,.055,.055),material,[0,.05,.565]);
    mesh(group,'Cover grip vertical',new THREE.BoxGeometry(.055,.46,.055),material,[0,.05,.565]);
  }
  if(material===ivory) group.scale.setScalar(.86);
  return group;
}
function pTrap() {
  const group=new THREE.Group();
  const path=new THREE.CatmullRomCurve3([[-.85,.68,0],[-.85,.18,0],[-.7,-.23,0],[-.34,-.39,0],[.04,-.15,0],[.62,.46,0],[1.15,.47,0]].map(point=>new THREE.Vector3(...point)));
  curvedTube(group,path,.35,.285,grey);
  return group;
}
function grille(square=false) {
  const group=new THREE.Group(),shape=new THREE.Shape();
  if(square) {shape.moveTo(-1.1,-1.1);shape.lineTo(1.1,-1.1);shape.lineTo(1.1,1.1);shape.lineTo(-1.1,1.1);shape.closePath();}
  else shape.absarc(0,0,1,0,Math.PI*2,false);
  for(let x=-3;x<=3;x++) for(let y=-3;y<=3;y++) {
    if(Math.hypot(x*.24,y*.24)>.78) continue;
    const hole=new THREE.Path();hole.absarc(x*.24,y*.24,.071,0,Math.PI*2,true);shape.holes.push(hole);
  }
  mesh(group,'Perforated drain grille',new THREE.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:1,steps:1,curveSegments:12}),grey);
  if(square) mesh(group,'Round grille surround',new THREE.TorusGeometry(.91,.025,8,64),grey,[0,0,.085]);
  else mesh(group,'Raised grille rim',new THREE.TorusGeometry(.96,.035,8,64),grey,[0,0,.085]);
  return group;
}
function metalClip() {
  const group=new THREE.Group(),shape=new THREE.Shape();
  const start=-Math.PI*.27,end=Math.PI*1.27;
  shape.absarc(0,0,.76,start,end,false);
  shape.absarc(0,0,.735,end,start,true);shape.closePath();
  mesh(group,'Thin steel retaining band',new THREE.ExtrudeGeometry(shape,{depth:.13,bevelEnabled:false,curveSegments:64}),steel);
  for(const side of [-1,1]) {
    mesh(group,'Clip leg',new THREE.BoxGeometry(.026,.26,.13),steel,[side*.5,-.7,.065]);
    const foot=new THREE.Shape();foot.moveTo(-.22,-.09);foot.lineTo(.22,-.09);foot.lineTo(.22,.09);foot.lineTo(-.22,.09);foot.closePath();
    const hole=new THREE.Path();hole.absarc(side*.1,0,.045,0,Math.PI*2,true);foot.holes.push(hole);
    const plate=mesh(group,'Screw mounting foot',new THREE.ExtrudeGeometry(foot,{depth:.025,bevelEnabled:false,curveSegments:16}),steel,[side*.65,-.83,.065]);plate.rotation.x=Math.PI/2;
  }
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
  for(const material of json.materials.filter(item=>item.name==='Brand mark')) material.pbrMetallicRoughness.baseColorTexture={index:0};
  json.buffers[0].byteLength=binary.length;
  const text=Buffer.from(JSON.stringify(json)), jsonPadding=Buffer.alloc((4-text.length%4)%4,0x20);
  const header=Buffer.alloc(20); header.writeUInt32LE(0x46546c67,0); header.writeUInt32LE(2,4);
  header.writeUInt32LE(28+text.length+jsonPadding.length+binary.length,8);
  header.writeUInt32LE(text.length+jsonPadding.length,12); header.writeUInt32LE(0x4e4f534a,16);
  const binHeader=Buffer.alloc(8); binHeader.writeUInt32LE(binary.length,0); binHeader.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,text,jsonPadding,binHeader,binary]);
}
const definitions=[
  ['water-tank','Jagadamba Water Tank','Water Tank','green-tank',()=>tank(),'products-v2/green-tank.png',[.22,.18,1.8]],
  ['cpvc-elbow-90','CPVC Elbow 90','CPVC Fittings','cpvc-elbow-90',elbow,'products-v2/cpvc-elbow-90.png',[.9,.35,2]],
  ['cpvc-coupler','CPVC Coupler','CPVC Fittings','cpvc-coupler',socket,'products-v2/cpvc-socket-coupler.png',[1.05,.12,2.6]],
  ['black-tank','Jagadamba Black Tank','Water Tank','black-tank',()=>tank(black),'products-v2/black-tank.png',[.22,.18,1.8]],
  ['borewell-casing-pipe','Borewell Casing Pipe','PVC Pipe','borewell-pipe',()=>pipeModel(blue,false),'products-v2/borewell-casing-pipe.png',[.3,.14,2]],
  ['ug-drainage-pipe','UG Drainage Pipe','PVC Pipe','drainage-pipe',()=>pipeModel(orange,false),'products-v2/ug-drainage-pipe.png',[.3,.14,2]],
  ['pvc-pipe','NS UPVC Pipe','PVC Pipe','pvc-pipe-bundle',()=>pipeModel(pale),'products-v2/pvc-pipe-bundle.png',[.3,.14,2]],
  ['pvc-pipe-commercial','PVC Pipe (Commercial)','PVC Pipe','pvc-pipe-bundle',()=>pipeModel(pale),'products-v2/pvc-pipe-bundle.png',[.3,.14,2]],
  ['hdpe-pipe','HDPE PE100 Pipe','HDPE Pipe','hdpe-pipe-bundle',()=>pipeModel(black,true,false),'products/hdpe-pipe-bundle.png',[.3,.14,2]],
  ['cpvc-pipe-sdr11','CPVC Pipe SDR 11','CPVC Pipe','cpvc-pipe-bundle',()=>pipeModel(ivory),'products/cpvc-pipe-bundle.png',[.3,.14,2]],
  ['cpvc-elbow-45','CPVC Elbow 45°','CPVC Fittings','cpvc-elbow-45',()=>bend45(),'products-v2/cpvc-elbow-45.png',[-.35,.35,2]],
  ['cpvc-reducer-bush','CPVC Reducer Bush','CPVC Fittings','cpvc-reducer-bush',reducerBush,'products-v2/cpvc-reducer-bush.png',[.5,.9,1.8]],
  ['cpvc-mta-brass','CPVC Male Threaded Adapter (Brass)','CPVC Fittings','cpvc-mta-brass',()=>adapter(),'products-v2/cpvc-mta-brass.png',[.5,.6,2]],
  ['cpvc-mta-hex-brass','CPVC MTA Hex Brass','CPVC Fittings','cpvc-mta-brass',()=>adapter(),'products-v2/cpvc-mta-brass.png',[.5,.6,2]],
  ['cpvc-fta','CPVC Female Threaded Adapter','CPVC Fittings','cpvc-fta',()=>adapter(true,true),'products-v2/cpvc-fta.png',[-1.1,.4,2.6]],
  ['cpvc-fta-brass','CPVC FTA Brass (Female Threaded Adapter)','CPVC Fittings','cpvc-fta',()=>adapter(true,true),'products-v2/cpvc-fta.png',[-1.1,.4,2.6]],
  ['cpvc-fta-hex-brass','CPVC FTA Hex Brass','CPVC Fittings','cpvc-fta',()=>adapter(true,true),'products-v2/cpvc-fta.png',[-1.1,.4,2.6]],
  ['cpvc-male-adapter-plastic','CPVC Male Adapter (Plastic Threaded)','CPVC Fittings','cpvc-mta-plastic',()=>adapter(false),'products-v2/cpvc-male-adapter-plastic.png',[.5,.6,2]],
  ['pvc-coupler','PVC Coupler','PVC Fittings','pvc-coupler',pvcCoupler,'products-v2/pvc-coupler.png',[.4,.4,2]],
  ['pvc-end-cap','PVC End Cap','PVC Fittings','pvc-end-cap',endCap,'products-v2/pvc-end-cap.png',[.8,1.2,1.8]],
  ['pvc-bend-45','PVC Bend 45°','PVC Fittings','pvc-bend-45',()=>bend45(grey,true),'products-v2/pvc-bend-45.png',[-.35,.35,2]],
  ['cpvc-cross-tee','CPVC Cross TEE','CPVC Fittings','cpvc-cross-tee',()=>fitting(ivory,{cross:true,plain:true}),'products-v2/cpvc-cross-tee-b.png',[.8,1.3,2.8]],
  ['pvc-single-tee','PVC Single Tee','PVC Fittings','pvc-single-tee',()=>fitting(grey),'products-v2/pvc-single-tee.png',[1,.5,2.8]],
  ['pvc-double-tee','PVC Double Tee','PVC Fittings','pvc-double-tee',()=>fitting(grey,{cross:true}),'products-v2/pvc-double-tee.png',[.4,.6,2.8]],
  ['pvc-p-trap','PVC P Trap','PVC Fittings','pvc-p-trap',pTrap,'products-v2/pvc-p-trap.png',[.4,.6,2.8]],
  ['pvc-square-tile-jali','PVC Square Tile with Jali','PVC Fittings','pvc-square-jali',()=>grille(true),'products-v2/pvc-square-tile-jali.png',[.3,.4,2]],
  ['pvc-round-jali','PVC Round Jali','PVC Fittings','pvc-round-jali',()=>grille(false),'products-v2/pvc-round-jali.png',[.3,.4,2]],
  ['pvc-metal-clip','PVC Metal Pipe Clip','PVC Fittings','pvc-metal-clip',metalClip,'products-v2/pvc-metal-clip.png',[.3,.4,2]],
];
const catalogue=[],written=new Map();
for (const [id,label,category,name,create,photo,viewFrom] of definitions) {
  const reference='/images/'+photo;
  await readFile(new URL('../public'+reference,import.meta.url));
  if(written.has(name)) { catalogue.push({...written.get(name),id,label,category,reference,viewFrom}); continue; }
  const group=create(); group.name=label; group.userData={reference,illustrative:true,geometryVersion:2,units:'relative; not to scale'};
  group.updateMatrixWorld(true);
  let binary=Buffer.from(await new GLTFExporter().parseAsync(group,{binary:true}));
  let labelled=false;group.traverse(part=>{if(part.material?.name==='Brand mark') labelled=true;});
  if(labelled) binary=embedLabel(binary,await readFile(new URL('./model-assets/tank-label.png',import.meta.url)));
  await writeFile(new URL(`${name}.glb`,output),binary);
  if(['green-tank','cpvc-elbow-90','cpvc-coupler'].includes(name)) await writeFile(new URL(`${name}.obj`,output),new OBJExporter().parse(group));
  const version=createHash('sha256').update(binary).digest('hex').slice(0,10);
  const entry={id,label,category,reference,viewFrom,src:`/models/${name}.glb?v=${version}`};
  written.set(name,entry);catalogue.push(entry);
  console.log(`${name}: ${(binary.length/1024).toFixed(0)} KB GLB`);
}
await writeFile(new URL('../src/data/productModelCatalog.ts',import.meta.url),['// Generated by npm run models:generate from the supplied product photographs.','export const PRODUCT_MODEL_CATALOG = '+JSON.stringify(catalogue,null,2)+' as const;',''].join(String.fromCharCode(10)));
console.log(`${catalogue.length} catalogue identities, ${written.size} distinct meshes.`);
