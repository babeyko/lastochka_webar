import { writeFileSync } from 'node:fs';

const THREE = await import('three').catch(() => import('../../../tools/vendor/three/package/build/three.module.js'));
const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js').catch(() =>
  import('../../../tools/vendor/three/package/examples/jsm/exporters/GLTFExporter.js'));

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend(); }
};

const TAU = Math.PI * 2;
const { lerp, smoothstep } = THREE.MathUtils;
const paint = new THREE.MeshStandardMaterial({ name: 'Swallow plumage', vertexColors: true, roughness: 0.65 });
const bill = new THREE.MeshStandardMaterial({ name: 'Bill', color: 0x202327, roughness: 0.48 });
const eye = new THREE.MeshStandardMaterial({ name: 'Eye', color: 0x120c08, roughness: 0.22 });
const catchlight = new THREE.MeshBasicMaterial({ name: 'Eye reflection', color: 0xddcec0 });

const back = new THREE.Color('#254b63');
const crown = new THREE.Color('#1e394e');
const belly = new THREE.Color('#e9d5b7');
const throat = new THREE.Color('#ba5d38');
const flightFeather = new THREE.Color('#393b40');
const underwing = new THREE.Color('#a38f7c');

const root = new THREE.Group();
root.name = 'SwallowInstallation';
const bird = new THREE.Group();
bird.name = 'Swallow';
root.add(bird);

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

// Closed profiles share vertices around each ring so lighting follows the curve.
function loft(profile, sample, { sides = 32, invert = false } = {}) {
  const vertices = [];
  const colors = [];
  const indices = [];
  profile.forEach((row, ring) => {
    for (let i = 0; i < sides; i++) {
      const angle = TAU * i / sides;
      const [x, y, z, color] = sample(row, angle);
      vertices.push(x, y, z);
      colors.push(color.r, color.g, color.b);
      if (ring === 0) continue;
      const a = (ring - 1) * sides + i;
      const b = (ring - 1) * sides + (i + 1) % sides;
      const c = ring * sides + i;
      const d = ring * sides + (i + 1) % sides;
      if (invert) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function interpolateProfile(rows, segments) {
  const smooth = new THREE.SplineCurve();
  return Array.from({ length: segments + 1 }, (_, index) => {
    const amount = index / segments * (rows.length - 1);
    const left = Math.min(Math.floor(amount), rows.length - 2);
    const blend = amount - left;
    smooth.points = rows.slice(Math.max(0, left - 1), left + 3).map((row, i) => new THREE.Vector2(i, row[0]));
    return rows[left].map((value, column) => {
      if (column === 0) return lerp(value, rows[left + 1][column], blend);
      smooth.points.forEach((point, i) => { point.y = rows[Math.max(0, left - 1) + i][column]; });
      const offset = left === 0 ? 0 : 1;
      return smooth.getPoint((offset + blend) / (smooth.points.length - 1)).y;
    });
  });
}

const body = interpolateProfile([
  [-0.161, 0.001, 0.001, 0.000], [-0.128, 0.013, 0.013, 0.001],
  [-0.085, 0.027, 0.026, 0.001], [-0.035, 0.041, 0.039, 0.001],
  [0.024, 0.043, 0.043, 0.004], [0.074, 0.038, 0.033, 0.014],
  [0.102, 0.033, 0.035, 0.021], [0.132, 0.027, 0.028, 0.023],
  [0.151, 0.013, 0.018, 0.019], [0.160, 0.002, 0.003, 0.017],
], 64);

mesh(bird, loft(body, ([x, width, height, center], angle) => {
  const top = Math.sin(angle);
  const head = smoothstep(x, 0.064, 0.102);
  const bellyLine = 1 - smoothstep(top, -0.23, 0.15);
  const chin = (1 - smoothstep(top, -0.19, 0.18)) * smoothstep(x, 0.071, 0.104);
  const forehead = smoothstep(x, 0.124, 0.157) * smoothstep(top, 0.10, 0.81);
  const band = smoothstep(x, 0.038, 0.067) * (1 - smoothstep(x, 0.075, 0.104));
  const color = back.clone().lerp(crown, head)
    .lerp(belly, bellyLine * (1 - head) * (1 - 0.85 * band))
    .lerp(throat, Math.max(chin, forehead))
    .multiplyScalar(0.97 + 0.036 * Math.sin(186 * x + 5 * Math.cos(2 * angle)) * Math.cos(13 * angle));
  return [x, Math.cos(angle) * width, center + top * height, color];
}), paint);

const beak = mesh(bird, new THREE.ConeGeometry(0.009, 0.027, 14), bill, 0.165, 0, 0.012);
beak.rotation.z = -Math.PI / 2;
beak.scale.z = 0.57;
for (const side of [-1, 1]) {
  mesh(bird, new THREE.SphereGeometry(0.0065, 16, 12), eye, 0.124, side * 0.027, 0.032);
  mesh(bird, new THREE.SphereGeometry(0.00165, 8, 6), catchlight, 0.125, side * 0.032, 0.035);
}

function feather(parent, start, tip, width, tone, tailSpot = false) {
  const direction = new THREE.Vector3().subVectors(tip, start);
  const across = new THREE.Vector3(direction.y, -direction.x, 0).normalize();
  const profile = Array.from({ length: 13 }, (_, index) => index / 12);
  const geometry = loft(profile, (t, angle) => {
    const thickness = Math.sin(Math.PI * t) ** 0.68;
    const rib = thickness * width * (1.33 - 0.64 * t) + 0.00016;
    const camber = Math.sin(Math.PI * t) * 0.004;
    const offset = Math.cos(angle) * rib;
    const point = start.clone().addScaledVector(direction, t).addScaledVector(across, offset);
    point.z += camber + Math.sin(angle) * (0.0005 + thickness * width * 0.18);
    const pale = tailSpot && Math.sin(angle) < 0 && t > 0.53 && t < 0.75;
    const color = tone.clone().multiplyScalar(0.92 + 0.17 * t + 0.11 * Math.sin(angle));
    if (pale) color.lerp(belly, 0.73);
    return [point.x, point.y, point.z, color];
  }, { sides: 10, invert: true });
  mesh(parent, geometry, paint);
}

const tail = new THREE.Group();
tail.name = 'ForkedTail';
tail.position.set(-0.119, 0, 0.001);
bird.add(tail);
for (const side of [-1, 1]) {
  for (const [i, [x, y, width]] of [[-0.084, 0.013, 0.009], [-0.101, 0.023, 0.010],
    [-0.124, 0.036, 0.009], [-0.170, 0.062, 0.008]].entries()) {
    feather(tail, new THREE.Vector3(0.007, side * (0.003 + i * 0.004), -i * 0.001),
      new THREE.Vector3(x, side * y, 0.004 - i * 0.004), width, crown, i < 3);
  }
}

const wingProfile = interpolateProfile([
  [0, 0.051, -0.064, 0.002, 0.015], [0.052, 0.060, -0.085, 0.014, 0.016],
  [0.114, 0.048, -0.100, 0.022, 0.013], [0.177, 0.025, -0.105, 0.027, 0.009],
  [0.233, -0.009, -0.112, 0.024, 0.007], [0.282, -0.047, -0.125, 0.013, 0.005],
  [0.325, -0.093, -0.139, 0.000, 0.0027], [0.353, -0.147, -0.149, -0.016, 0.0007],
], 40);

const wings = [-1, 1].map(side => {
  const pivot = new THREE.Group();
  pivot.name = side === 1 ? 'WingLeft' : 'WingRight';
  pivot.position.set(0.007, side * 0.028, 0.009);
  bird.add(pivot);
  const shape = new THREE.Group();
  shape.scale.y = side;
  pivot.add(shape);
  mesh(shape, loft(wingProfile, ([y, front, rear, center, height], angle) => {
    const chord = 0.5 + 0.5 * Math.cos(angle);
    const top = Math.sin(angle);
    const coverts = smoothstep(chord, 0.21, 0.63) * (1 - 0.83 * smoothstep(y, 0.13, 0.34));
    const color = flightFeather.clone().lerp(back, coverts * smoothstep(top, -0.06, 0.28))
      .lerp(underwing, 0.74 * coverts * (1 - smoothstep(top, -0.25, 0.05)))
      .multiplyScalar(0.94 + 0.075 * Math.cos(244 * y + 9 * (1 - chord)) * (1 - chord));
    return [lerp(rear, front, chord), y, center + top * height, color];
  }, { invert: true }), paint);

  // The overlapping remiges break up the trailing edge and taper to the wing tip.
  const feathers = [
    [0.003, 0.056, -0.012, -0.093, 0.047, 0.010, 0.014],
    [0.012, 0.083, 0.001, -0.101, 0.078, 0.013, 0.014],
    [0.016, 0.111, 0.007, -0.113, 0.111, 0.016, 0.014],
    [0.014, 0.138, 0.015, -0.119, 0.146, 0.021, 0.014],
    [0.009, 0.166, 0.016, -0.122, 0.181, 0.024, 0.014],
    [-0.003, 0.190, 0.017, -0.126, 0.219, 0.023, 0.014],
    [-0.014, 0.212, 0.018, -0.135, 0.255, 0.015, 0.012],
    [-0.029, 0.230, 0.017, -0.148, 0.292, 0.006, 0.010],
    [-0.047, 0.250, 0.014, -0.153, 0.324, -0.004, 0.008],
    [-0.065, 0.270, 0.010, -0.155, 0.358, -0.017, 0.006],
  ];
  feathers.forEach(([x, y, z, tx, ty, tz, width], i) =>
    feather(shape, new THREE.Vector3(x, y, z), new THREE.Vector3(tx, ty, tz), width,
      flightFeather.clone().multiplyScalar(1 - 0.015 * (i % 3))));
  return pivot;
});

const duration = 11.2;
const times = Array.from({ length: Math.ceil(duration * 48) + 1 }, (_, index) => Math.min(index / 48, duration));
const axisX = new THREE.Vector3(1, 0, 0);
const towardViewer = new THREE.Vector3(0, 0, 1);

function flightPhase(time) {
  // The outbound sweep is quicker so the turn back takes more of the clip.
  const linear = TAU * time / duration;
  return linear + 0.29 * (1 - Math.cos(linear));
}

function path(time) {
  const phase = flightPhase(time);
  const side = Math.sin(phase);
  const high = Math.cos(phase);
  const foreground = ((1 - high) / 2) ** 2;
  return new THREE.Vector3(
    1.42 * side,
    -0.27 + 0.55 * high + 0.055 * side + 0.06 * foreground,
    0.028 + 0.69 * foreground
  );
}

function bodyRotation(t) {
  const phase = flightPhase(t);
  const forward = path(t + 0.16).sub(path(t - 0.16)).normalize();
  const across = new THREE.Vector3().crossVectors(towardViewer, forward).normalize();
  const up = new THREE.Vector3().crossVectors(forward, across);
  const takeoffBank = 0.46 * smoothstep(t, 0, 0.56) * (1 - smoothstep(t, 1.26, 2.14));
  const bank = 1.29 + 0.53 * Math.sin(phase - 1.4) + takeoffBank;
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(forward, across, up))
    .multiply(new THREE.Quaternion().setFromAxisAngle(axisX, bank));
}

function wingbeat(t, start, length) {
  const phase = THREE.MathUtils.clamp((t - start) / length, 0, 1);
  return Math.sin(TAU * phase) * Math.sin(Math.PI * phase) ** 0.75;
}

function rotationTrack(object, sample) {
  const values = [];
  let previous;
  for (const time of times) {
    const next = sample(time);
    if (previous && previous.dot(next) < 0) next.set(-next.x, -next.y, -next.z, -next.w);
    values.push(...next.toArray());
    previous = next;
  }
  return new THREE.QuaternionKeyframeTrack(object.name + '.quaternion', times, values);
}

const clip = new THREE.AnimationClip('Flight', duration, [
  new THREE.VectorKeyframeTrack('Swallow.position', times, times.flatMap(t => path(t).toArray())),
  new THREE.VectorKeyframeTrack('Swallow.scale', times, times.flatMap(t => {
    const foreground = ((1 - Math.cos(flightPhase(t))) / 2) ** 2;
    const visibility = smoothstep(t, 0, 1.18) * (1 - smoothstep(t, duration - 1.15, duration));
    return Array(3).fill(0.006 + (1.59 + 0.36 * foreground + 0.21 * foreground ** 2) * visibility);
  })),
  rotationTrack(bird, bodyRotation),
  ...wings.map((wing, index) => rotationTrack(wing, t => {
    const side = index === 0 ? -1 : 1;
    const flap = 0.99 * wingbeat(t, 0.19, 0.73) + 0.90 * wingbeat(t, 1.00, 0.77);
    const trim = 0.037 * Math.sin(TAU * t / duration);
    return new THREE.Quaternion().setFromEuler(new THREE.Euler(side * (0.13 + flap) + trim,
      0.23 * flap, side * (-0.04 + 0.07 * flap)));
  })),
  rotationTrack(tail, t => new THREE.Quaternion().setFromEuler(new THREE.Euler(
    0, 0.08 * Math.sin(TAU * t / duration), 0.10 * Math.sin(TAU * t / duration - 0.3)))),
]);

const mixer = new THREE.AnimationMixer(root);
const action = mixer.clipAction(clip).play();
const box = new THREE.Box3();
// Store sampled bounds so AR can fit the entire flight into the view at takeoff.
root.userData.flightEnvelope = Array.from({ length: Math.ceil(duration * 8) + 1 }, (_, frame) => {
  mixer.setTime(Math.min(frame / 8, duration));
  box.setFromObject(bird, true).expandByScalar(0.018);
  return [...box.min.toArray(), ...box.max.toArray()].map(value => Number(value.toFixed(4)));
});
action.stop();

const result = await new GLTFExporter().parseAsync(root, { binary: true, animations: [clip] });
writeFileSync(new URL('../assets/swallow.glb', import.meta.url), Buffer.from(result));
