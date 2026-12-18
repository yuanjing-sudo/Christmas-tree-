import * as THREE from 'three';
import { TreeData, WeatherType } from '../types';
import { getTreeSpeciesProfile } from './TreeSpeciesCatalog';
import { TreeMaterialFactory } from './TreeMaterialFactory';

type Deposit = { position: THREE.Vector3; scale: THREE.Vector3; angle: number; exposure: number; phase: number; drift: number; current: number };
export interface TreeSnowOptions { lowPower?: boolean; seed?: number; clumpDensity?: number }
const clamp = (v:number,a:number,b:number) => Math.max(a,Math.min(b,v));
const TAU = Math.PI * 2;
function randomSeed(seed:number) { let s=seed>>>0; return () => ((s=(s*1664525+1013904223)>>>0)/4294967296); }
function sample(seed:number) { const n=Math.sin(seed*127.1+311.7)*43758.5453; return n-Math.floor(n); }

/**
 * Builds snow on the exposed upper surfaces of actual branch tips. The tier,
 * branch-count, radius and droop equations intentionally mirror the tree
 * builder, so deposits track the species silhouette instead of filling the
 * inside of a generic cone.
 */
export class TreeSnowAccumulationSystem {
  public readonly root = new THREE.Group();
  private readonly target: THREE.Group;
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly density: number;
  private readonly deposits: Deposit[] = [];
  private readonly geometry = new THREE.SphereGeometry(1,9,6);
  private readonly material = TreeMaterialFactory.createSnowMaterial();
  private mesh: THREE.InstancedMesh | null = null;
  private weather: WeatherType = 'sunny';
  private accumulation = 0;
  private wind = 0.2;
  private elapsed = 0;
  private disposed = false;
  private dummy = new THREE.Object3D();

  constructor(target:THREE.Group, options:TreeSnowOptions={}) {
    this.target=target; this.lowPower=options.lowPower??false;
    this.density=clamp(options.clumpDensity??1,0.25,1.5)*(this.lowPower?0.58:1);
    this.random=randomSeed(options.seed??19007);
    this.root.name='tree-outer-edge-snow'; this.target.add(this.root);
  }

  public rebuild(tree:TreeData) {
    if(this.disposed) return;
    this.clearMesh(); this.deposits.length=0;
    const stage=tree.stageIndex??(tree.stage==='mature_tree'?24:tree.stage==='young_tree'?14:tree.stage==='seedling'?5:0);
    if(stage<7) return;
    const species=getTreeSpeciesProfile(tree.speciesId);
    const progress=(stage-2)/28, height=Math.max(0.5,tree.height||1+stage*0.18);
    const tiers=Math.max(2,Math.round(2+progress*13));
    const arms=Math.max(3,Math.round((3+progress*6)*species.branchDensity));
    const canopy=(0.42+progress*1.9)*species.canopySpread;
    const samples=this.lowPower?2:3;
    for(let tier=0;tier<tiers;tier++) {
      const t=(tier+0.55)/tiers, baseY=Math.max(0.35,0.32+t*(height-0.42));
      const tierRadius=canopy*(1-t*0.84);
      for(let arm=0;arm<arms;arm++) {
        const angle=arm/arms*TAU+tier*0.68;
        const length=tierRadius*(0.76+sample(tier*31+arm*7+stage)*0.26);
        const droop=(0.16+progress*0.12)*species.branchDroop;
        const endY=baseY-length*droop;
        for(let j=0;j<samples;j++) {
          const along=samples===2?(j===0?0.78:0.96):[0.69,0.85,0.975][j];
          const d=length*(along+(this.random()-0.5)*0.025);
          const y=baseY+(endY-baseY)*along;
          const width=(0.032+this.random()*0.034+stage*0.0006)*(0.75+along*0.42);
          const thick=width*(0.36+this.random()*0.16);
          // The slight vertical offset makes the clump sit on top of the
          // sloping branch. Its long axis follows the branch toward the tip.
          this.deposits.push({
            position:new THREE.Vector3(Math.cos(angle)*d,y+thick*1.25,Math.sin(angle)*d),
            scale:new THREE.Vector3(width,thick,width*(1.7+this.random()*0.8)),
            angle:Math.PI/2-angle, exposure:clamp(0.78+along*0.2+this.random()*0.08,0.7,1),
            phase:this.random()*TAU, drift:(this.random()-0.5)*0.004,current:0.001,
          });
        }
      }
    }
    if(!this.deposits.length) return;
    this.mesh=new THREE.InstancedMesh(this.geometry,this.material,this.deposits.length);
    this.mesh.name='outer-branch-snow-deposits'; this.mesh.castShadow=false;
    this.mesh.receiveShadow=true; this.mesh.frustumCulled=false;
    this.root.add(this.mesh); this.writeAll(); this.setWeather(this.weather);
  }

  private writeAll() {
    if(!this.mesh) return;
    for(let i=0;i<this.deposits.length;i++) {
      const d=this.deposits[i]; this.dummy.position.copy(d.position);
      this.dummy.rotation.set(0,d.angle,0);
      this.dummy.scale.set(d.scale.x*d.current,d.scale.y*d.current,d.scale.z*d.current);
      this.dummy.updateMatrix(); this.mesh.setMatrixAt(i,this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate=true;
  }
  private clearMesh() { if(this.mesh) { this.root.remove(this.mesh); this.mesh=null; } }

  public setWeather(weather:WeatherType) {
    this.weather=weather;
    if(weather==='snow') this.accumulation=Math.max(this.accumulation,0.24);
    else if(weather==='frost') this.accumulation=Math.max(this.accumulation,0.12);
    else if(weather==='sunny') this.accumulation=Math.min(this.accumulation,0.55);
    this.material.roughness=weather==='frost'?0.72:0.94;
  }
  public setWind(value:number) { this.wind=clamp(value,0,1.5); }

  public animate(delta:number) {
    if(this.disposed||!this.mesh) return;
    const dt=Math.min(0.05,Math.max(0,delta)); this.elapsed+=dt;
    if(this.weather==='snow') this.accumulation=Math.min(1,this.accumulation+dt*0.018);
    else if(this.weather==='frost') this.accumulation=Math.min(0.72,this.accumulation+dt*0.003);
    else if(this.weather==='sunny') this.accumulation=Math.max(0,this.accumulation-dt*0.009);
    else this.accumulation=Math.max(0,this.accumulation-dt*0.004);
    let dirty=false;
    for(let i=0;i<this.deposits.length;i++) {
      const d=this.deposits[i], target=this.accumulation*d.exposure;
      const next=d.current+(target-d.current)*Math.min(1,dt*0.85);
      if(Math.abs(next-d.current)>0.0001) { d.current=next; dirty=true; }
      if(this.weather==='windy'&&this.wind>0.8&&d.exposure<0.84) { d.current=Math.max(0,d.current-dt*0.018); dirty=true; }
      d.position.y+=Math.sin(this.elapsed*0.8+d.phase)*dt*0.0007*this.wind;
      d.position.x+=d.drift*this.wind*dt;
      if(dirty) {
        this.dummy.position.copy(d.position); this.dummy.rotation.set(0,d.angle,0);
        this.dummy.scale.set(d.scale.x*d.current,d.scale.y*d.current,d.scale.z*d.current);
        this.dummy.updateMatrix(); this.mesh.setMatrixAt(i,this.dummy.matrix);
      }
    }
    if(dirty) this.mesh.instanceMatrix.needsUpdate=true;
  }

  public dispose() {
    if(this.disposed) return; this.disposed=true;
    this.target.remove(this.root); this.clearMesh(); this.geometry.dispose();
    this.material.dispose(); this.deposits.length=0;
  }
}
