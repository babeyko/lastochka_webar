import * as THREE from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { createCourtyardEffects } from './courtyard-effects.js?v=red-pulse';

const home = document.querySelector('#home');
const homeStatus = document.querySelector('#home-status');
const previewButton = document.querySelector('#start-preview');
const startButton = document.querySelector('#start-ar');
const stopButton = document.querySelector('#stop-ar');
const arPanel = document.querySelector('#ar');
const arStatus = document.querySelector('#ar-status');
const stage = document.querySelector('#ar-stage');
const feed = document.querySelector('#ar-feed');
const video = document.querySelector('#camera');
const previewSurface = document.querySelector('#preview-surface');

const facade = { width: 1536, height: 1024 };
const mural = { left: 398, top: 375, width: 827, height: 513 };
const messages = {
  starting: 'Подключаем камеру…',
  scanning: 'Поместите рисунок с девочкой и мячом в центр кадра.',
  tracking: 'Рисунок найден.',
};

let preview;
let ar;

function session() {
  const controller = new AbortController();
  const disposers = [];
  return {
    signal: controller.signal,
    onClose(dispose) {
      if (controller.signal.aborted) dispose();
      else disposers.push(dispose);
    },
    close() {
      controller.abort();
      disposers.reverse().forEach(dispose => dispose());
      disposers.length = 0;
    },
  };
}

async function asset(path, signal) {
  const response = await fetch(new URL(path, import.meta.url), { signal });
  if (!response.ok) throw new Error(`Ошибка загрузки ${path} (${response.status})`);
  return response.arrayBuffer();
}

async function loadSequence(context) {
  const buffer = await asset('./assets/kick-scene.glb?v=kaykit-run-1', context.signal);
  const { scene, animations } = await new GLTFLoader().parseAsync(buffer, '');
  const mixer = new THREE.AnimationMixer(scene);
  context.onClose(() => {
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
    const resources = new Set();
    scene.traverse(node => {
      if (node.isMesh) {
        resources.add(node.geometry);
        resources.add(node.material);
      }
    });
    resources.forEach(resource => resource.dispose());
  });
  context.signal.throwIfAborted();
  const clip = animations.find(item => item.name === 'KickAndChase');
  if (!clip) throw new Error('Клип KickAndChase отсутствует');
  const effects = createCourtyardEffects(scene, context.onClose);
  const action = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  const envelope = scene.getObjectByName('KickScene')?.userData.flightEnvelope;
  return {
    model: scene, mixer, banner: effects.banner, envelope,
    start() {
      action.reset().play();
      effects.setTime(0);
    },
    stop() {
      action.stop();
      effects.setTime(0);
    },
    update(delta) {
      mixer.update(delta);
      effects.setTime(action.time);
    },
  };
}

function makeView(context, parent, camera, fit) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  parent.append(renderer.domElement);
  const light = new THREE.DirectionalLight(0xfff1df, 2.15);
  light.position.set(-1, 2, 3);
  scene.add(light, new THREE.HemisphereLight(0xf1f6ff, 0x7d6c62, 1.8));

  const resize = () => {
    const [width, height] = fit();
    if (width > 0 && height > 0) renderer.setSize(width, height, false);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(parent === feed ? stage : parent);
  resize();
  context.onClose(() => {
    observer.disconnect();
    renderer.setAnimationLoop(null);
    renderer.dispose();
    renderer.domElement.remove();
  });

  return {
    scene,
    play(update) {
      let previous = null;
      renderer.setAnimationLoop(now => {
        const delta = previous === null ? 0 : Math.min((now - previous) / 1000, 0.1);
        previous = now;
        update(delta);
        renderer.render(scene, camera);
      });
    },
  };
}

function endPreview() {
  preview?.close();
  preview = undefined;
  previewButton.disabled = false;
  previewButton.textContent = 'Смотреть без камеры';
  previewButton.setAttribute('aria-pressed', 'false');
}

previewButton.addEventListener('click', async () => {
  if (preview) {
    (preview.onClick ?? endPreview)();
    return;
  }
  const context = session();
  preview = context;
  previewButton.disabled = true;
  homeStatus.textContent = '';
  try {
    const sequence = await loadSequence(context);
    const aspect = facade.width / facade.height;
    const distance = 1.0;
    const fieldOfView = 2 * Math.atan(0.5 / (aspect * distance));
    const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(fieldOfView), aspect, 0.01, 10);
    camera.position.z = distance;
    camera.updateMatrixWorld();
    const view = makeView(context, previewSurface, camera, () => [previewSurface.clientWidth, previewSurface.clientHeight]);
    const anchor = new THREE.Group();
    anchor.position.set((mural.left + mural.width / 2) / facade.width - 0.5,
      (facade.height / 2 - mural.top - mural.height / 2) / facade.width, 0);
    anchor.scale.setScalar(mural.width / facade.width);
    anchor.add(sequence.model, sequence.banner);
    view.scene.add(anchor);
    const begin = () => {
      sequence.start();
      context.onClick = endPreview;
      previewButton.textContent = 'Остановить просмотр';
    };
    sequence.mixer.addEventListener('finished', () => {
      context.onClick = begin;
      previewButton.textContent = 'Повторить сцену';
    });
    begin();
    view.play(sequence.update);
    previewButton.setAttribute('aria-pressed', 'true');
    previewButton.disabled = false;
  } catch (error) {
    if (preview !== context) return;
    endPreview();
    homeStatus.textContent = 'Не удалось открыть 3D-сцену. Проверьте поддержку WebGL и запуск через локальный сервер.';
    console.error(error);
  }
});

function arState(state) {
  arPanel.dataset.state = state;
  arStatus.textContent = messages[state];
}

function endAR() {
  ar?.close();
  ar = undefined;
  arPanel.hidden = true;
  home.hidden = false;
  startButton.focus();
}

function cameraError(error) {
  switch (error.name) {
    case 'NotAllowedError': return 'Доступ к камере отклонён. Разрешите его в настройках сайта и попробуйте снова.';
    case 'NotFoundError': return 'Камера не найдена. Подключите её или откройте просмотр без камеры.';
    case 'NotReadableError': return 'Камеру не удалось открыть. Проверьте, свободна ли она.';
    default: return 'Не удалось запустить AR. Проверьте, что страница открыта через HTTPS или localhost и WebGL доступен.';
  }
}

function fitSequenceToFrame(anchor, camera, envelope) {
  if (!envelope?.length) return 1;
  anchor.updateMatrix();
  const corner = new THREE.Vector3();
  const center = new THREE.Vector3();
  const fits = scale => envelope.every(([left, bottom, back, right, top, front]) => {
    // Reserve space for the actor and ball during the run across the wall.
    center.set((left + right) / 2, (bottom + top) / 2, (back + front) / 2)
      .multiplyScalar(scale).applyMatrix4(anchor.matrix).project(camera);
    if (Math.abs(center.x) > 0.94 || Math.abs(center.y) > 0.94) return false;
    for (const x of [left, right]) {
      for (const y of [bottom, top]) {
        for (const z of [back, front]) {
          corner.set(x, y, z).multiplyScalar(scale).applyMatrix4(anchor.matrix).project(camera);
          if (Math.abs(corner.x) > 1.04 || Math.abs(corner.y) > 1.04 || Math.abs(corner.z) > 1) return false;
        }
      }
    }
    return true;
  });
  if (fits(1)) return 1;

  let lower = 0;
  let upper = 1;
  for (let i = 0; i < 8; i++) {
    const scale = (lower + upper) / 2;
    if (fits(scale)) lower = scale;
    else upper = scale;
  }
  return lower || 1;
}

async function startAR(context) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Камера недоступна в текущем контексте');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
    facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 },
  } });
  context.onClose(() => {
    stream.getTracks().forEach(track => track.stop());
    if (video.srcObject === stream) video.srcObject = null;
  });
  context.signal.throwIfAborted();
  video.srcObject = stream;
  await video.play();
  context.signal.throwIfAborted();

  const [{ Controller }, target, sequence] = await Promise.all([
    import('./vendor/mindar-image.prod.js'), asset('./assets/courtyard-target.mind', context.signal), loadSequence(context),
  ]);
  context.signal.throwIfAborted();

  const inputWidth = video.videoWidth;
  const inputHeight = video.videoHeight;
  // MindAR reads the element's width and height when it copies camera pixels.
  video.width = inputWidth;
  video.height = inputHeight;
  const anchor = new THREE.Group();
  anchor.visible = false;
  const cast = new THREE.Group();
  cast.add(sequence.model);
  anchor.add(cast, sequence.banner);
  const origin = new THREE.Matrix4();
  const measuredMatrix = new THREE.Matrix4();
  const measuredPosition = new THREE.Vector3();
  const measuredRotation = new THREE.Quaternion();
  const measuredScale = new THREE.Vector3();
  const tracker = new Controller({ inputWidth, inputHeight, maxTrack: 1, warmupTolerance: 3, missTolerance: 4,
    onUpdate({ type, targetIndex, worldMatrix }) {
      if (context.signal.aborted || type !== 'updateMatrix' || targetIndex !== 0) return;
      const found = worldMatrix !== null;
      if (found) {
        measuredMatrix.fromArray(worldMatrix).multiply(origin)
          .decompose(measuredPosition, measuredRotation, measuredScale);
        if (!anchor.visible) {
          anchor.position.copy(measuredPosition);
          anchor.quaternion.copy(measuredRotation);
          cast.scale.setScalar(fitSequenceToFrame(anchor, camera, sequence.envelope));
        }
      }
      if (anchor.visible === found) return;
      anchor.visible = found;
      if (found) sequence.start();
      else sequence.stop();
      arState(found ? 'tracking' : 'scanning');
    },
  });
  context.onClose(() => tracker.dispose());
  const { dimensions } = tracker.addImageTargetsFromBuffer(target);
  if (dimensions.length !== 1) throw new Error('Ожидался один рисунок');
  const [width, height] = dimensions[0];
  origin.makeTranslation(width / 2, height / 2, 0);
  anchor.scale.setScalar(width);

  const camera = new THREE.PerspectiveCamera();
  camera.projectionMatrix.fromArray(tracker.getProjectionMatrix());
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const view = makeView(context, feed, camera, () => {
    const scale = Math.min(stage.clientWidth / inputWidth, stage.clientHeight / inputHeight);
    const frameWidth = inputWidth * scale;
    const frameHeight = inputHeight * scale;
    feed.style.width = `${frameWidth}px`;
    feed.style.height = `${frameHeight}px`;
    return [frameWidth, frameHeight];
  });
  view.scene.add(anchor);
  tracker.dummyRun(video);
  arState('scanning');
  tracker.processVideo(video);
  view.play(delta => {
    if (!anchor.visible) return;

    // Damp small pose changes and respond faster when the user moves the camera.
    const translation = anchor.position.distanceTo(measuredPosition) / width;
    const rotation = 0.5 * anchor.quaternion.angleTo(measuredRotation);
    const motion = THREE.MathUtils.smoothstep(Math.max(translation, rotation), 0.025, 0.2);
    const smoothingTime = THREE.MathUtils.lerp(0.15, 0.038, motion);
    const frameWeight = 1 - Math.exp(-delta / smoothingTime);
    anchor.position.lerp(measuredPosition, frameWeight);
    anchor.quaternion.slerp(measuredRotation, frameWeight);
    sequence.update(delta);
  });
}

async function openCamera() {
  if (ar) return;
  endPreview();
  homeStatus.textContent = '';
  const context = session();
  ar = context;
  home.hidden = true;
  arPanel.hidden = false;
  arState('starting');
  stopButton.focus();
  try {
    await startAR(context);
  } catch (error) {
    if (ar !== context) return;
    endAR();
    homeStatus.textContent = cameraError(error);
    if (!['NotAllowedError', 'NotFoundError', 'NotReadableError'].includes(error.name)) console.error(error);
  }
}

startButton.addEventListener('click', openCamera);
stopButton.addEventListener('click', endAR);
window.addEventListener('pagehide', () => {
  if (ar) endAR();
  endPreview();
});

if (new URLSearchParams(window.location.search).get('mode') === 'ar') {
  openCamera();
}
