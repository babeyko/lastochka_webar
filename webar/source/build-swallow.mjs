import { writeFileSync } from 'node:fs';

const THREE = await import('three').catch(() => import('../../../tools/vendor/three/package/build/three.module.js'));
const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js').catch(() =>
  import('../../../tools/vendor/three/package/examples/jsm/exporters/GLTFExporter.js'));

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend(); }
};

const root = new THREE.Group();
root.name = 'SwallowInstallation';
const bird = new THREE.Group();
bird.name = 'Swallow';
root.add(bird);

function material(name, color, glow = 0.12) {
  return new THREE.MeshStandardMaterial({ name, color, emissive: color, emissiveIntensity: glow, roughness: 0.48, flatShading: true });
}

const mint = material('Turquoise', 0x48e0c6);
const blue = material('Petrol blue', 0x126881);
const navy = material('Ultramarine', 0x123958);
const cream = material('Warm ivory', 0xffebbf);
const gold = material('Amber', 0xffbc55, 0.42);
const bright = material('Light', 0xffebac, 0.65);

function mesh(parent, geometry, paint, position = [0, 0, 0], scale = [1, 1, 1]) {
  const item = new THREE.Mesh(geometry, paint);
  item.position.fromArray(position);
  item.scale.fromArray(scale);
  parent.add(item);
  return item;
}

function facets(parent, paint, points, triangles) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flatMap(triangle => triangle.flatMap(index => points[index])), 3));
  geometry.computeVertexNormals();
  return mesh(parent, geometry, paint);
}

const bodyShape = new THREE.IcosahedronGeometry(1, 1);
mesh(bird, bodyShape, navy, [-0.01, 0, 0], [0.139, 0.045, 0.042]);
mesh(bird, bodyShape, cream, [0.017, 0, 0.021], [0.106, 0.039, 0.029]);
mesh(bird, bodyShape, blue, [0.107, 0, 0.017], [0.053, 0.038, 0.039]);
const beak = mesh(bird, new THREE.ConeGeometry(0.014, 0.061, 4), gold, [0.166, 0, 0.015]);
beak.rotation.z = -Math.PI / 2;
for (const side of [-1, 1]) {
  mesh(bird, new THREE.SphereGeometry(0.008, 8, 6), navy, [0.129, side * 0.029, 0.039]);
  const tail = [[-0.10, 0, 0.018], [-0.247, side * 0.072, -0.010], [-0.155, side * 0.014, -0.016], [-0.133, side * 0.036, 0.017]];
  facets(bird, side > 0 ? mint : blue, tail, [[0, 1, 3], [1, 2, 3], [0, 3, 2], [0, 2, 1]]);
}

const wings = [-1, 1].map(side => {
  const pivot = new THREE.Group();
  pivot.name = side > 0 ? 'WingLeft' : 'WingRight';
  pivot.position.set(0.019, side * 0.026, 0.002);
  bird.add(pivot);
  const points = [[0.068, 0, 0], [0.035, 0.109, 0.032], [-0.016, 0.191, 0.021], [-0.176, 0.247, -0.014], [-0.112, 0.123, -0.013], [-0.073, 0, -0.011], [-0.039, 0.088, 0.038], [-0.042, 0.081, -0.020]].map(([x, y, z]) => [x, y * side, z]);
  const triangles = (values) => side > 0 ? values : values.map(([a, b, c]) => [c, b, a]);
  facets(pivot, mint, points, triangles([[0, 1, 6], [1, 2, 6], [2, 3, 6]]));
  facets(pivot, cream, points, triangles([[3, 4, 6], [4, 5, 6], [5, 0, 6]]));
  facets(pivot, blue, points, triangles([[0, 7, 1], [1, 7, 2], [2, 7, 3], [3, 7, 4], [4, 7, 5], [5, 7, 0]]));
  return pivot;
});

const sparks = Array.from({ length: 12 }, (_, index) => {
  const item = mesh(root, new THREE.OctahedronGeometry(0.021, 0), index % 3 === 0 ? bright : gold);
  item.name = `Spark${index}`;
  return item;
});

const duration = 8;
const TAU = Math.PI * 2;
const times = Array.from({ length: 193 }, (_, index) => index / 24);
const smooth = (value) => { const t = THREE.MathUtils.clamp(value, 0, 1); return t * t * (3 - 2 * t); };
const envelope = (t) => smooth(t / 1.1) * smooth((duration - t) / 1.15);

function path(t) {
  const phase = TAU * t / duration;
  return [0.48 * Math.sin(phase), -0.10 + 0.14 * (1 - Math.cos(phase)), 0.02 + 0.24 * envelope(t) + 0.12 * Math.sin(phase / 2) ** 2];
}

const track = (item, property, sample) => new THREE.VectorKeyframeTrack(`${item.name}.${property}`, times, times.flatMap(sample));
const rotation = (item, sample) => new THREE.QuaternionKeyframeTrack(`${item.name}.quaternion`, times,
  times.flatMap(t => new THREE.Quaternion().setFromEuler(new THREE.Euler(...sample(t))).toArray()));
const tracks = [
  track(bird, 'position', path),
  track(bird, 'scale', t => Array(3).fill(0.005 + 0.83 * envelope(t))),
  rotation(bird, t => {
    const phase = TAU * t / duration;
    return [0.30 * Math.sin(phase + 0.3), 0.29 * Math.sin(phase), Math.atan2(0.14 * Math.sin(phase), 0.48 * Math.cos(phase))];
  }),
];
wings.forEach((item, index) => {
  tracks.push(rotation(item, t => [(index === 0 ? -1 : 1) * (0.13 + 0.83 * Math.sin(TAU * 17 * t / duration)), 0, 0]));
});
sparks.forEach((item, index) => {
  const delay = 0.12 + index * 0.061;
  const lagged = (t) => Math.max(0, t - delay);
  tracks.push(track(item, 'position', t => {
    const [x, y, z] = path(lagged(t));
    return [x + 0.023 * Math.sin(index * 2.1 + t * 3), y + 0.032 * Math.cos(index * 2.4 + t * 3), z - 0.032 + 0.02 * Math.sin(index)];
  }));
  tracks.push(track(item, 'scale', t => {
    const size = Math.max(0.001, (1 - index * 0.048) * envelope(t) * envelope(lagged(t)));
    return [size, size, size];
  }));
  tracks.push(rotation(item, t => [t * TAU / 4 + index, t * TAU / 8, index * 1.7]));
});

const clip = new THREE.AnimationClip('Flight', duration, tracks);
const result = await new GLTFExporter().parseAsync(root, { binary: true, animations: [clip] });
writeFileSync(new URL('../assets/swallow.glb', import.meta.url), Buffer.from(result));
