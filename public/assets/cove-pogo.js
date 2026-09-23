import * as THREE from './vendor/three/three.module.js';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';

const REST_YAW = 0;
const FRUSTUM = 1.45;

function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (err) {
    return false;
  }
}

export async function createCovePogo(canvas) {
  if (!canvas || !webglOk()) return { ok: false, setPose() {}, dispose() {}, resize() {} };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: false });
  } catch (err) {
    return { ok: false, setPose() {}, dispose() {}, resize() {} };
  }

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-FRUSTUM, FRUSTUM, FRUSTUM, -FRUSTUM, 0.1, 40);
  camera.position.set(0.28, 0.72, 2.35);
  camera.lookAt(0, 0.42, 0);

  scene.add(new THREE.HemisphereLight(0x8ec8e8, 0xe8c98a, 1.15));
  const key = new THREE.DirectionalLight(0xfff4e0, 1.35);
  key.position.set(-2.2, 2.4, 1.4);
  scene.add(key);

  const root = new THREE.Group();
  scene.add(root);

  let ready = false;
  let bobT = 0;
  let lastPose = { x: 0, y: 0, headingRad: 0, moving: false, scale: 1, bob: false };

  try {
    const gltf = await new GLTFLoader().loadAsync(new URL('./cove/pogo.glb', import.meta.url).href);
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    model.position.sub(center);
    model.position.y += size.y / 2;
    const fit = 1.35 / Math.max(size.x, size.y, size.z, 0.001);
    model.scale.setScalar(fit);
    root.add(model);
    ready = true;
    canvas.classList.add('is-ready');
  } catch (err) {
    renderer.dispose();
    return { ok: false, setPose() {}, dispose() {}, resize() {} };
  }

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
  }

  function setPose(pose) {
    lastPose = pose;
    if (!ready) return;
    root.rotation.y = REST_YAW - pose.headingRad;
    if (pose.bob) {
      bobT += 0.035;
      root.position.y = Math.sin(bobT) * 0.035;
    } else {
      bobT = 0;
      root.position.y = 0;
    }
    draw();
  }

  function draw() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    const stamp = Math.max(48, w * 0.30 * lastPose.scale);
    const footX = (lastPose.x / 1448) * w;
    const footY = (lastPose.y / 1086) * h;
    const vpX = footX - stamp / 2;
    const vpY = h - footY - stamp * 0.22;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    renderer.clear();
    renderer.setScissorTest(true);
    renderer.setViewport(vpX, vpY, stamp, stamp);
    renderer.setScissor(vpX, vpY, stamp, stamp);
    renderer.render(scene, camera);
  }

  resize();

  return {
    ok: true,
    setPose,
    resize,
    dispose() {
      ready = false;
      canvas.classList.remove('is-ready');
      renderer.dispose();
    }
  };
}
