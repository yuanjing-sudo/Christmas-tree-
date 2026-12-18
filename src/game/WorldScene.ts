import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WeatherType } from '../types';
import { TreeMaterialFactory } from './TreeMaterialFactory';
import { GardenSurfaceDetailSystem } from './GardenSurfaceDetailSystem';

export class WorldScene {
  public container: HTMLDivElement;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;
  public controls: OrbitControls;
  public isSoftwareGl: boolean = false;
  
  private directionalLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private snowParticles!: THREE.Points;
  private snowGeometry!: THREE.BufferGeometry;
  private timeOfDay: number = 14;
  private weather: WeatherType = 'snow';
  private frameId: number = 0;
  private onRenderCallback?: (delta: number) => void;
  private mountainGroup!: THREE.Group;
  private snowCover!: THREE.InstancedMesh;
  private nightStars!: THREE.Points;
  private snowPositions: THREE.Vector3[] = [];
  private snowCoverAmount = 0.12;
  private windStrength = 0.18;
  private elapsed = 0;
  private surfaceDetails!: GardenSurfaceDetailSystem;

  constructor(container: HTMLDivElement, onRender?: (delta: number) => void) {
    this.container = container;
    this.onRenderCallback = onRender;

    // Detect software WebGL
    const glTestCanvas = document.createElement('canvas');
    const gl = glTestCanvas.getContext('webgl2');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } else {
      this.isSoftwareGl = true;
    }

    // Scene with winter atmospheric sky
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc6d8e8);
    this.scene.fog = new THREE.FogExp2(0xc6d8e8, 0.012);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 4.5, 11);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, mobile ? 1.35 : 1.8));
    if (mobile) this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // PMREM RoomEnvironment for reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.01;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 35;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.8;
    this.controls.touches.ONE = THREE.TOUCH.ROTATE;
    this.controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
    this.controls.target.set(0, 2.0, 0);

    // Lighting
    this.setupLighting();

    // Environment & Cinematic Snowy Mountains
    this.setupEnvironment();
    this.surfaceDetails = new GardenSurfaceDetailSystem(this.scene, { lowPower: this.isSoftwareGl, radius: 3.2 });

    // Snow particles
    this.setupSnowParticles();
    this.setupSnowCover();
    this.setupNightStars();

    window.addEventListener('resize', this.onWindowResize);
  }

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x4a607a, 0.65);
    this.scene.add(this.hemiLight);

    this.directionalLight = new THREE.DirectionalLight(0xfff8ee, 1.3);
    this.directionalLight.position.set(20, 30, 20);
    this.directionalLight.castShadow = !this.isSoftwareGl;
    if (this.directionalLight.castShadow) {
      this.directionalLight.shadow.mapSize.width = 2048;
      this.directionalLight.shadow.mapSize.height = 2048;
      this.directionalLight.shadow.camera.near = 0.5;
      this.directionalLight.shadow.camera.far = 70;
      const d = 16;
      this.directionalLight.shadow.camera.left = -d;
      this.directionalLight.shadow.camera.right = d;
      this.directionalLight.shadow.camera.top = d;
      this.directionalLight.shadow.camera.bottom = -d;
      this.directionalLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.directionalLight);

    const ambient = new THREE.AmbientLight(0xa0b8d0, 0.45);
    this.scene.add(ambient);
  }

  private setupEnvironment() {
    // 1. Snowy Valley Ground Terrain
    const groundGeo = new THREE.PlaneGeometry(120, 120, 48, 48);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const z = Math.sin(vx * 0.1) * Math.cos(vy * 0.1) * 0.8 + Math.sin(vx * 0.3) * 0.2;
      pos.setZ(i, z);
    }
    groundGeo.computeVertexNormals();

    const groundMat = TreeMaterialFactory.createSnowMaterial('packed');
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 2. Central Garden Soil Bed
    const soilGeo = new THREE.CylinderGeometry(2.4, 2.8, 0.35, 32);
    const soilMat = TreeMaterialFactory.createSoilMaterial();
    const soilBed = new THREE.Mesh(soilGeo, soilMat);
    soilBed.position.set(0, 0.17, 0);
    soilBed.receiveShadow = true;
    soilBed.castShadow = true;
    this.scene.add(soilBed);

    // Snow rim around soil
    const rimGeo = new THREE.RingGeometry(2.3, 2.9, 32);
    const rimMat = TreeMaterialFactory.createSnowMaterial('fresh');
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(0, 0.36, 0);
    this.scene.add(rim);

    // 3. CINEMATIC SNOWY MOUNTAINS BACKGROUND (Majestic Snow Peaks Ring)
    this.mountainGroup = new THREE.Group();
    const mountainMat = TreeMaterialFactory.createBranchMaterial(0x77899b);
    const snowCapMat = TreeMaterialFactory.createSnowMaterial('packed');

    const mountainCount = 18;
    for (let i = 0; i < mountainCount; i++) {
      const angle = (i / mountainCount) * Math.PI * 2;
      const distance = 75 + Math.random() * 15;
      const width = 25 + Math.random() * 15;
      const height = 18 + Math.random() * 12;

      const mGeo = new THREE.ConeGeometry(width, height, 5);
      const mountain = new THREE.Mesh(mGeo, mountainMat);
      mountain.position.set(
        Math.cos(angle) * distance,
        height / 2 - 2,
        Math.sin(angle) * distance
      );
      mountain.rotation.y = Math.random() * Math.PI;
      this.mountainGroup.add(mountain);

      // Snow cap on peak
      const capGeo = new THREE.ConeGeometry(width * 0.6, height * 0.35, 5);
      const cap = new THREE.Mesh(capGeo, snowCapMat);
      cap.position.set(
        Math.cos(angle) * distance,
        height * 0.8 - 2,
        Math.sin(angle) * distance
      );
      cap.rotation.y = mountain.rotation.y;
      this.mountainGroup.add(cap);
    }
    this.scene.add(this.mountainGroup);

    // 4. Distant Pine Grove Ring
    const pineMat = TreeMaterialFactory.createNeedleMaterial([0x153b26,0x205333,0x347747]);
    const distantPineSnowMat = TreeMaterialFactory.createSnowMaterial('fresh');
    const pineCount = 35;
    for (let i = 0; i < pineCount; i++) {
      const angle = (i / pineCount) * Math.PI * 2 + Math.random() * 0.1;
      const distance = 30 + Math.random() * 18;
      const pGroup = new THREE.Group();

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 3, 6), TreeMaterialFactory.createBarkMaterial(0x4a3219));
      trunk.position.y = 1.5;
      pGroup.add(trunk);

      const foliage = new THREE.Mesh(new THREE.ConeGeometry(2.5, 6, 7), pineMat);
      foliage.position.y = 4.5;
      pGroup.add(foliage);

      const pSnow = new THREE.Mesh(new THREE.ConeGeometry(2.55, 2, 7), distantPineSnowMat);
      pSnow.position.y = 6.2;
      pGroup.add(pSnow);

      pGroup.position.set(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
      pGroup.scale.setScalar(0.8 + Math.random() * 0.6);
      this.scene.add(pGroup);
    }
  }

  private setupSnowParticles() {
    const count = 2000;
    this.snowGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 60;
      positions[i + 1] = Math.random() * 35;
      positions[i + 2] = (Math.random() - 0.5) * 60;
    }

    this.snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const snowMaterial = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });

    this.snowParticles = new THREE.Points(this.snowGeometry, snowMaterial);
    this.scene.add(this.snowParticles);
  }

  private setupSnowCover() {
    const count = 110;
    this.snowCover = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.18, 6, 4),
      TreeMaterialFactory.createSnowMaterial('packed'),
      count,
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const angle = i * 2.399, radius = 0.4 + Math.sqrt((i + 1) / count) * 2.7;
      const position = new THREE.Vector3(Math.cos(angle) * radius, 0.36, Math.sin(angle) * radius);
      this.snowPositions.push(position);
      dummy.position.copy(position); dummy.scale.setScalar(0.02 + this.snowCoverAmount * 0.1);
      dummy.updateMatrix(); this.snowCover.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(this.snowCover);
  }

  private setupNightStars() {
    const count = 420, positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, radius = 35 + Math.random() * 50;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 10 + Math.random() * 35;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.nightStars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xe6efff, size: 0.12, transparent: true, opacity: 0.85 }));
    this.nightStars.visible = false; this.scene.add(this.nightStars);
  }

  public getWindStrength() { return this.windStrength; }

  public updateTimeAndWeather(timeOfDay: number, weather: WeatherType) {
    this.timeOfDay = timeOfDay; this.weather = weather;
    this.surfaceDetails?.setWeather(weather);
    this.windStrength = weather === 'windy' ? 0.95 : weather === 'frost' ? 0.42 : weather === 'snow' ? 0.55 : 0.18;
    const hour = ((timeOfDay % 24) + 24) % 24;
    const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const sunrise = Math.max(0, 1 - Math.abs(hour - 6.5) / 2.2);
    const sunset = Math.max(0, 1 - Math.abs(hour - 17.5) / 2.4);
    const sky = new THREE.Color(0x0b1730);
    sky.lerp(new THREE.Color(0xc6dbea), daylight);
    sky.lerp(new THREE.Color(0xf3b98c), Math.max(sunrise, sunset) * 0.42);
    this.scene.background = sky;
    if (this.scene.fog) this.scene.fog.color.copy(sky);
    this.directionalLight.position.set(Math.cos((hour / 24) * Math.PI * 2) * 25, 5 + daylight * 28, 15);
    this.directionalLight.intensity = 0.16 + daylight * 1.35;
    this.directionalLight.color.set(weather === 'frost' ? 0xdceaff : 0xfff1dc);
    this.hemiLight.intensity = 0.18 + daylight * 0.58;
    this.snowParticles.visible = weather === 'snow' || weather === 'frost';
    this.nightStars.visible = daylight < 0.12;
  }

  public animate(delta: number) {
    this.elapsed += delta;
    this.surfaceDetails?.animate(delta);
    if (this.weather === 'snow' || this.weather === 'frost') this.snowCoverAmount = Math.min(1, this.snowCoverAmount + delta * (this.weather === 'snow' ? 0.0022 : 0.0007));
    else if (this.weather === 'sunny') this.snowCoverAmount = Math.max(0.05, this.snowCoverAmount - delta * 0.0012);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.snowPositions.length; i++) {
      dummy.position.copy(this.snowPositions[i]);
      const size = 0.02 + this.snowCoverAmount * 0.13;
      dummy.scale.set(size * (0.7 + (i % 5) * 0.1), size * 0.35, size * (0.7 + (i % 7) * 0.06));
      dummy.updateMatrix(); this.snowCover.setMatrixAt(i, dummy.matrix);
    }
    this.snowCover.instanceMatrix.needsUpdate = true;
    if (this.snowParticles.visible) {
      const posAttr = this.snowGeometry.attributes.position;
      const array = posAttr.array as Float32Array;
      for (let i = 1; i < array.length; i += 3) {
        array[i] -= delta * 3.5;
        array[i - 1] += Math.sin(this.elapsed * 1.5 + i) * 0.012 + this.windStrength * delta * 0.9;
        if (array[i] < 0) {
          array[i] = 35;
        }
      }
      posAttr.needsUpdate = true;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (this.onRenderCallback) this.onRenderCallback(delta);
  }

  public startLoop() {
    let lastTime = performance.now();
    const loop = (now: number) => {
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      this.animate(delta);
      this.frameId = requestAnimationFrame(loop);
    };
    this.frameId = requestAnimationFrame(loop);
  }

  public stopLoop() {
    if (this.frameId) cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.onWindowResize);
    this.controls.dispose();
    this.surfaceDetails?.dispose();
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private onWindowResize = () => {
    if (!this.container) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };
}
