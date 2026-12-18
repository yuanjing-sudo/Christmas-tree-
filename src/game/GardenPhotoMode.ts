import * as THREE from 'three';

export interface GardenPhotoResult {
  success: boolean;
  filename?: string;
  reason?: string;
}

/** Captures the current rendered garden view as a local PNG snapshot. */
export class GardenPhotoMode {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.Camera;
  private captureCount = 0;
  private disposed = false;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
  }

  capture(): GardenPhotoResult {
    if (this.disposed) return { success: false, reason: 'Photo mode is no longer active.' };
    try {
      this.renderer.render(this.scene, this.camera);
      const canvas = this.renderer.domElement;
      const image = canvas.toDataURL('image/png');
      if (!image || image === 'data:,') return { success: false, reason: 'The current frame could not be captured.' };
      this.captureCount += 1;
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `evergreen-garden-${timestamp}-${this.captureCount}.png`;
      const anchor = document.createElement('a');
      anchor.href = image;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return { success: true, filename };
    } catch (error) {
      return {
        success: false,
        reason: error instanceof Error ? error.message : 'Photo capture failed.',
      };
    }
  }

  dispose() {
    this.disposed = true;
  }
}
