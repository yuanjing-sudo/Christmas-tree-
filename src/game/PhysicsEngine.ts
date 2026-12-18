import * as THREE from 'three';

export interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  color: THREE.Color;
  size: number;
  life: number;
  maxLife: number;
}

export class PhysicsEngine {
  private particles: Particle[] = [];

  public emitParticle(pos: THREE.Vector3, vel: THREE.Vector3, color: THREE.Color, size: number, life: number) {
    this.particles.push({
      position: pos.clone(),
      velocity: vel.clone(),
      color: color.clone(),
      size,
      life: 0,
      maxLife: life,
    });
  }

  public update(delta: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += delta;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.velocity.y -= 9.8 * delta * 0.2; // gravity
      p.position.addScaledVector(p.velocity, delta);
    }
  }

  public getParticles(): Particle[] {
    return this.particles;
  }
}
