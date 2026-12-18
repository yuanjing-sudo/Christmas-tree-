import * as THREE from 'three';

export type QualityTier = 'high' | 'balanced' | 'economy';

export interface QualityProfile {
  tier: QualityTier;
  pixelRatio: number;
  shadows: boolean;
  particleScale: number;
  transitionReason: string;
}

export interface QualityControllerOptions {
  lowPower?: boolean;
  onChange?: (profile: QualityProfile) => void;
  sampleWindow?: number;
}

/**
 * Frame-time governor with hysteresis. It avoids oscillating quality every
 * second: downgrades happen quickly after sustained slow frames, upgrades
 * require a longer stable period.
 */
export class SceneQualityController {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly lowPower: boolean;
  private readonly onChange?: (profile: QualityProfile) => void;
  private readonly sampleWindow: number;
  private readonly basePixelRatio: number;
  private tier: QualityTier;
  private smoothedFrameTime = 16.7;
  private slowTime = 0;
  private stableTime = 0;
  private elapsed = 0;
  private disposed = false;
  private profile: QualityProfile;

  constructor(renderer: THREE.WebGLRenderer, options: QualityControllerOptions = {}) {
    this.renderer = renderer;
    this.lowPower = options.lowPower ?? false;
    this.onChange = options.onChange;
    this.sampleWindow = options.sampleWindow ?? 1.5;
    this.basePixelRatio = renderer.getPixelRatio();
    this.tier = this.lowPower ? 'economy' : 'high';
    this.profile = this.makeProfile(this.tier, 'initial device profile');
    this.apply(this.profile);
  }

  private makeProfile(tier: QualityTier, transitionReason: string): QualityProfile {
    if (tier === 'economy') {
      return { tier, pixelRatio: Math.min(this.basePixelRatio, 0.9), shadows: false, particleScale: 0.42, transitionReason };
    }
    if (tier === 'balanced') {
      return { tier, pixelRatio: Math.min(this.basePixelRatio, 1.25), shadows: !this.lowPower, particleScale: 0.7, transitionReason };
    }
    return { tier, pixelRatio: this.basePixelRatio, shadows: true, particleScale: 1, transitionReason };
  }

  private apply(profile: QualityProfile) {
    this.profile = profile;
    this.renderer.setPixelRatio(profile.pixelRatio);
    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.shadowMap.needsUpdate = true;
    this.onChange?.(profile);
  }

  public update(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.1, Math.max(0, delta));
    this.elapsed += dt;
    const frameMs = dt * 1000;
    this.smoothedFrameTime += (frameMs - this.smoothedFrameTime) * 0.08;
    if (this.elapsed < this.sampleWindow) return;
    this.elapsed = 0;

    if (this.smoothedFrameTime > 28) {
      this.slowTime += this.sampleWindow;
      this.stableTime = 0;
    } else if (this.smoothedFrameTime < 19) {
      this.stableTime += this.sampleWindow;
      this.slowTime = Math.max(0, this.slowTime - this.sampleWindow * 0.6);
    } else {
      this.slowTime = Math.max(0, this.slowTime - this.sampleWindow * 0.2);
      this.stableTime = 0;
    }

    if (this.slowTime > 3.5 && this.tier === 'high') {
      this.tier = 'balanced';
      this.slowTime = 0;
      this.apply(this.makeProfile(this.tier, 'sustained frame time above 28ms'));
    } else if (this.slowTime > 3.5 && this.tier === 'balanced') {
      this.tier = 'economy';
      this.slowTime = 0;
      this.apply(this.makeProfile(this.tier, 'continued frame pressure'));
    } else if (this.stableTime > 14 && this.tier === 'economy' && !this.lowPower) {
      this.tier = 'balanced';
      this.stableTime = 0;
      this.apply(this.makeProfile(this.tier, 'sustained stable frame time'));
    } else if (this.stableTime > 20 && this.tier === 'balanced' && !this.lowPower) {
      this.tier = 'high';
      this.stableTime = 0;
      this.apply(this.makeProfile(this.tier, 'long stable performance window'));
    }
  }

  public getProfile() {
    return { ...this.profile, frameTimeMs: this.smoothedFrameTime };
  }

  public dispose() {
    this.disposed = true;
    this.onChange = undefined;
  }
}
