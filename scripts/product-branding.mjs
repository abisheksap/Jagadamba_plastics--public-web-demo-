import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const artwork=JSON.parse(await readFile(new URL('./model-assets/brand-outline.json',import.meta.url),'utf8'));
const outline=(entry)=>entry.shapes.map(({outer,holes})=>{
  const shape=new THREE.Shape(outer.map(p=>new THREE.Vector2(...p)));
  shape.holes=holes.map(path=>new THREE.Path(path.map(p=>new THREE.Vector2(...p))));return shape;
});
const logo=outline(artwork.logo),wordmark=outline(artwork.wordmark);

// Target coordinates are local to each moulding, so a logo rotates and scales
// with the actual product. No marks are projected onto openings or threads.
const placements={
  'cpvc-elbow-90':{target:'Compact smooth elbow wall',center:[.2,.27,0],width:.6},
  'cpvc-coupler':{target:'Hollow socket with internal pipe stop',width:1.05,up:[1,0,0]},
  'cpvc-elbow-45':{target:'Smooth moulded bend',center:[-.07,-.2,0],width:.53},
  'cpvc-reducer-bush':{target:'Open reducing bush',center:[0,.571,.48],normal:[0,1,0],up:[0,0,-1],width:.8,mode:'wordmark',arcRadius:.48,depth:.0018,contrast:.93},
  'cpvc-mta-brass':{target:'Short CPVC socket body',width:.6},
  'cpvc-fta':{target:'Compact female adapter body',center:[0,-.43,0],width:.5},
  'cpvc-mta-plastic':{target:'Short CPVC socket body',width:.6,up:[1,0,0]},
  'pvc-coupler':{target:'Double socket with raised open lip and recessed pipe seats',width:.72},
  'pvc-end-cap':{target:'Closed-bottom PVC end cap',width:.75,normal:[0,0,-1],up:[0,-1,0]},
  'pvc-bend-45':{target:'Smooth moulded bend',center:[-.07,-.2,0],width:.53},
  'cpvc-cross-tee':{target:'Continuous hollow moulded junction',width:.64},
  'pvc-single-tee':{target:'Continuous hollow moulded junction',width:.64},
  'pvc-double-tee':{target:'Continuous hollow moulded junction',width:.64},
  'pvc-p-trap':{target:'Smooth moulded bend',center:[-.3,-.33,0],width:.6},
  'pvc-square-jali':{target:'44-hole drain grille with flat moulded face',center:[0,-.94,0],width:.66,mode:'wordmark'},
  'pvc-round-jali':{target:'44-hole drain grille with flat moulded face',center:[0,-.88,0],width:.44,mode:'wordmark'},
  'pvc-metal-clip':{target:'Screw mounting foot',center:[.08,0,0],width:.17,mode:'wordmark',normal:[0,0,-1]},
  'cpvc-reducing-tee':{target:'Smooth unequal CPVC tee',width:.65},
  'cpvc-ball-valve':{target:'Open CPVC ball valve body',width:.67,up:[-1,0,0]},
  'cpvc-end-plug':{target:'Hollow CPVC plug socket',center:[0,-.26,0],width:.5,up:[-1,0,0]},
  'cpvc-pipe-clip':{target:'Raised arch moulding',center:[0,.55,0],width:.22,mode:'wordmark'},
  'pvc-single-tee-door':{target:'Continuous hollow SWR body',center:[0,.43,0],width:.56},
  'pvc-double-tee-door':{target:'Continuous hollow SWR body',center:[0,.53,0],width:.56},
  'pvc-cleaning-pipe':{target:'Continuous hollow SWR body',center:[0,.43,0],width:.56},
  'pvc-reducer-tee':{target:'Continuous hollow SWR body',center:[0,.35,0],width:.56},
  'pvc-single-y':{target:'Continuous hollow SWR body',center:[0,-.3,0],width:.56},
  'pvc-single-y-door':{target:'Continuous hollow SWR body',center:[0,-.3,0],width:.56},
  'cpvc-concealed-valve':{target:'Moulded vertical valve chamber',center:[0,-.38,0],width:.47},
  'cpvc-triple-brass-elbow':{target:'Twin-hole mounting plate',center:[0,-.028,0],width:.24,mode:'wordmark'},
  'pvc-multi-floor-trap':{target:'Raised half-deck',center:[-.27,.3,.025],normal:[0,1,0],up:[-.3616,0,-.9323],width:.29,mode:'stacked'},
  'pvc-nahani-trap':{target:'Hollow floor trap with connected branch bores',center:[0,-.15,0],width:.6},
  'pvc-bend-87-5':{target:'Smooth moulded bend',center:[.1,-.19,0],width:.55},
  'pvc-door-bend-87-5':{target:'Smooth moulded bend',center:[.1,-.19,0],width:.55},
  'pvc-reducer':{target:'Open concentric reducer with tapered shoulder',center:[0,.165,0],width:.6,mode:'wordmark',depth:.003},
};

export function addEmbeddedBrand(group,name) {
  const config=placements[name];
  if(!config)return; // Tanks and pipes retain their source-derived printing.
  const target=group.getObjectByName(config.target);
  if(!(target instanceof THREE.Mesh))throw Error('Missing branding surface: '+name);
  const mode=config.mode??'horizontal',width=config.width;
  const parts=[];
  const extrude=(shapes,height,x,y)=>{
    const geometry=new THREE.ExtrudeGeometry(shapes,{depth:.006,steps:1,bevelEnabled:false});
    geometry.scale(height,height,1);geometry.translate(x,y,0);parts.push(geometry);
  };
  if(mode==='wordmark')extrude(wordmark,width/artwork.wordmark.aspect,0,0);
  else if(mode==='stacked'){
    extrude(logo,width/artwork.logo.aspect*.88,0,.035);
    extrude(wordmark,width/artwork.wordmark.aspect,0,-width*.6);
  }else {
    const height=width/(artwork.logo.aspect+.18+artwork.wordmark.aspect*.32);
    extrude(logo,height,-width/2+artwork.logo.aspect*height/2,0);
    extrude(wordmark,height*.32,width/2-artwork.wordmark.aspect*height*.16,0);
  }
  const geometry=mergeGeometries(parts);parts.forEach(part=>part.dispose());
  if(config.arcRadius) {
    // Curve the supplied wordmark along the reducer's moulded annular face.
    const position=geometry.getAttribute('position'),normals=geometry.getAttribute('normal'),radius=config.arcRadius;
    for(let i=0;i<position.count;i++) {
      const angle=position.getX(i)/radius,radial=radius-position.getY(i),sin=Math.sin(angle),cos=Math.cos(angle);
      position.setXY(i,sin*radial,radius-cos*radial);
      const x=normals.getX(i),y=normals.getY(i);
      normals.setXY(i,x*cos-y*sin,x*sin+y*cos);
    }
  }
  const normal=new THREE.Vector3(...(config.normal??[0,0,1])).normalize();
  const up=new THREE.Vector3(...(config.up??[0,1,0])).normalize();
  const right=new THREE.Vector3().crossVectors(up,normal).normalize();up.crossVectors(normal,right);
  const centre=new THREE.Vector3(...(config.center??[0,0,0]));
  // Restrict ray tests to triangles beneath the artwork footprint. This keeps
  // generation fast even for the high-resolution hollow junction mouldings.
  geometry.computeBoundingBox();
  const bounds=geometry.boundingBox,source=target.geometry,sourcePosition=source.getAttribute('position'),sourceNormal=source.getAttribute('normal');
  const points=[],normals=[],sourceIndex=source.index,triangleCount=(sourceIndex?.count??sourcePosition.count)/3;
  for(let triangle=0;triangle<triangleCount;triangle++) {
    const ids=[0,1,2].map(corner=>sourceIndex?sourceIndex.getX(triangle*3+corner):triangle*3+corner);
    const vertices=ids.map(id=>new THREE.Vector3().fromBufferAttribute(sourcePosition,id));
    const footprint=vertices.map(vertex=>{const local=vertex.clone().sub(centre);return [local.dot(right),local.dot(up)];});
    if(Math.max(...footprint.map(p=>p[0]))<bounds.min.x||Math.min(...footprint.map(p=>p[0]))>bounds.max.x||Math.max(...footprint.map(p=>p[1]))<bounds.min.y||Math.min(...footprint.map(p=>p[1]))>bounds.max.y)continue;
    for(let corner=0;corner<3;corner++){points.push(...vertices[corner].toArray());normals.push(sourceNormal.getX(ids[corner]),sourceNormal.getY(ids[corner]),sourceNormal.getZ(ids[corner]));}
  }
  const probeGeometry=new THREE.BufferGeometry();probeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));probeGeometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  const probe=new THREE.Mesh(probeGeometry,target.material);probe.updateMatrixWorld();
  const ray=new THREE.Raycaster(),cache=new Map(),position=geometry.getAttribute('position'),normalAttribute=geometry.getAttribute('normal');
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),key=x.toFixed(6)+':'+y.toFixed(6);
    let surface=cache.get(key);
    if(!surface){
      const origin=centre.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(normal,3);
      ray.set(origin,normal.clone().negate());
      const hit=ray.intersectObject(probe,false)[0];
      if(!hit)throw Error('Branding crosses an opening on '+name+' at '+key);
      surface={point:hit.point,normal:hit.normal??hit.face.normal};cache.set(key,surface);
    }
    const depth=position.getZ(i)>0?(config.depth??Math.max(width*.012,.0025)):-.0015;
    position.setXYZ(i,...surface.point.clone().addScaledVector(normal,depth).toArray());
    // Keep cap and edge normals distinct so tiny letters have clean faces,
    // while the front normals follow the curvature of the moulding.
    const originalZ=normalAttribute.getZ(i);
    const faceNormal=Math.abs(originalZ)>.5?surface.normal.clone().multiplyScalar(Math.sign(originalZ)):right.clone().multiplyScalar(normalAttribute.getX(i)).addScaledVector(up,normalAttribute.getY(i));
    if(Math.abs(originalZ)<.5)faceNormal.addScaledVector(surface.normal,-faceNormal.dot(surface.normal));
    if(faceNormal.lengthSq()<1e-10)faceNormal.copy(surface.normal);
    normalAttribute.setXYZ(i,...faceNormal.normalize().toArray());
  }
  probeGeometry.dispose();geometry.deleteAttribute('uv');
  const welded=mergeVertices(geometry,1e-6);geometry.dispose();
  welded.computeBoundingBox();welded.computeBoundingSphere();
  const material=target.material.clone();material.name='Moulded JP / Jagadamba branding';
  material.color.multiplyScalar(config.contrast??.78);material.roughness=Math.min(material.roughness+.08,.8);
  const stamp=new THREE.Mesh(welded,material);stamp.name='Embedded JP logo and Jagadamba wordmark';
  stamp.userData={branding:'JP / Jagadamba',method:'surface-conforming embossed geometry',source:'supplied company artwork',selfShadow:true};
  target.add(stamp);
}
