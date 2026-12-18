import * as THREE from 'three';
import { WeatherType } from '../types';
import { TreeMaterialFactory } from './TreeMaterialFactory';

type InstanceRecord = { position: THREE.Vector3; scale: THREE.Vector3; rotation: THREE.Euler; phase: number; };
export interface GardenSurfaceOptions { seed?: number; lowPower?: boolean; radius?: number; }

function rng(seed:number) { let s=seed>>>0; return () => ((s=(s*1664525+1013904223)>>>0)/4294967296); }
const TAU=Math.PI*2;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));

/**
 * Close-range forest-floor dressing. It deliberately avoids uniform scatter:
 * objects are grouped into small organic colonies, leave a clear planting
 * radius around the trunk, and respond to rain, frost, snow and seasonal light.
 */
export class GardenSurfaceDetailSystem {
  public readonly root=new THREE.Group();
  private readonly scene:THREE.Scene;
  private readonly lowPower:boolean;
  private readonly radius:number;
  private readonly random:()=>number;
  private readonly records:InstanceRecord[]=[];
  private readonly meshes:THREE.InstancedMesh[]=[];
  private readonly geometries:THREE.BufferGeometry[]=[];
  private readonly materials:THREE.Material[]=[];
  private readonly mossMaterial:THREE.MeshStandardMaterial;
  private readonly stoneMaterial:THREE.MeshStandardMaterial;
  private readonly leafMaterial:THREE.MeshStandardMaterial;
  private readonly snowMaterial:THREE.MeshStandardMaterial;
  private readonly dummy=new THREE.Object3D();
  private readonly mossMesh:THREE.InstancedMesh;
  private readonly stoneMesh:THREE.InstancedMesh;
  private readonly litterMesh:THREE.InstancedMesh;
  private readonly snowMesh:THREE.InstancedMesh;
  private weather:WeatherType='snow';
  private wetness=0.25;
  private snowCover=0.12;
  private elapsed=0;
  private disposed=false;

  constructor(scene:THREE.Scene,options:GardenSurfaceOptions={}) {
    this.scene=scene; this.lowPower=options.lowPower??false;
    this.radius=options.radius??3.2;
    this.random=rng(options.seed??73491);
    this.root.name='garden-forest-floor-detail';
    this.scene.add(this.root);
    this.mossMaterial=TreeMaterialFactory.createMossMaterial();
    this.stoneMaterial=TreeMaterialFactory.createStoneMaterial();
    this.leafMaterial=TreeMaterialFactory.createLeafMaterial();
    this.snowMaterial=TreeMaterialFactory.createSnowMaterial();
    this.materials.push(this.mossMaterial,this.stoneMaterial,this.leafMaterial,this.snowMaterial);
    const factor=this.lowPower?0.48:1;
    const mossCount=Math.floor(90*factor),stoneCount=Math.floor(72*factor);
    const litterCount=Math.floor(260*factor),snowCount=Math.floor(140*factor);
    const mossGeo=this.keep(new THREE.SphereGeometry(1,9,6));
    const stoneGeo=this.keep(new THREE.DodecahedronGeometry(1,0));
    const leafGeo=this.keep(this.makeLeafGeometry());
    const snowGeo=this.keep(new THREE.SphereGeometry(1,7,5));
    this.mossMesh=this.makeMesh(mossGeo,this.mossMaterial,mossCount*4,'moss-colonies');
    this.stoneMesh=this.makeMesh(stoneGeo,this.stoneMaterial,stoneCount,'weathered-pebbles');
    this.litterMesh=this.makeMesh(leafGeo,this.leafMaterial,litterCount,'fallen-needle-litter');
    this.snowMesh=this.makeMesh(snowGeo,this.snowMaterial,snowCount,'ground-snow-pockets');
    this.populateMoss(mossCount);
    this.populateStones(stoneCount);
    this.populateLitter(litterCount);
    this.populateSnow(snowCount);
  }

  private keep<T extends THREE.BufferGeometry>(g:T):T { this.geometries.push(g); return g; }
  private makeMesh(geo:THREE.BufferGeometry,mat:THREE.Material,count:number,name:string) {
    const mesh=new THREE.InstancedMesh(geo,mat,count);
    mesh.name=name; mesh.count=0; mesh.castShadow=true; mesh.receiveShadow=true;
    this.root.add(mesh); this.meshes.push(mesh); return mesh;
  }
  private makeLeafGeometry() {
    const shape=new THREE.Shape();
    shape.moveTo(0,0); shape.quadraticCurveTo(0.09,0.08,0.035,0.2);
    shape.quadraticCurveTo(0,0.25,-0.035,0.2); shape.quadraticCurveTo(-0.09,0.08,0,0);
    const geo=new THREE.ShapeGeometry(shape,5);
    geo.rotateX(-Math.PI/2); geo.translate(0,0.012,0);
    return geo;
  }
  private groundPoint(minRadius:number,maxRadius:number) {
    const angle=this.random()*TAU;
    const scale=this.radius/3.2;
    const radius=(minRadius+Math.sqrt(this.random())*(maxRadius-minRadius))*scale;
    return new THREE.Vector3(Math.cos(angle)*radius,0.37,Math.sin(angle)*radius);
  }
  private populateMoss(count:number) {
    for(let i=0;i<count;i++) {
      const p=this.groundPoint(1.05,2.72);
      const colony=1+Math.floor(this.random()*4);
      const scale=new THREE.Vector3(0.13+this.random()*0.24,0.018+this.random()*0.018,0.12+this.random()*0.23);
      for(let c=0;c<colony;c++) {
        const q=p.clone().add(new THREE.Vector3((this.random()-0.5)*0.2,0,(this.random()-0.5)*0.2));
        this.place(this.mossMesh,q,scale.clone().multiplyScalar(0.72+this.random()*0.55),new THREE.Euler(0,this.random()*TAU,0));
      }
    }
  }
  private populateStones(count:number) {
    for(let i=0;i<count;i++) {
      const p=this.groundPoint(1.25,3.15);
      const s=0.025+this.random()*0.085;
      this.place(this.stoneMesh,p,new THREE.Vector3(s*1.4,s*0.62,s),new THREE.Euler(this.random()*0.5,this.random()*TAU,this.random()*0.5));
    }
  }
  private populateLitter(count:number) {
    for(let i=0;i<count;i++) {
      const p=this.groundPoint(0.9,3.0);
      const length=0.09+this.random()*0.22;
      const width=0.007+this.random()*0.006;
      this.place(this.litterMesh,p,new THREE.Vector3(width,length,width),new THREE.Euler(-0.04+this.random()*0.08,this.random()*TAU,(this.random()-0.5)*0.3));
    }
  }
  private populateSnow(count:number) {
    for(let i=0;i<count;i++) {
      const p=this.groundPoint(1.0,3.1);
      const s=0.045+this.random()*0.13;
      this.place(this.snowMesh,p,new THREE.Vector3(s*1.5,s*0.26,s),new THREE.Euler(0,this.random()*TAU,0),true);
    }
  }
  private place(mesh:THREE.InstancedMesh,p:THREE.Vector3,s:THREE.Vector3,r:THREE.Euler,snow=false) {
    const index=mesh.count++;
    this.dummy.position.copy(p); this.dummy.scale.copy(s); this.dummy.rotation.copy(r);
    this.dummy.updateMatrix(); mesh.setMatrixAt(index,this.dummy.matrix);
    if(snow) this.records.push({position:p.clone(),scale:s.clone(),rotation:r.clone(),phase:this.random()*TAU});
  }

  public setWeather(weather:WeatherType) {
    this.weather=weather;
    this.mossMaterial.color.setHex(weather==='frost'?0x607b68:0x47754a);
    this.leafMaterial.color.setHex(weather==='snow'?0x5b4936:0x8a6842);
    this.snowMesh.visible=weather==='snow'||weather==='frost'||this.snowCover>0.08;
    this.wetness=weather==='snow'?0.42:weather==='frost'?0.18:weather==='windy'?0.12:0.2;
  }
  public setSnowCover(amount:number) { this.snowCover=clamp(amount,0,1); this.snowMesh.visible=this.snowCover>0.02; }
  public setWetness(amount:number) { this.wetness=clamp(amount,0,1); }

  public animate(delta:number) {
    if(this.disposed) return;
    const dt=Math.min(0.05,Math.max(0,delta)); this.elapsed+=dt;
    if(this.weather==='snow') this.snowCover=Math.min(1,this.snowCover+dt*0.002);
    else if(this.weather==='sunny') this.snowCover=Math.max(0,this.snowCover-dt*0.0012);
    this.snowMesh.visible=this.snowCover>0.015;
    this.snowMaterial.opacity=0.65+this.snowCover*0.35;
    this.snowMaterial.transparent=this.snowCover<0.2;
    const mossPulse=0.985+Math.sin(this.elapsed*0.45)*0.012;
    this.mossMesh.scale.set(mossPulse,1,mossPulse);
    this.mossMaterial.roughness=clamp(0.98-this.wetness*0.22,0.7,1);
    this.stoneMaterial.roughness=clamp(0.92-this.wetness*0.18,0.68,1);
    for(let i=0;i<this.records.length;i++) {
      const record=this.records[i];
      const sway=Math.sin(this.elapsed*0.4+record.phase)*0.003;
      this.dummy.position.copy(record.position); this.dummy.position.y+=sway;
      this.dummy.scale.copy(record.scale).multiplyScalar(0.25+this.snowCover*0.75);
      this.dummy.rotation.copy(record.rotation); this.dummy.updateMatrix();
      this.snowMesh.setMatrixAt(i,this.dummy.matrix);
    }
    if(this.records.length) this.snowMesh.instanceMatrix.needsUpdate=true;
  }

  public dispose() {
    if(this.disposed) return; this.disposed=true;
    this.scene.remove(this.root);
    for(const mesh of this.meshes) this.root.remove(mesh);
    for(const geo of this.geometries) geo.dispose();
    for(const mat of this.materials) mat.dispose();
    this.meshes.length=0; this.geometries.length=0; this.materials.length=0; this.records.length=0;
  }
}
