// Photo-referenced display models, in relative units. Not manufacturing CAD.
// Regenerate with: npm run models:generate
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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
const ivory = new THREE.MeshStandardMaterial({ name: 'Satin CPVC', color: '#dfc991', roughness: .43 });
const grey = new THREE.MeshStandardMaterial({ name: 'Grey PVC', color: '#939daa', roughness: .52 });
const black = new THREE.MeshStandardMaterial({ name: 'Black polyethylene', color: '#202022', roughness: .52 });
const blue = new THREE.MeshStandardMaterial({ name: 'Blue casing pipe', color: '#0871ab', roughness: .46 });
const orange = new THREE.MeshStandardMaterial({ name: 'Orange drainage pipe', color: '#ed7b06', roughness: .5 });
const pale = new THREE.MeshStandardMaterial({ name: 'Pale grey PVC pipe', color: '#c8d6dc', roughness: .5 });
const brass = new THREE.MeshStandardMaterial({ name: 'Brass thread', color: '#bc9146', metalness: .65, roughness: .4 });
const steel = new THREE.MeshStandardMaterial({ name: 'Steel clip', color: '#a6acb2', metalness: .7, roughness: .42 });
const brand = new THREE.MeshStandardMaterial({ name: 'Brand mark', color: '#ffffff', emissive:'#ffffff', emissiveIntensity:.18, roughness: .7, transparent: true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
function mesh(parent, name, geometry, material, position = [0, 0, 0]) {
  const part = new THREE.Mesh(geometry, material);
  part.name = name; part.position.set(...position); parent.add(part); return part;
}
function lathe(points, segments=64) { return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments); }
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
  const geometry=new THREE.CylinderGeometry(radius,radius,height,32,1,true,-.45,.9);
  const uv=geometry.getAttribute('uv');
  for(let i=0;i<uv.count;i++) {const u=uv.getX(i),v=uv.getY(i);uv.setXY(i,1-v,1-u);}
  return mesh(parent,'Photograph-derived brand mark',geometry,material,position);
}
function pipeModel(material,bundled=true,flared=true) {
  const group=new THREE.Group();
  const offsets=bundled?[[-.29,0,0],[.29,.08,0],[0,.22,-.47],[-.54,-.1,-.36],[.54,-.08,-.36]]:[[0,0,0]];
  for(const [x,y,z] of offsets) {
    openTube(group,'Hollow pipe',.245,.204,3.8,material,[x,y,z]);
    if(flared) openTube(group,'Socket mouth',.27,.235,.36,material,[x,y+1.73,z]);
    const ink=brand.clone();
    ink.color.set(material===pale||material===ivory?'#30444b':'#ffffff');
    ink.emissiveIntensity=material===pale||material===ivory?0:.15;
    const marking=brandBand(group,.247,.78,[x,y+.15,z],ink);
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
  if(female) {
    mesh(group,'Compact female adapter body',lathe([[.35,-.64],[.45,-.64],[.47,-.6],[.47,-.25],[.505,-.2],[.505,.57],[.48,.62],[.4,.62],[.4,.13],[.35,.13],[.35,-.64]]),ivory);
    openTube(group,'Recessed metal female insert',.398,.325,.43,steel,[0,.38,0]);
    for(let i=0;i<8;i++) mesh(group,'Internal female thread',new THREE.TorusGeometry(.327,.012,6,48),steel,[0,.2+i*.05,0]).rotation.x=Math.PI/2;
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      const rib=mesh(group,'Moulded grip rib',new RoundedBoxGeometry(.055,.64,.065,2,.01),ivory,[Math.sin(a)*.51,.12,Math.cos(a)*.51]); rib.rotation.y=a;
    }
    group.rotation.z=Math.PI/2;
    return group;
  }
  openTube(group,'Short CPVC socket body',.49,.37,.74,ivory,[0,-.22,0]);
  const insertMaterial=metal?brass:ivory;
  mesh(group,'Hexagonal wrench grip',lathe([[.33,-.1],[.56,-.1],[.56,.1],[.33,.1],[.33,-.1]],6),insertMaterial,[0,.2,0]);
  openTube(group,'Male threaded spigot',.4,.3,.48,insertMaterial,[0,.48,0]);
  for(let i=0;i<8;i++) mesh(group,'Thread crest',new THREE.TorusGeometry(.405,.012,6,48),insertMaterial,[0,.285+i*.058,0]).rotation.x=Math.PI/2;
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
  mesh(group,'Fine socket rim',new THREE.TorusGeometry(r*1.17,.013,8,64),material,[0,.17,0]).rotation.x=Math.PI/2;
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
  for(let i=0;i<8;i++) mesh(group,'Male thread crest',new THREE.TorusGeometry(.345,.013,6,48),ivory,[0,.14+i*.056,0]).rotation.x=Math.PI/2;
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
    const plate=mesh(group,'Mounting foot with screw hole',new THREE.ExtrudeGeometry(foot,{depth:.055,bevelEnabled:true,bevelSize:.025,bevelThickness:.012,bevelSegments:2,steps:1,curveSegments:16}),ivory,[side*.67,-.4,.13]);plate.rotation.x=Math.PI/2;
  }
  return group;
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
];
const catalogue=[],written=new Map();
for (const [id,label,category,name,create,photo,viewFrom] of definitions) {
  const reference='/images/'+photo;
  await readFile(new URL('../public'+reference,import.meta.url));
  if(written.has(name)) { catalogue.push({...written.get(name),id,label,category,reference,viewFrom}); continue; }
  const group=create(); group.name=label; group.userData={reference,illustrative:true,geometryVersion:3,units:'relative; not to scale'};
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
