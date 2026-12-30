// Photo-referenced display models, in relative units. Not manufacturing CAD.
// Regenerate all, or selected assets: npm run models:generate -- pvc-end-cap
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { createHash } from 'node:crypto';
import { addEmbeddedBrand } from './product-branding.mjs';

// GLTFExporter uses this browser API to assemble its binary buffers.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
  async readAsDataURL(blob) { this.result = `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`; this.onloadend?.(); }
};
const output = new URL('../public/models/', import.meta.url);
await mkdir(output, { recursive: true });
const green = new THREE.MeshPhysicalMaterial({ name: 'Moulded green polyethylene', color: '#009c50', roughness: .38, clearcoat: .08, clearcoatRoughness: .36 });
const lidGreen = new THREE.MeshPhysicalMaterial({ name: 'Green lid', color: '#008e46', roughness: .36, clearcoat: .08, clearcoatRoughness: .36 });
const ivory = new THREE.MeshPhysicalMaterial({ name: 'Satin CPVC', color: '#d8c6a0', roughness: .34, clearcoat: .12, clearcoatRoughness: .3 });
const pipeIvory = ivory.clone(); pipeIvory.name = 'Photograph tan CPVC pipe'; pipeIvory.color.set('#b9aa82');
const grey = new THREE.MeshPhysicalMaterial({ name: 'Grey PVC', color: '#959dab', roughness: .32, clearcoat: .14, clearcoatRoughness: .28 });
const black = new THREE.MeshPhysicalMaterial({ name: 'Black polyethylene', color: '#202022', roughness: .36, clearcoat: .1, clearcoatRoughness: .36 });
const blue = new THREE.MeshPhysicalMaterial({ name: 'Blue casing pipe', color: '#0871ab', roughness: .32, clearcoat: .12, clearcoatRoughness: .28 });
const orange = new THREE.MeshPhysicalMaterial({ name: 'Orange drainage pipe', color: '#ed7b06', roughness: .34, clearcoat: .1, clearcoatRoughness: .3 });
const pale = new THREE.MeshPhysicalMaterial({ name: 'Pale grey PVC pipe', color: '#c8d6dc', roughness: .34, clearcoat: .12, clearcoatRoughness: .3 });
const brass = new THREE.MeshStandardMaterial({ name: 'Brass thread', color: '#bc9146', metalness: 1, roughness: .27 });
const steel = new THREE.MeshStandardMaterial({ name: 'Steel clip', color: '#b7bbc0', metalness: 1, roughness: .23 });
const socketSeal = new THREE.MeshStandardMaterial({ name: 'Recessed pale olive socket seal', color: '#c6ca9c', roughness: .72 });
const brand = new THREE.MeshStandardMaterial({ name: 'Brand mark', color: '#ffffff', emissive:'#ffffff', emissiveIntensity:.18, roughness: .7, transparent: true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
function mesh(parent, name, geometry, material, position = [0, 0, 0]) {
  const part = new THREE.Mesh(geometry, material);
  part.name = name; part.position.set(...position); parent.add(part); return part;
}
function lathe(points, segments=96) {
  const source = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  // Cylinders stay smooth around their circumference, while a socket lip or
  // conical shoulder keeps its real change of plane instead of a waxy blend.
  const creased = toCreasedNormals(source, Math.PI / 5);
  const geometry = mergeVertices(creased, 1e-6);
  source.dispose(); creased.dispose();
  return geometry;
}
function tank(material=green) {
  const group = new THREE.Group(); group.name = 'Jagadamba water tank';
  // Seven broad moulded bands, with the smooth shoulder and skirt in the photo.
  const profile = [[0,-1.3],[.86,-1.3],[.96,-1.28],[.99,-1.23],[1,-1.16],[1,-.87]];
  for(let band=0;band<7;band++) {
    const y=-.86+band*.225;
    profile.push([1,y],[1.012,y+.012],[1.014,y+.085],[1.004,y+.1],[.996,y+.115],[.996,y+.208]);
  }
  profile.push([1,.72],[1,.94],[1.012,.98],[1.006,1.015],[.97,1.04],[.93,1.095],[.84,1.15],[.65,1.19],[.48,1.20],[0,1.2]);
  mesh(group, 'Seven-band body with smooth shoulder and skirt', lathe(profile,96), material);
  mesh(group, 'Recessed inspection lid', lathe([[0,-.035],[.36,-.035],[.4,-.01],[.4,.025],[.37,.045],[0,.045]],64), material===green?lidGreen:material, [0,1.225,0]);
  for (let i = 0; i < 4; i++) {
    const profile=new THREE.Shape();profile.moveTo(.44,1.18);profile.lineTo(1,1.02);profile.lineTo(1,1.43);profile.lineTo(.44,1.27);profile.closePath();
    const geometry=new THREE.ExtrudeGeometry(profile,{depth:.045,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2,steps:1});geometry.translate(0,0,-.0225);
    const fin = mesh(group, 'Sloping radial lifting support '+(i+1), geometry, material);
    const a = Math.PI/4+i*Math.PI/2;
    fin.rotation.y=a;
  }
  const decal = new THREE.CylinderGeometry(1.019,1.019,.275,64,1,true,-.45,.9);
  const uv = decal.getAttribute('uv');
  for (let i=0; i<uv.count; i++) uv.setY(i,1-uv.getY(i));
  mesh(group, 'Original JP and Jagadamba printed wordmark', decal, brand, [0,.12,0]);
  group.scale.set(1.1,1,1.1);
  return group;
}
function socket() {
  const group = new THREE.Group(); group.name = 'CPVC socket coupler';
  // Flat annular cut ends with a tiny edge break, as in the supplied photo.
  const profile = [[.564,-1.05],[.656,-1.05],[.66,-1.046],[.66,1.046],[.656,1.05],[.564,1.05],[.56,1.046],[.56,.07],[.53,.07],[.53,-.07],[.56,-.07],[.56,-1.046],[.564,-1.05]];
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
  const end=length/2,edgeBreak=Math.min(.003,(outer-inner)*.08);
  // Preserve the broad flat cut face, especially on thin-wall pipe. A fixed
  // large chamfer consumed much of its wall and made the ends look rolled.
  const part=mesh(parent,name,lathe([[inner,-end],[outer-edgeBreak,-end],[outer,-end+edgeBreak],[outer,end-edgeBreak],[outer-edgeBreak,end],[inner,end],[inner,-end]]),material,position);
  if(axis==='x') part.rotation.z=-Math.PI/2;
  return part;
}
function helicalThread(parent,name,radius,start,end,turns,material,crest=.012,internal=false) {
  // A truncated screw ridge has separate planar flanks and a narrow crest.
  // Keep the former thread envelope, pitch and bore; only replace its rounded
  // cord-like section. Female crests project inward into the existing bore.
  const segments=Math.ceil(turns*64),positions=[],indices=[],uvs=[];
  const direction=internal?-1:1,base=radius-direction*crest;
  const profile=[[-1,-1],[1,-.24],[1,.24],[-1,1]];
  if(internal)profile.reverse();
  for(let section=0;section<=segments;section++) {
    const t=section/segments,a=t*turns*Math.PI*2;
    // Ease into the wall over roughly one third-turn, avoiding blunt ends.
    const runout=THREE.MathUtils.smoothstep(Math.min(t,1-t)*turns/.35,0,1);
    const amount=.0001+.9999*runout,width=crest*Math.sqrt(amount);
    for(let side=0;side<4;side++) for(const corner of [side,(side+1)%4]) {
      const [radial,axial]=profile[corner];
      const r=base+direction*(radial+1)*crest*amount;
      positions.push(Math.cos(a)*r,start+(end-start)*t+axial*width,-Math.sin(a)*r);
      uvs.push(t,corner/4);
    }
  }
  // Duplicate section corners between flanks so their normals remain crisp,
  // while sharing each flank's vertices along the continuous helix.
  for(let section=0;section<segments;section++) for(let side=0;side<4;side++) {
    const a=section*8+side*2,b=a+1,c=a+8,d=c+1;
    indices.push(a,c,b,b,c,d);
  }
  for(const section of [0,segments]) {
    const offset=positions.length/3;
    for(let corner=0;corner<4;corner++) {
      const index=(section*8+corner*2)*3;
      positions.push(...positions.slice(index,index+3));uvs.push(corner%2,Math.floor(corner/2));
    }
    if(section===0)indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
    else indices.push(offset,offset+2,offset+1,offset,offset+3,offset+2);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return mesh(parent,name,geometry,material);
}
function brandBand(parent,radius,height,position,material=brand,angle=.9) {
  const geometry=new THREE.CylinderGeometry(radius,radius,height,32,1,true,-angle/2,angle);
  const uv=geometry.getAttribute('uv');
  for(let i=0;i<uv.count;i++) uv.setY(i,1-uv.getY(i));
  return mesh(parent,'Photograph-derived brand mark',geometry,material,position);
}
function pipeModel(material,bundled=true,flared=false) {
  const group=new THREE.Group();
  const finish=material===ivory?pipeIvory:material;
  // Four pipes, staggered exactly as the supplied bundle photographs.
  const offsets=bundled?[[0,.22,-.43],[-.4,.1,-.12],[.4,.06,-.12],[0,-.13,.23]]:[[0,0,0]];
  const radius=flared?.48:.245,inner=radius*.86,length=3.8;
  group.userData.labelAsset=flared?'pipe-label-wide.png':'pipe-label.png';
  for(const [x,y,z] of offsets) {
    if(flared) {
      mesh(group,'Continuous pipe and flared socket',lathe([[inner,-length/2],[radius,-length/2],[radius,1.32],[radius*1.035,1.38],[radius*1.095,1.43],[radius*1.095,1.93],[radius*1.075,1.96],[radius*.96,1.96],[radius*.96,1.45],[inner,1.37],[inner,-length/2]],80),finish,[x,y,z]);
    } else openTube(group,'Straight hollow pipe',radius,inner,length,finish,[x,y,z]);
    const ink=brand.clone();
    const darkInk=material===pale||material===ivory||material===orange;
    ink.color.set(darkInk?'#263b3c':'#ffffff');ink.emissiveIntensity=0;
    const markingHeight=flared?.92:.43;
    for(const offset of (flared?[.58,-1.13]:[1.11,-.15,-1.4])) brandBand(group,radius+.002,markingHeight,[x,y+offset,z],ink,flared?1.48:.82);
    if(material===blue||material===orange||material===black) {
      const stripe=new THREE.MeshStandardMaterial({name:'Original longitudinal pipe stripe',color:material===black?'#258bc0':darkInk?'#203534':'#e7f1f1',roughness:.65});
      for(const angle of (material===black?[.45,2.54]:[.39])) {
        const line=mesh(group,'Longitudinal colour stripe',new THREE.CylinderGeometry(radius+.003,radius+.003,flared?3.03:length,64,1,true,angle,material===black?.045:.012),stripe,[x,y+(flared?-.345:0),z]);
        line.renderOrder=1;
      }
    }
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
    const bead=mesh(group,'Socket moulding ring',lathe([[.44,-.015],[.47,-.015],[.47,.015],[.44,.015],[.44,-.015]],80),material,end.clone().addScaledVector(direction,-.04).toArray());
    bead.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
  }
  return group;
}
function pvcCoupler() {
  const group=new THREE.Group();
  const material=grey.clone();material.name='Photograph grey PVC socket';
  // The reference collars have straight outer bands and single conical
  // shoulders, with narrow edge breaks rather than a chain of rounded steps.
  const profile=[[.5,-.81],[.622,-.81],[.625,-.807],[.625,-.61],[.622,-.607],[.616,-.607],[.616,-.55],[.55,-.49],[.55,.49],[.616,.55],[.616,.607],[.622,.607],[.625,.61],[.625,.807],[.622,.81],[.57,.81],[.57,.917],[.567,.92],[.5,.92],[.5,.54],[.475,.49],[.475,-.49],[.5,-.54],[.5,-.81]];
  mesh(group,'Double socket with raised open lip and recessed pipe seats',lathe(profile,96),material);
  const seal=new THREE.MeshStandardMaterial({name:'Pale internal socket sealing ring',color:'#c6ca9c',roughness:.72});
  mesh(group,'Visible recessed sealing ring',lathe([[.46,.83],[.501,.83],[.501,.855],[.46,.855],[.46,.83]],80),seal);
  for(const y of [-.49,.49]) mesh(group,'Fine moulded shoulder line',lathe([[.55,-.003],[.561,-.003],[.561,.003],[.55,.003],[.55,-.003]],80),material,[0,y,0]);
  group.scale.set(1.055,1,1.055);
  return group;
}
function reducerBush() {
  const group=new THREE.Group();
  // The photo has a flat flange face, straight outer band and distinct corners.
  // Keep only a narrow edge break rather than a rolled, pillow-shaped rim.
  const profile=[[.35,-.58],[.482,-.58],[.488,-.574],[.502,.429],[.508,.435],[.599,.435],[.605,.441],[.605,.565],[.599,.571],[.382,.571],[.357,.546],[.35,.49],[.345,-.574],[.35,-.58]];
  mesh(group,'Open reducing bush',lathe(profile,128),ivory);
  return group;
}
function endCap() {
  const group=new THREE.Group();
  mesh(group,'Closed-bottom PVC end cap',lathe([[0,-.48],[.56,-.48],[.62,-.43],[.64,-.32],[.64,.49],[.54,.49],[.54,-.32],[.5,-.37],[0,-.37]]),grey);
  group.rotation.set(Math.PI*.62,0,-.35);
  return group;
}
function adapter(metal=true,female=false) {
  const group=new THREE.Group();
  if(female) {
    mesh(group,'Compact female adapter body',lathe([[.35,-.64],[.45,-.64],[.47,-.6],[.47,-.25],[.505,-.2],[.505,.57],[.48,.62],[.4,.62],[.4,.13],[.35,.13],[.35,-.64]]),ivory);
    openTube(group,'Recessed metal female insert',.398,.325,.43,steel,[0,.38,0]);
    helicalThread(group,'Continuous internal female thread',.327,.2,.55,7,steel,.012,true);
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      const rib=mesh(group,'Moulded grip rib',new RoundedBoxGeometry(.055,.64,.065,2,.003),ivory,[Math.sin(a)*.51,.12,Math.cos(a)*.51]); rib.rotation.y=a;
    }
    group.rotation.z=Math.PI/2;
    return group;
  }
  openTube(group,'Short CPVC socket body',.49,.37,.74,ivory,[0,-.22,0]);
  if(metal) {
    openTube(group,'Stepped socket shoulder',.505,.37,.12,ivory,[0,.095,0]);
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      const rib=mesh(group,'Shallow longitudinal socket grip',new RoundedBoxGeometry(.035,.51,.025,2,.002),ivory,[Math.sin(a)*.491,-.3,Math.cos(a)*.491]);rib.rotation.y=a;
    }
  }
  const insertMaterial=metal?brass:ivory;
  mesh(group,'Hexagonal wrench grip',lathe([[.33,-.1],[.545,-.1],[.56,-.085],[.56,.085],[.545,.1],[.33,.1],[.33,-.1]],6),insertMaterial,[0,.2,0]);
  openTube(group,'Male threaded spigot',.4,.3,.48,insertMaterial,[0,.48,0]);
  helicalThread(group,'Continuous male screw thread',.405,.285,.69,7,insertMaterial);
  group.rotation.z=metal?0:Math.PI/2;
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
// A continuous outer moulding and connected inner bores for unequal/angled arms.
function tubeJunction(segments) {
  const size=88,extent=1.55,field=new MarchingCubes(size,grey,false,false,115000);
  field.isolation=0;
  const arms=segments.map(({from,to,radius})=>{
    const axis=new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
    const half=axis.length()/2;axis.normalize();
    return {centre:from.map((v,i)=>(v+to[i])/2),axis:axis.toArray(),half,radius};
  });
  const blend=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
  const distance=(x,y,z,arm,radius,extension)=>{
    const dx=x-arm.centre[0],dy=y-arm.centre[1],dz=z-arm.centre[2];
    const axial=dx*arm.axis[0]+dy*arm.axis[1]+dz*arm.axis[2];
    const radial=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-axial*axial))-radius;
    const cap=Math.abs(axial)-arm.half-extension;
    return Math.min(Math.max(radial,cap),0)+Math.hypot(Math.max(radial,0),Math.max(cap,0));
  };
  for(let z=0;z<size;z++) for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const px=(x/size*2-1)*extent,py=(y/size*2-1)*extent,pz=(z/size*2-1)*extent;
    let outer=10,inner=10;
    for(const arm of arms) {
      outer=blend(outer,distance(px,py,pz,arm,arm.radius,0),.15);
      inner=blend(inner,distance(px,py,pz,arm,arm.radius*.79,.14),.08);
    }
    field.field[z*size*size+y*size+x]=-Math.max(outer,-inner);
  }
  field.update();
  const geometry=new THREE.BufferGeometry();
  for(const name of ['position','normal']) geometry.setAttribute(name,new THREE.BufferAttribute(field.geometry.getAttribute(name).array.slice(0,field._vertexCount*3),3));
  geometry.setIndex(new THREE.BufferAttribute(field.geometry.index.array.slice(0,field._indexCount),1));
  geometry.scale(extent,extent,extent);field.geometry.dispose();return geometry;
}
function swrSocket(parent,end,direction,radius,material=grey) {
  const group=new THREE.Group();parent.add(group);
  const axis=new THREE.Vector3(...direction).normalize();
  group.position.fromArray(end).addScaledVector(axis,-.15);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis);
  const r=radius;
  mesh(group,'Stepped SWR socket and recessed pipe seat',lathe([[r*.79,-.25],[r,-.25],[r*1.02,-.23],[r*1.15,-.17],[r*1.15,.12],[r*1.18,.14],[r*1.18,.21],[r*.99,.21],[r*.99,-.04],[r*.79,-.12],[r*.79,-.25]]),material);
  const rimInner=r*1.17-.013,rimOuter=r*1.17+.013;
  mesh(group,'Fine socket rim',lathe([[rimInner,-.013],[rimOuter,-.013],[rimOuter,.013],[rimInner,.013],[rimInner,-.013]],96),material,[0,.17,0]);
  openTube(group,'Recessed socket sealing ring',r*.995,r*.92,.025,socketSeal,[0,.145,0]);
}
function inspectionCap(parent,position,direction,radius=.34,material=grey) {
  const group=new THREE.Group();parent.add(group);group.position.fromArray(position);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...direction).normalize());
  mesh(group,'Closed removable inspection cover',new THREE.CylinderGeometry(radius,radius,.14,64),material,[0,.025,0]);
  for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4;
    const rib=mesh(group,'Cover grip rib',new RoundedBoxGeometry(.045,.14,.075,2,.008),material,[Math.sin(angle)*radius,.03,Math.cos(angle)*radius]);rib.rotation.y=angle;
  }
  mesh(group,'Cover cross grip',new RoundedBoxGeometry(radius*1.05,.045,.06,2,.01),material,[0,.115,0]);
  mesh(group,'Cover cross grip',new RoundedBoxGeometry(.06,.045,radius*1.05,2,.01),material,[0,.115,0]);
}
function inspectionFitting(kind) {
  const group=new THREE.Group();
  const segments=[{from:[0,-1,0],to:[0,1,0],radius:.43}];
  const sockets=[{end:[0,1,0],direction:[0,1,0],radius:.43}];
  const branch=(end,radius,closed=false)=>{
    const direction=new THREE.Vector3(...end).normalize().toArray();
    segments.push({from:[0,0,0],to:end,radius});
    if(closed) inspectionCap(group,end,direction,radius*1.1);
    else sockets.push({end,direction,radius});
  };
  if(kind==='double-door') {branch([-1.08,0,0],.43);branch([1.08,0,0],.43);inspectionCap(group,[0,0,.47],[0,0,1]);}
  if(kind==='single-door') {branch([-.85,.03,0],.25);branch([.77,.03,0],.34,true);}
  if(kind==='cleaning') branch([.67,.02,0],.32,true);
  if(kind==='reducer-tee') branch([-.87,.02,0],.25);
  if(kind==='y'||kind==='y-door') branch([-.86,.86,0],.29);
  if(kind==='y-door') branch([.61,.05,0],.26,true);
  mesh(group,'Continuous hollow SWR body',tubeJunction(segments),grey);
  for(const socket of sockets) swrSocket(group,socket.end,socket.direction,socket.radius);
  return group;
}
function reducingTee() {
  const group=new THREE.Group();
  mesh(group,'Smooth unequal CPVC tee',tubeJunction([{from:[-1.02,0,0],to:[1.02,0,0],radius:.42},{from:[0,0,0],to:[0,-.86,0],radius:.28}]),ivory);
  openTube(group,'Reduced branch socket lip',.292,.22,.13,ivory,[0,-.78,0]);return group;
}
function ballValve() {
  const group=new THREE.Group();
  const body=mesh(group,'Open CPVC ball valve body',lathe([[.3,-.86],[.4,-.86],[.43,-.79],[.43,-.48],[.46,-.38],[.46,.36],[.4,.44],[.4,.82],[.3,.82],[.3,-.86]]),ivory);body.rotation.z=-Math.PI/2;
  for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4;
    const rib=mesh(group,'Socket grip rib',new RoundedBoxGeometry(.31,.045,.06,2,.008),ivory,[.64,Math.sin(angle)*.4,Math.cos(angle)*.4]);rib.rotation.x=-angle;
  }
  mesh(group,'Blue valve spindle',new THREE.CylinderGeometry(.145,.145,.3,48),blue,[0,.53,0]);
  mesh(group,'Blue quarter-turn handle',new RoundedBoxGeometry(1.45,.13,.24,3,.045),blue,[0,.75,0]);
  mesh(group,'Handle centre boss',new THREE.CylinderGeometry(.2,.2,.14,48),blue,[0,.76,0]);return group;
}
function endPlug() {
  const group=new THREE.Group(),seal=new THREE.MeshStandardMaterial({name:'Black sealing washer',color:'#29292a',roughness:.85});
  mesh(group,'Hollow CPVC plug socket',lathe([[.27,-.63],[.44,-.63],[.44,-.22],[.5,-.18],[.5,.05],[.34,.08],[.34,.58],[.25,.58],[.25,-.05],[.27,-.05],[.27,-.63]],64),ivory);
  mesh(group,'Hexagonal plug wrench flats',lathe([[.27,-.11],[.49,-.11],[.49,.11],[.27,.11],[.27,-.11]],6),ivory,[0,-.38,0]);
  mesh(group,'Black sealing ring',new THREE.TorusGeometry(.49,.036,10,64),seal,[0,.035,0]).rotation.x=Math.PI/2;
  helicalThread(group,'Continuous plug thread',.345,.14,.53,7,ivory,.013);
  group.rotation.z=-Math.PI/2;return group;
}
function cpvcClip() {
  const group=new THREE.Group(),shape=new THREE.Shape();
  shape.moveTo(-.62,-.38);shape.lineTo(-.62,0);shape.absarc(0,0,.62,Math.PI,0,true);shape.lineTo(.62,-.38);shape.lineTo(.48,-.38);shape.lineTo(.48,0);shape.absarc(0,0,.48,0,Math.PI,false);shape.lineTo(-.48,-.38);shape.closePath();
  mesh(group,'Moulded ivory pipe retaining arch',new THREE.ExtrudeGeometry(shape,{depth:.27,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2,steps:1,curveSegments:48}),ivory);
  mesh(group,'Raised arch moulding',new THREE.TorusGeometry(.55,.035,8,64,Math.PI),ivory,[0,0,.28]);
  for(const side of [-1,1]) {
    const foot=new THREE.Shape();foot.absellipse(0,0,.26,.19,0,Math.PI*2,false);foot.closePath();
    const hole=new THREE.Path();hole.absarc(side*.055,0,.045,0,Math.PI*2,true);foot.holes.push(hole);
    const plate=mesh(group,'Mounting foot with screw hole',new THREE.ExtrudeGeometry(foot,{depth:.025,bevelEnabled:true,bevelSize:.012,bevelThickness:.006,bevelSegments:2,steps:1,curveSegments:16}),ivory,[side*.67,-.375,.13]);plate.rotation.x=Math.PI/2;
  }
  return group;
}
function concealedValve() {
  const group=new THREE.Group();
  const chrome=new THREE.MeshStandardMaterial({name:'Polished chrome trim',color:'#e5e7e4',metalness:1,roughness:.16});
  const handle=new THREE.MeshStandardMaterial({name:'White valve handle',color:'#eeeae0',roughness:.32});
  openTube(group,'Straight-through CPVC valve sockets',.255,.204,1.82,ivory,[0,-.43,0],'x');
  mesh(group,'Moulded vertical valve chamber',lathe([[.2,-.72],[.34,-.72],[.37,-.63],[.37,-.12],[.29,-.07],[.2,-.07],[.2,-.72]]),ivory);
  mesh(group,'Brass cartridge collar',lathe([[.14,-.04],[.25,-.04],[.25,.045],[.21,.085],[.14,.085],[.14,-.04]],64),brass);
  mesh(group,'Chrome escutcheon dish',lathe([[.12,.1],[.2,.1],[.54,.17],[.56,.2],[.55,.235],[.2,.31],[.12,.31],[.12,.1]],96),chrome);
  mesh(group,'Chrome handle stem',lathe([[0,.27],[.105,.27],[.135,.36],[.135,.49],[.2,.52],[0,.52]],64),chrome);
  const grip=mesh(group,'Three-sided tapered white handle',new THREE.CylinderGeometry(.325,.195,.43,3),handle,[0,.73,0]);grip.rotation.y=Math.PI/6;
  mesh(group,'Blue handle indicator',new THREE.CylinderGeometry(.085,.085,.012,40),blue,[0,.951,0]);
  return group;
}
function tripleBrassElbow() {
  const group=new THREE.Group();
  mesh(group,'Flat horizontal moulded connecting rail',new RoundedBoxGeometry(1.81,.09,.055,2,.008),ivory,[0,-.91,-.13]);
  mesh(group,'Flat vertical moulded connecting rail',new RoundedBoxGeometry(.09,1.82,.055,2,.008),ivory,[0,0,-.13]);
  for(const [x,y,top] of [[-.9,-.91,false],[.9,-.91,false],[0,.91,true]]) {
    const part=new THREE.Group();part.position.set(x,y,0);group.add(part);
    const path=new THREE.CubicBezierCurve3(new THREE.Vector3(0,top?.35:-.35,-.13),new THREE.Vector3(0,top?.1:-.1,-.13),new THREE.Vector3(0,0,-.13),new THREE.Vector3(0,0,.18));
    curvedTube(part,path,.157,.112,ivory);
    const mouth=openTube(part,'Brass female outlet insert',.129,.101,.12,brass,[0,0,.18]);mouth.rotation.x=Math.PI/2;
    mesh(part,'Moulded outlet surround',new THREE.TorusGeometry(.145,.025,10,64),ivory,[0,0,.22]);
    helicalThread(part,'Continuous internal brass thread',.102,.135,.225,5,brass,.006,true).rotation.x=Math.PI/2;
  }
  const plate=new THREE.Shape();plate.moveTo(-.19,-.075);plate.lineTo(.19,-.075);plate.lineTo(.19,.075);plate.quadraticCurveTo(.19,.115,.15,.115);plate.lineTo(-.15,.115);plate.quadraticCurveTo(-.19,.115,-.19,.075);plate.closePath();
  for(const x of [-.12,.12]) {const hole=new THREE.Path();hole.absarc(x,.045,.017,0,Math.PI*2,true);plate.holes.push(hole);}
  mesh(group,'Twin-hole mounting plate',new THREE.ExtrudeGeometry(plate,{depth:.035,bevelEnabled:true,bevelSize:.005,bevelThickness:.005,bevelSegments:1,steps:1}),ivory,[0,-.91,-.15]);
  return group;
}
function multiFloorTrap() {
  const group=new THREE.Group();
  const material=grey.clone();material.name='Satin grey multi-floor trap';
  // This photograph shows thin walls and four straight sockets, rather than
  // the thick, softly blended junction used for the other drainage fittings.
  const chamberWall=(radius,holeRadius,inward=false)=>{
    // Triangulate in the unwrapped cylinder, then curve it. Each cutout
    // meets its branch exactly, leaving neither caps nor intersecting walls.
    const shape=new THREE.Shape(),quarter=Math.PI/4,bottom=inward?-.555:-.58;
    shape.moveTo(-quarter,bottom);shape.lineTo(quarter,bottom);shape.lineTo(quarter,.478);shape.lineTo(-quarter,.478);shape.closePath();
    const hole=new THREE.Path();
    for(let i=0;i<=80;i++){const a=-i/80*Math.PI*2,p=[Math.asin(holeRadius*Math.cos(a)/radius),-.14+holeRadius*Math.sin(a)];if(i)hole.lineTo(...p);else hole.moveTo(...p);}
    shape.holes.push(hole);
    const flat=new THREE.ShapeGeometry(shape),points=flat.getAttribute('position');
    const positions=[],normals=[],indices=[],vertices=new Map();
    const vertex=([angle,y],offset)=>{
      const a=angle+offset,key=a.toFixed(8)+':'+y.toFixed(8);
      if(vertices.has(key))return vertices.get(key);
      const index=positions.length/3,sign=inward?-1:1;vertices.set(key,index);
      positions.push(Math.sin(a)*radius,y,Math.cos(a)*radius);normals.push(Math.sin(a)*sign,0,Math.cos(a)*sign);return index;
    };
    const triangle=(a,b,c,offset)=>{
      const edges=[[a,b,c],[b,c,a],[c,a,b]].sort((p,q)=>Math.abs(q[0][0]-q[1][0])-Math.abs(p[0][0]-p[1][0]));
      const [p,q,r]=edges[0];
      if(Math.abs(p[0]-q[0])>.075){const mid=[(p[0]+q[0])/2,(p[1]+q[1])/2];triangle(p,mid,r,offset);triangle(mid,q,r,offset);}
      else {const ids=[vertex(a,offset),vertex(b,offset),vertex(c,offset)];indices.push(...(inward?ids.reverse():ids));}
    };
    for(let side=0;side<4;side++)for(let i=0;i<flat.index.count;i+=3){
      const corners=[0,1,2].map(j=>{const id=flat.index.getX(i+j);return [points.getX(id),points.getY(id)];});triangle(...corners,side*Math.PI/2);
    }
    flat.dispose();
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setIndex(indices);return geometry;
  };
  mesh(group,'Thin chamber exterior with four socket cutouts',chamberWall(.6,.30),material);
  mesh(group,'Open inner chamber wall with four connected bores',chamberWall(.558,.25,true),material);
  mesh(group,'Closed chamber floor',lathe([[0,-.6],[.6,-.6],[.6,-.58],[.558,-.555],[0,-.555],[0,-.6]],96),material);
  const branchWall=(inward=false)=>{
    const positions=[],indices=[],count=80,rings=inward?[[.25,0],[.25,1]]:[[.30,0],[.286,.022],[.28,.05],[.28,1]];
    for(const [radius,offset] of rings)for(let i=0;i<=count;i++){
      const a=i/count*Math.PI*2,z=radius*Math.sin(a);
      const axial=offset===1?1.155:Math.sqrt((inward?.558:.6)**2-z*z)+offset;
      positions.push(axial,-.14+radius*Math.cos(a),z);
    }
    for(let row=0;row<rings.length-1;row++)for(let i=0;i<count;i++){const a=row*(count+1)+i,b=a+count+1;const faces=[a,a+1,b,b,a+1,b+1];indices.push(...(inward?faces.reverse():faces));}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
  };
  for(let i=0;i<4;i++){
    mesh(group,'Smooth socket exterior',branchWall(),material).rotation.y=i*Math.PI/2;
    mesh(group,'Open socket bore',branchWall(true),material).rotation.y=i*Math.PI/2;
  }
  mesh(group,'Thin rolled inlet lip',lathe([[.558,.478],[.6,.478],[.609,.484],[.613,.495],[.607,.508],[.6,.512],[.56,.512],[.558,.504],[.558,.478]],96),material);
  for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const lip=mesh(group,'Fine branch mouth bead',lathe([[.25,-.025],[.28,-.025],[.289,-.014],[.289,.006],[.283,.015],[.25,.015],[.25,-.025]],80),material,[x*1.18,-.14,z*1.18]);
    lip.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(x,0,z));
  }
  // Raised half-deck and dogleg baffle follow the visible moulding. The other
  // half stays open, exposing the chamber and the far branch mouth.
  const angle=.37,u=[Math.cos(angle),-Math.sin(angle)],v=[Math.sin(angle),Math.cos(angle)];
  const point=(a,b,y)=>[u[0]*a+v[0]*b,y,u[1]*a+v[1]*b];
  const horizontal=(shape,top,depth)=>{
    const geometry=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:64});
    const position=geometry.getAttribute('position');
    for(let i=0;i<position.count;i++) position.setXYZ(i,...point(position.getX(i),position.getY(i),top-position.getZ(i)));
    geometry.computeVertexNormals();return geometry;
  };
  const deck=new THREE.Shape();deck.moveTo(0,-.56);deck.lineTo(.14,.19);deck.lineTo(0,.56);deck.absarc(0,0,.56,Math.PI/2,Math.PI*1.5,false);deck.closePath();
  mesh(group,'Raised half-deck',horizontal(deck,.30,.026),material);
  const wall=new THREE.Shape();wall.moveTo(-.012,-.56);wall.lineTo(.127,.19);wall.lineTo(-.012,.56);wall.lineTo(.012,.56);wall.lineTo(.153,.19);wall.lineTo(.012,-.56);wall.closePath();
  mesh(group,'Angled water-seal baffle',horizontal(wall,.49,1.045),material);
  const guide=new THREE.CatmullRomCurve3([[-.43,-.04],[-.43,.23],[-.19,.37],[.035,.29]].map(([a,b])=>new THREE.Vector3(...point(a,b,.305))),false,'catmullrom',0);
  mesh(group,'Fine moulded deck guide',new THREE.TubeGeometry(guide,24,.005,8,false),material);
  mesh(group,'Small deck moulding pin',new THREE.CylinderGeometry(.013,.015,.012,24),material,point(-.32,.05,.306));
  group.traverse(part=>{if(part instanceof THREE.Mesh)part.userData.selfShadow=true;});
  return group;
}
function floorTrap() {
  const group=new THREE.Group();
  const segments=[{from:[0,-.48,0],to:[0,.43,0],radius:.6}];
  const directions=[[1,0,0]];
  for(const [x,,z] of directions) segments.push({from:[0,-.08,0],to:[x*.85,-.08,z*.85],radius:.225});
  mesh(group,'Hollow floor trap with connected branch bores',tubeJunction(segments),grey);
  mesh(group,'Closed water-seal base',new THREE.CylinderGeometry(.59,.55,.08,80),grey,[0,-.475,0]);
  openTube(group,'Raised open floor inlet rim',.63,.48,.065,grey,[0,.435,0]);
  for(const [x,,z] of directions) {
    const socket=mesh(group,'Tapered branch neck and wide open outlet socket',lathe([[.18,.5],[.34,.5],[.34,.6],[.225,.84],[.225,.9],[.365,1.13],[.365,1.61],[.29,1.61],[.29,1.16],[.18,.94],[.18,.5]],80),grey,[0,-.08,0]);
    socket.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(x,0,z));
  }
  return group;
}
class SWRBendPath extends THREE.Curve {
  getPoint(t,target=new THREE.Vector3()) {
    const straight=.5,radius=.52,angle=87.5*Math.PI/180,arc=radius*angle,d=t*(straight*2+arc);
    if(d<straight)return target.set(0,d-.88,0);
    if(d<straight+arc){const a=(d-straight)/radius;return target.set(radius*(1-Math.cos(a)),straight-.88+radius*Math.sin(a),0);}
    const tail=d-straight-arc;return target.set(radius*(1-Math.cos(angle))+tail*Math.sin(angle),straight-.88+radius*Math.sin(angle)+tail*Math.cos(angle),0);
  }
}
function swrBend(door=false) {
  const group=new THREE.Group(),path=new SWRBendPath();
  curvedTube(group,path,.41,.335,grey);
  swrSocket(group,path.getPoint(1).toArray(),path.getTangent(1).toArray(),.41);
  if(door) {
    const axis=new THREE.Vector3(-.55,.84,0).normalize();
    const neck=openTube(group,'Inspection neck',.27,.22,.43,grey,[-.065,.2,0]);neck.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis);
    inspectionCap(group,[-.18,.38,0],axis.toArray(),.29);
  }
  return group;
}
function pvcReducer() {
  const group=new THREE.Group();
  mesh(group,'Open concentric reducer with tapered shoulder',lathe([[.56,-.7],[.64,-.7],[.64,.05],[.43,.29],[.43,.82],[.36,.82],[.36,.27],[.56,.015],[.56,-.7]],96),grey);
  group.scale.y=.84;
  return group;
}
function fitting(material=grey,{cross=false,door=false,plain=false}={}) {
  const group=new THREE.Group();
  mesh(group,'Continuous hollow moulded junction',junctionGeometry(cross),material);
  if(!plain) swrSocket(group,[0,1.04,0],[0,1,0],.43,material);
  const branches=cross?[-1,1]:[1];
  for(const side of branches) {
    if(!plain) swrSocket(group,[side*1.1,.03,0],[side,0,0],.43,material);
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
  const path=new THREE.CatmullRomCurve3([[-.85,.68,0],[-.85,.18,0],[-.7,-.23,0],[-.34,-.39,0],[.04,-.15,0],[.62,.46,0],[.95,.47,0],[1.5,.47,0]].map(point=>new THREE.Vector3(...point)));
  curvedTube(group,path,.35,.285,grey);
  openTube(group,'Straight inlet socket shoulder',.4,.285,.5,grey,[-.85,.52,0]);
  openTube(group,'Straight outlet socket shoulder',.4,.285,.65,grey,[1.18,.47,0],'x');
  return group;
}
function grille(square=false) {
  const group=new THREE.Group(),shape=new THREE.Shape();
  if(square) {shape.moveTo(-1.1,-1.1);shape.lineTo(1.1,-1.1);shape.lineTo(1.1,-.11);shape.absarc(1.1,0,.11,-Math.PI/2,Math.PI/2,true);shape.lineTo(1.1,1.1);shape.lineTo(-1.1,1.1);shape.closePath();}
  else shape.absarc(0,0,1,0,Math.PI*2,false);
  // The two source grilles both have 44 holes in eight staggered-width rows.
  for(let x=-3.5;x<=3.5;x++) for(let y=-3.5;y<=3.5;y++) {
    if(Math.hypot(x,y)>3.6) continue;
    const hole=new THREE.Path();hole.absarc(x*.215,y*.215,square?.068:.061,0,Math.PI*2,true);shape.holes.push(hole);
  }
  const face=new THREE.ExtrudeGeometry(shape,{depth:.065,bevelEnabled:true,bevelSize:.01,bevelThickness:.01,bevelSegments:1,steps:1,curveSegments:12});
  mesh(group,'44-hole drain grille with flat moulded face',face,grey);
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
  ['cpvc-coupler','CPVC Coupler','CPVC Fittings','cpvc-coupler',socket,'products-v2/cpvc-socket-coupler.png',[1.5,.035,2.8]],
  ['black-tank','Jagadamba Black Tank','Water Tank','black-tank',()=>tank(black),'products-v2/black-tank.png',[.22,.18,1.8]],
  ['borewell-casing-pipe','Borewell Casing Pipe','PVC Pipe','borewell-pipe',()=>pipeModel(blue,false,true),'products-v2/borewell-casing-pipe.png',[.05,.9,3]],
  ['ug-drainage-pipe','UG Drainage Pipe','PVC Pipe','drainage-pipe',()=>pipeModel(orange,false,true),'products-v2/ug-drainage-pipe.png',[.05,.9,3]],
  ['pvc-pipe','NS UPVC Pipe','PVC Pipe','pvc-pipe-bundle',()=>pipeModel(pale),'products-v2/pvc-pipe-bundle.png',[.06,1.05,3]],
  ['pvc-pipe-commercial','PVC Pipe (Commercial)','PVC Pipe','pvc-pipe-bundle',()=>pipeModel(pale),'products-v2/pvc-pipe-bundle.png',[.06,1.05,3]],
  ['hdpe-pipe','HDPE PE100 Pipe','HDPE Pipe','hdpe-pipe-bundle',()=>pipeModel(black,true,false),'products/hdpe-pipe-bundle.png',[.06,1.05,3]],
  ['cpvc-pipe-sdr11','CPVC Pipe SDR 11','CPVC Pipe','cpvc-pipe-bundle',()=>pipeModel(ivory),'products/cpvc-pipe-bundle.png',[.06,1.05,3]],
  ['cpvc-elbow-45','CPVC Elbow 45°','CPVC Fittings','cpvc-elbow-45',()=>bend45(),'products-v2/cpvc-elbow-45.png',[-.35,.35,2]],
  ['cpvc-reducer-bush','CPVC Reducer Bush','CPVC Fittings','cpvc-reducer-bush',reducerBush,'products-v2/cpvc-reducer-bush.png',[.5,.9,1.8]],
  ['cpvc-mta-brass','CPVC Male Threaded Adapter (Brass)','CPVC Fittings','cpvc-mta-brass',()=>adapter(),'products-v2/cpvc-mta-brass.png',[.5,.6,2]],
  ['cpvc-mta-hex-brass','CPVC MTA Hex Brass','CPVC Fittings','cpvc-mta-brass',()=>adapter(),'products-v2/cpvc-mta-brass.png',[.5,.6,2]],
  ['cpvc-fta','CPVC Female Threaded Adapter','CPVC Fittings','cpvc-fta',()=>adapter(true,true),'products-v2/cpvc-fta.png',[-1.1,.4,2.6]],
  ['cpvc-fta-brass','CPVC FTA Brass (Female Threaded Adapter)','CPVC Fittings','cpvc-fta',()=>adapter(true,true),'products-v2/cpvc-fta.png',[-1.1,.4,2.6]],
  ['cpvc-fta-hex-brass','CPVC FTA Hex Brass','CPVC Fittings','cpvc-fta',()=>adapter(true,true),'products-v2/cpvc-fta.png',[-1.1,.4,2.6]],
  ['cpvc-male-adapter-plastic','CPVC Male Adapter (Plastic Threaded)','CPVC Fittings','cpvc-mta-plastic',()=>adapter(false),'products-v2/cpvc-male-adapter-plastic.png',[.5,.6,2]],
  ['pvc-coupler','PVC Coupler','PVC Fittings','pvc-coupler',pvcCoupler,'products-v2/pvc-coupler.png',[.15,.9,3]],
  ['pvc-end-cap','PVC End Cap','PVC Fittings','pvc-end-cap',endCap,'products-v2/pvc-end-cap.png',[.15,.45,3]],
  ['pvc-bend-45','PVC Bend 45°','PVC Fittings','pvc-bend-45',()=>bend45(grey,true),'products-v2/pvc-bend-45.png',[-.35,.35,2]],
  ['cpvc-cross-tee','CPVC Cross TEE','CPVC Fittings','cpvc-cross-tee',()=>fitting(ivory,{cross:true,plain:true}),'products-v2/cpvc-cross-tee-b.png',[-1.7,1.3,2.8]],
  ['pvc-single-tee','PVC Single Tee','PVC Fittings','pvc-single-tee',()=>fitting(grey),'products-v2/pvc-single-tee.png',[1,.5,2.8]],
  ['pvc-double-tee','PVC Double Tee','PVC Fittings','pvc-double-tee',()=>fitting(grey,{cross:true}),'products-v2/pvc-double-tee.png',[.4,.6,2.8]],
  ['pvc-p-trap','PVC P Trap','PVC Fittings','pvc-p-trap',pTrap,'products-v2/pvc-p-trap.png',[.4,.6,2.8]],
  ['pvc-square-tile-jali','PVC Square Tile with Jali','PVC Fittings','pvc-square-jali',()=>grille(true),'products-v2/pvc-square-tile-jali.png',[.05,1.7,2]],
  ['pvc-round-jali','PVC Round Jali','PVC Fittings','pvc-round-jali',()=>grille(false),'products-v2/pvc-round-jali.png',[1.1,-.6,1.8]],
  ['pvc-metal-clip','PVC Metal Pipe Clip','PVC Fittings','pvc-metal-clip',metalClip,'products-v2/pvc-metal-clip.png',[.3,.4,2]],
  ['cpvc-reducing-tee','CPVC Reducer Tee','CPVC Fittings','cpvc-reducing-tee',reducingTee,'products-v2/cpvc-reducing-tee.png',[-.7,-1.1,2.6]],
  ['cpvc-ball-valve','CPVC Ball Valve','CPVC Fittings','cpvc-ball-valve',ballValve,'products-v2/cpvc-ball-valve.png',[-1.2,.75,2.6]],
  ['cpvc-end-plug','CPVC End Plug','CPVC Fittings','cpvc-end-plug',endPlug,'products-v2/cpvc-end-plug.png',[-1.1,.7,2]],
  ['cpvc-pipe-clip','CPVC Metal Pipe Clip','CPVC Fittings','cpvc-pipe-clip',cpvcClip,'products-v2/cpvc-pipe-clip.png',[1,.7,2.8]],
  ['pvc-single-tee-door','PVC Single Tee Door','PVC Fittings','pvc-single-tee-door',()=>inspectionFitting('single-door'),'products-v2/pvc-single-tee-door.png',[-.6,.5,2.6]],
  ['pvc-double-tee-door','PVC Double Tee (With Door)','PVC Fittings','pvc-double-tee-door',()=>inspectionFitting('double-door'),'products-v2/swr-double-tee-door.png',[.65,.6,2.8]],
  ['pvc-cleaning-pipe','PVC Cleaning Pipe','PVC Fittings','pvc-cleaning-pipe',()=>inspectionFitting('cleaning'),'products-v2/pvc-cleaning-pipe.png',[1.2,.6,2.8]],
  ['pvc-reducer-tee','PVC Reducer Tee','PVC Fittings','pvc-reducer-tee',()=>inspectionFitting('reducer-tee'),'products-v2/pvc-reducer-tee.png',[-1.1,.65,2.8]],
  ['pvc-single-y','PVC Single "Y"','PVC Fittings','pvc-single-y',()=>inspectionFitting('y'),'products-v2/pvc-single-y.png',[-.5,.6,2.8]],
  ['pvc-reducer-y','PVC Reducer "Y"','PVC Fittings','pvc-single-y',()=>inspectionFitting('y'),'products-v2/pvc-single-y.png',[-.5,.6,2.8]],
  ['pvc-single-y-door','PVC Single "Y" (With Door)','PVC Fittings','pvc-single-y-door',()=>inspectionFitting('y-door'),'products-v2/pvc-single-y-door.png',[-.4,.7,2.8]],
  ['cpvc-concealed-valve','Concealed Valve','CPVC Fittings','cpvc-concealed-valve',concealedValve,'products-v2/cpvc-concealed-valve.png',[1.15,.9,3]],
  ['cpvc-triple-female-elbow','CPVC Triple Brass Elbow','CPVC Fittings','cpvc-triple-brass-elbow',tripleBrassElbow,'products-v2/cpvc-triple-female-elbow.png',[.08,.15,3]],
  ['pvc-multi-floor-trap','PVC Multi Floor Trap','PVC Fittings','pvc-multi-floor-trap',multiFloorTrap,'products-v2/pvc-multi-floor-trap.png',[1.7,5.7,3]],
  ['pvc-nahani-trap','PVC Nahani Trap','PVC Fittings','pvc-nahani-trap',floorTrap,'products-v2/pvc-nahani-trap.png',[-.4,1.25,3]],
  ['pvc-bend-87-5','PVC Bend 87.5°','PVC Fittings','pvc-bend-87-5',()=>swrBend(false),'products-v2/pvc-bend-87-5-b.png',[1.1,.7,3]],
  ['pvc-door-bend-87-5','PVC Door Bend 87.5°','PVC Fittings','pvc-door-bend-87-5',()=>swrBend(true),'products-v2/pvc-bend-87-5.png',[1.1,.7,3]],
  ['pvc-reducer','PVC Reducer','PVC Fittings','pvc-reducer',pvcReducer,'products-v2/pvc-socket-plug.png',[.2,.1,3]],
];
const catalogue=[],written=new Map(),requestedModels=new Set(process.argv.slice(2));
for(const name of requestedModels)if(!definitions.some(entry=>entry[3]===name)&&!['pvc-pipe-single','cpvc-pipe-single','hdpe-pipe-single'].includes(name))throw Error('Unknown model: '+name);
function modelUrl(name,binary) {return `/models/${name}.glb?v=${createHash('sha256').update(binary).digest('hex').slice(0,10)}`;}
const pipeDetails={
  'pvc-pipe-bundle':()=>pipeModel(pale,false),
  'cpvc-pipe-bundle':()=>pipeModel(ivory,false),
  'hdpe-pipe-bundle':()=>pipeModel(black,false),
};
async function writeModel(name,create,label,reference) {
  if(requestedModels.size&&!requestedModels.has(name))return modelUrl(name,await readFile(new URL(`${name}.glb`,output)));
  const group=create(),labelAsset=group.userData.labelAsset??'tank-label.png';
  addEmbeddedBrand(group,name);
  group.name=label;group.userData={reference,illustrative:true,geometryVersion:4,units:'relative; not to scale'};
  group.updateMatrixWorld(true);
  let binary=Buffer.from(await new GLTFExporter().parseAsync(group,{binary:true}));
  let labelled=false;group.traverse(part=>{if(part.material?.name==='Brand mark') labelled=true;});
  if(labelled) binary=embedLabel(binary,await readFile(new URL('./model-assets/'+labelAsset,import.meta.url)));
  await writeFile(new URL(`${name}.glb`,output),binary);
  if(['green-tank','cpvc-elbow-90','cpvc-coupler'].includes(name)) await writeFile(new URL(`${name}.obj`,output),new OBJExporter().parse(group));
  console.log(`${name}: ${(binary.length/1024).toFixed(0)} KB GLB`);
  return modelUrl(name,binary);
}
for (const [id,label,category,name,create,photo,viewFrom] of definitions) {
  const reference='/images/'+photo;
  await readFile(new URL('../public'+reference,import.meta.url));
  if(written.has(name)) { catalogue.push({...written.get(name),id,label,category,reference,viewFrom}); continue; }
  const src=await writeModel(name,create,label,reference);
  const detail=pipeDetails[name]?{label:'Single pipe',src:await writeModel(name.replace('-bundle','-single'),pipeDetails[name],label+' — single pipe',reference),viewFrom:[.06,1.05,3]}:undefined;
  const fov=/coupler|pipe|bundle/.test(name)?20:undefined;
  const entry={id,label,category,reference,viewFrom,src,...(fov?{fov}:{}),...(name==='pvc-multi-floor-trap'?{zoom:1.16}:{}),...(detail?{detail}:{})};
  written.set(name,entry);catalogue.push(entry);
}
await writeFile(new URL('../src/data/productModelCatalog.ts',import.meta.url),['// Generated by npm run models:generate from the supplied product photographs.','export const PRODUCT_MODEL_CATALOG = '+JSON.stringify(catalogue,null,2)+' as const;',''].join(String.fromCharCode(10)));
console.log(`${catalogue.length} catalogue identities, ${written.size} primary meshes and ${Object.keys(pipeDetails).length} single-pipe details.`);
