import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type CameraPreset = 'overview' | 'portrait' | 'canopy' | 'forest-floor' | 'cinematic';

interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

const PRESET_ORDER: CameraPreset[] = ['overview', 'portrait', 'canopy', 'forest-floor', 'cinematic'];

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * Smooth camera framing presets. Camera transitions are time-based and
 * interruptible, so mobile touch controls remain responsive throughout.
 */
export class GardenCameraDirector {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly startPosition = new THREE.Vector3();
  private readonly startTarget = new THREE.Vector3();
  private readonly destinationPosition = new THREE.Vector3();
  private readonly destinationTarget = new THREE.Vector3();
  private readonly initialPosition = new THREE.Vector3();
  private readonly initialTarget = new THREE.Vector3(0, 2, 0);
  private readonly lowPower: boolean;
  private currentPreset: CameraPreset = 'overview';
  private elapsed = 0;
  private duration = 1.1;
  private transitionActive = false;
  private startFov = 42;
  private destinationFov = 42;
  private treeHeight = 6.8;
  private disposed = false;

  constructor(camera: THREE.PerspectiveCamera, controls: OrbitControls, lowPower = false) {
    this.camera = camera;
    this.controls = controls;
    this.lowPower = lowPower;
    this.initialPosition.copy(camera.position);
    this.initialTarget.copy(controls.target);
    this.setPreset('overview', true);
  }

  get preset() {
    return this.currentPreset;
  }

  setTreeHeight(height: number) {
    const nextHeight = clamp(height || 0.5, 0.2, 9);
    if (Math.abs(nextHeight - this.treeHeight) < 0.18) return;
    this.treeHeight = nextHeight;
    if (this.currentPreset !== 'overview') this.setPreset(this.currentPreset, true);
  }

  setPreset(preset: CameraPreset, immediate = false) {
    if (this.disposed) return;
    this.currentPreset = preset;
    const h = this.treeHeight;
    const poses: Record<CameraPreset, CameraPose> = {
      overview: {
        position: new THREE.Vector3(0, Math.max(4.5, h * 0.72), Math.max(10.5, h * 1.5)),
        target: new THREE.Vector3(0, h * 0.32, 0),
        fov: 42,
      },
      portrait: {
        position: new THREE.Vector3(5.4, h * 0.58, 8.4),
        target: new THREE.Vector3(0, h * 0.52, 0),
        fov: 36,
      },
      canopy: {
        position: new THREE.Vector3(4.8, h * 0.78, 5.7),
        target: new THREE.Vector3(0, h * 0.76, 0),
        fov: 34,
      },
      'forest-floor': {
        position: new THREE.Vector3(4.1, 2.1, 5.4),
        target: new THREE.Vector3(0, 0.55, 0),
        fov: 48,
      },
      cinematic: {
        position: new THREE.Vector3(-7.8, h * 0.62, 8.8),
        target: new THREE.Vector3(0, h * 0.44, 0),
        fov: 39,
      },
    };
    const pose = poses[preset];
    this.startPosition.copy(this.camera.position);
    this.startTarget.copy(this.controls.target);
    this.destinationPosition.copy(pose.position);
    this.destinationTarget.copy(pose.target);
    this.startFov = this.camera.fov;
    this.destinationFov = pose.fov;
    this.elapsed = 0;
    this.duration = this.lowPower ? 0.72 : 1.15;
    this.transitionActive = !immediate;
    if (immediate) {
      this.camera.position.copy(this.destinationPosition);
      this.controls.target.copy(this.destinationTarget);
      this.camera.fov = this.destinationFov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
    }
  }

  cycle(direction = 1) {
    const index = PRESET_ORDER.indexOf(this.currentPreset);
    const next = (index + direction + PRESET_ORDER.length) % PRESET_ORDER.length;
    this.setPreset(PRESET_ORDER[next]);
    return PRESET_ORDER[next];
  }

  focusAt(point: THREE.Vector3, distance = 3.2, immediate = false) {
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    const nextPosition = point.clone().addScaledVector(direction, clamp(distance, 1.4, 14));
    this.startPosition.copy(this.camera.position);
    this.startTarget.copy(this.controls.target);
    this.destinationPosition.copy(nextPosition);
    this.destinationTarget.copy(point);
    this.startFov = this.camera.fov;
    this.destinationFov = 38;
    this.elapsed = 0;
    this.duration = this.lowPower ? 0.5 : 0.8;
    this.transitionActive = !immediate;
    if (immediate) {
      this.camera.position.copy(nextPosition);
      this.controls.target.copy(point);
      this.camera.fov = 38;
      this.camera.updateProjectionMatrix();
      this.controls.update();
    }
  }

  update(delta: number) {
    if (this.disposed || !this.transitionActive) return;
    this.elapsed += Math.min(0.08, Math.max(0, delta));
    const t = clamp(this.elapsed / this.duration, 0, 1);
    const eased = t * t * (3 - 2 * t);
    this.camera.position.lerpVectors(this.startPosition, this.destinationPosition, eased);
    this.controls.target.lerpVectors(this.startTarget, this.destinationTarget, eased);
    this.camera.fov = THREE.MathUtils.lerp(this.startFov, this.destinationFov, eased);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    if (t >= 1) this.transitionActive = false;
  }

  reset() {
    this.setPreset('overview');
  }

  dispose() {
    this.disposed = true;
    this.transitionActive = false;
  }
}
