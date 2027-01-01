import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  const world = new THREE.Scene();
  world.background = new THREE.Color('#b8a396');
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 60);
  const materials = new Map();
  function mat(color, extra = {}) {
    const key = color + JSON.stringify(extra);
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: .73, ...extra }));
    return materials.get(key);
  }
  function mesh(geometry, color, parent = world, extra = {}) {
    const o = new THREE.Mesh(geometry, mat(color, extra));
    o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
  }
  function box(parent, color, x, y, z, w, h, d, r = .06) {
    const o = mesh(r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d), color, parent);
    o.position.set(x, y, z); return o;
  }
  function oval(parent, color, x, y, z, a, b, c, extra = {}) {
    const o = mesh(new THREE.SphereGeometry(1, 24, 18), color, parent, extra);
    o.position.set(x, y, z); o.scale.set(a, b, c); return o;
  }
  function cylinder(parent, color, x, y, z, top, bottom, height) {
    const o = mesh(new THREE.CylinderGeometry(top, bottom, height, 24), color, parent);
    o.position.set(x, y, z); return o;
  }
  function group(parent = world) { const g = new THREE.Group(); parent.add(g); return g; }
  // A small, reusable living-room set.
  box(world, '#9b7056', 0, -.12, .2, 11, .22, 8, 0);
  for (let i = -10; i <= 10; i++) box(world, i % 3 ? '#865d47' : '#aa7d60', i * .51, .002, .2, .012, .008, 7.8, 0);
  box(world, '#d7b99a', 0, 2.4, -2.75, 11, 5, .18, 0);
  box(world, '#c49e84', -5.35, 2.4, .4, .18, 5, 6.4, 0);
  box(world, '#946d58', 0, .14, -2.62, 10.7, .24, .1);
  box(world, '#6e9690', -.1, .025, .35, 4.8, .035, 3.6, .16);
  box(world, '#a3b4a1', -.1, .047, .35, 4.42, .014, 3.23, .13);
  const sofa = group();
  for (const x of [-1.57, 1.57]) for (const z of [-.85, .45]) cylinder(sofa, '#5b382b', x, .15, z, .07, .085, .28);
  box(sofa, '#356b66', 0, .39, -.2, 3.9, .44, 1.65, .18);
  box(sofa, '#407c74', 0, .99, -.91, 3.9, 1.14, .38, .17);
  for (const x of [-1.21, 0, 1.21]) {
    box(sofa, '#569187', x, .69, -.12, 1.17, .25, 1.35, .13);
    const back = box(sofa, '#4b847a', x, 1.12, -.71, 1.17, .72, .28, .14);
    back.rotation.x = -.08;
  }
  for (const x of [-1.88, 1.88]) box(sofa, '#40786e', x, .78, -.15, .32, .64, 1.62, .14);
  const pillow = box(world, '#d69757', -1.15, 1.01, -.31, .61, .61, .24, .15);
  pillow.rotation.z = -.23; pillow.rotation.x = -.18;
  // Wall art, shelf and lamp.
  for (const [x, color] of [[-.95, '#b87a56'], [.08, '#769187'], [1.13, '#c88f67']]) {
    box(world, '#72503a', x, 2.55, -2.61, .78, .88, .09);
    box(world, '#e5caa5', x, 2.55, -2.55, .66, .76, .045);
    oval(world, color, x, 2.61, -2.51, .19, .21, .025);
  }
  const lamp = group(); lamp.position.set(2.65, 0, -1.45);
  cylinder(lamp, '#76533e', 0, .05, 0, .28, .31, .09);
  cylinder(lamp, '#b08658', 0, 1.09, 0, .035, .045, 2.1);
  cylinder(lamp, '#f3c58b', 0, 2.13, 0, .23, .43, .48);
  const glow = new THREE.PointLight('#ffb66f', 8, 5); glow.position.set(2.65, 2.08, -1.35); world.add(glow);
  const plant = group(); plant.position.set(-2.75, 0, -1.7);
  cylinder(plant, '#a86b4d', 0, .24, 0, .23, .17, .46);
  cylinder(plant, '#486d43', 0, .75, 0, .025, .04, .7);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const leaf = oval(plant, i % 2 ? '#59874e' : '#72965b', Math.cos(a) * .19, .65 + i * .049, Math.sin(a) * .19, .105, .32, .09);
    leaf.rotation.z = -Math.cos(a) * .85; leaf.rotation.x = Math.sin(a) * .85;
  }
  // TV faces the viewer and character. Its picture is an original animated landscape.
  const tv = group(); tv.position.set(-3.12, 0, 1.0); tv.rotation.y = 1.85;
  box(tv, '#694332', 0, .35, 0, 2.05, .62, .7, .11);
  box(tv, '#987153', 0, .68, 0, 2.14, .1, .76);
  cylinder(tv, '#313238', 0, .79, 0, .12, .2, .2);
  box(tv, '#252831', 0, 1.43, 0, 2.0, 1.19, .14, .065);
  const screenCanvas = document.createElement('canvas'); screenCanvas.width = 512; screenCanvas.height = 288;
  const ctx = screenCanvas.getContext('2d');
  const texture = new THREE.CanvasTexture(screenCanvas); texture.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.83, 1.02), new THREE.MeshBasicMaterial({ map: texture }));
  screen.position.set(0, 1.44, .077); tv.add(screen);
  const tvLight = new THREE.PointLight('#85baff', 4, 4); tvLight.position.set(-1.8, 1.55, 1.25); world.add(tvLight);

  // Seated character rig with independently posed limbs.
  const actor = group();
  const skin = '#bf815c', hair = '#30211e', shirt = '#d16840', pants = '#344b67';
  oval(actor, pants, 0, .9, -.13, .30, .19, .23);
  oval(actor, shirt, 0, 1.26, -.11, .32, .43, .22);
  cylinder(actor, skin, 0, 1.62, -.08, .10, .11, .19);
  for (const side of [-1, 1]) {
    const hip = V(side * .16, .9, -.11), knee = V(side * .18, .77, .60), ankle = V(side * .18, .19, .72);
    segment(actor, hip, knee, .145, pants);
    oval(actor, pants, knee.x, knee.y, knee.z, .14, .14, .14);
    segment(actor, knee, ankle, .115, pants);
    oval(actor, '#49332c', side * .18, .13, .81, .14, .105, .25);
    box(actor, '#302a27', side * .18, .055, .81, .27, .055, .45, .035);
  }
  function segment(parent, a, b, radius, color) {
    const obj = mesh(new THREE.CylinderGeometry(radius * .88, radius, 1, 18), color, parent);
    poseSegment(obj, a, b); return obj;
  }
  function poseSegment(obj, a, b) {
    const dir = b.clone().sub(a);
    obj.position.copy(a).addScaledVector(dir, .5);
    obj.scale.y = dir.length();
    obj.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  }
  const head = group(actor); head.position.set(0, 1.97, -.045);
  head.name = 'head';
  oval(head, skin, 0, 0, 0, .435, .48, .405);
  for (const x of [-.43, .43]) oval(head, skin, x, -.015, 0, .085, .13, .08);
  oval(head, skin, 0, -.045, .387, .085, .09, .085);
  const hairGeometry = new THREE.BufferGeometry();
  const hairVertices = [], hairIndices = [];
  const rings = 16, slices = 40;
  for (let row = 0; row <= rings; row++) {
    for (let col = 0; col <= slices; col++) {
      const phi = col / slices * Math.PI * 2;
      const front = Math.cos(phi);
      const boundary = 1.53 - .57 * front;
      const theta = row / rings * boundary;
      hairVertices.push(.454 * Math.sin(theta) * Math.sin(phi), .49 * Math.cos(theta) + .025, .425 * Math.sin(theta) * Math.cos(phi));
      if (row < rings && col < slices) {
        const a = row * (slices + 1) + col, b = a + slices + 1;
        hairIndices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  hairGeometry.setIndex(hairIndices);
  hairGeometry.setAttribute('position', new THREE.Float32BufferAttribute(hairVertices, 3));
  hairGeometry.computeVertexNormals();
  mesh(hairGeometry, hair, head, { side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const tuft = oval(head, hair, -.33 + i * .128, .285 + .045 * Math.sin(i), .27 - .02 * Math.abs(i - 2), .13, .13, .135);
    tuft.rotation.z = -.5;
  }
  const eyes = [], brows = [], tears = [];
  for (const side of [-1, 1]) {
    const eye = group(head); eye.position.set(side * .17, .035, .355);
    oval(eye, '#2a211f', 0, 0, 0, .057, .09, .037);
    oval(eye, '#fff1d9', -.014, .035, .031, .017, .021, .012);
    eyes.push(eye);
    const brow = oval(head, hair, side * .17, .18, .34, .105, .026, .038); brows.push(brow);
    brow.name = 'brow-' + side;
    const tear = oval(head, '#78c5e5', side * .23, -.09, .36, .036, .085, .026, { roughness: .15, emissive: '#1d5365', emissiveIntensity: .2 });
    tears.push(tear);
    tear.name = 'tear-' + side;
  }
  const mouth = oval(head, '#62342e', 0, -.19, .348, .096, .025, .026);
  mouth.name = 'mouth';
  const arms = [-1, 1].map(side => {
    const shoulder = V(side * .29, 1.47, -.08);
    oval(actor, shirt, shoulder.x, shoulder.y, shoulder.z, .105, .11, .11);
    const upper = segment(actor, shoulder, V(side * .4, 1.2, .1), .103, shirt);
    const fore = segment(actor, V(side * .4, 1.2, .1), V(side * .4, 1, .3), .075, skin);
    const elbow = oval(actor, skin, 0, 0, 0, .073, .073, .073);
    const hand = group(actor);
    const tag = side < 0 ? 'left' : 'right';
    upper.name = tag + '-upper'; fore.name = tag + '-fore'; elbow.name = tag + '-elbow'; hand.name = tag + '-hand';
    oval(hand, skin, 0, 0, 0, .09, .105, .085);
    oval(hand, skin, -side * .07, .025, .015, .038, .065, .04);
    return { side, shoulder, upper, fore, elbow, hand };
  });
  solveArm(arms[0], V(-.38, 1.02, .24));
  solveArm(arms[1], V(.39, 1.02, .18));
  const companion = actor.clone(true);
  world.add(companion);
  companion.traverse(o => {
    if (!o.isMesh || o.material.color.getHexString() !== new THREE.Color(shirt).getHexString()) return;
    o.material = mat('#607ea1');
  });
  const companionHead = companion.getObjectByName('head');
  const companionMouth = companion.getObjectByName('mouth');
  const companionTears = [-1, 1].map(side => companion.getObjectByName('tear-' + side));
  const companionBrows = [-1, 1].map(side => companion.getObjectByName('brow-' + side));
  const motherHairParts = [];
  companionHead.traverse(o => { if (o.isMesh && o.material.color.getHexString() === new THREE.Color(hair).getHexString()) motherHairParts.push([o, o.material]); });
  const companionArms = [-1, 1].map(side => {
    const tag = side < 0 ? 'left' : 'right';
    return { side, shoulder: V(side * .29, 1.47, -.08), upper: companion.getObjectByName(tag + '-upper'),
      fore: companion.getObjectByName(tag + '-fore'), elbow: companion.getObjectByName(tag + '-elbow'), hand: companion.getObjectByName(tag + '-hand') };
  });
  const originalClothes = [];
  actor.traverse(o => { if (o.isMesh && o.material.color.getHexString() === new THREE.Color(shirt).getHexString()) originalClothes.push([o, o.material]); });
  const daughterHair = group(head), motherHair = group(companionHead);
  for (const side of [-1, 1]) {
    oval(daughterHair, hair, side * .36, -.18, -.17, .13, .34, .15);
    oval(motherHair, '#66534a', side * .36, -.14, -.17, .13, .28, .15);
  }
  oval(motherHair, '#66534a', 0, .19, -.37, .23, .24, .21);
  const glasses = group(companionHead);
  for (const side of [-1, 1]) {
    const rim = mesh(new THREE.TorusGeometry(.092, .009, 8, 28), '#725743', glasses);
    rim.position.set(side * .17, .035, .391); rim.scale.y = .78;
  }
  box(glasses, '#725743', 0, .055, .402, .105, .014, .015, .006);
  glasses.visible = false;
  daughterHair.visible = motherHair.visible = false;
  const familyTable = group();
  familyTable.position.set(-2.8, 0, .2);
  box(familyTable, '#80553e', 0, .72, 0, 1.15, .13, 1.0);
  for (const x of [-.43, .43]) for (const z of [-.34, .34]) box(familyTable, '#694631', x, .36, z, .10, .7, .10);
  familyTable.visible = false;
  const notebook = group();
  box(notebook, '#875b45', 0, 0, 0, .85, .045, .56, .018);
  box(notebook, '#eee0c1', 0, .031, 0, .81, .033, .52, .012);
  const pageCanvas = document.createElement('canvas'); pageCanvas.width = 512; pageCanvas.height = 320;
  const pageCtx = pageCanvas.getContext('2d');
  pageCtx.fillStyle = '#eee0c1'; pageCtx.fillRect(0, 0, 512, 320);
  pageCtx.strokeStyle = '#b8a78d'; pageCtx.lineWidth = 2;
  for (let y = 46; y < 320; y += 40) { pageCtx.beginPath(); pageCtx.moveTo(12, y); pageCtx.lineTo(500, y); pageCtx.stroke(); }
  pageCtx.fillStyle = '#405781'; pageCtx.font = 'italic 35px cursive';
  for (let y = 42; y < 310; y += 40) pageCtx.fillText('Mara   Mara   Mara', 35, y);
  const pageTexture = new THREE.CanvasTexture(pageCanvas); pageTexture.colorSpace = THREE.SRGBColorSpace;
  const pageSurface = new THREE.Mesh(new THREE.PlaneGeometry(.8, .51), new THREE.MeshStandardMaterial({ map: pageTexture, roughness: .9 }));
  pageSurface.rotation.x = -Math.PI / 2; pageSurface.position.y = .05; notebook.add(pageSurface);
  const cover = box(notebook, '#875b45', 0, .056, 0, .83, .025, .54, .012);
  const pen = cylinder(notebook, '#344b67', .27, .085, .04, .015, .015, .35);
  pen.rotation.z = Math.PI / 2; pen.rotation.y = -.35;
  notebook.visible = false;
  // The bowl stays on the lap while the hand carries a kernel to the mouth.
  const bowl = group(actor); bowl.position.set(.47, 1.03, .55);
  cylinder(bowl, '#d55345', 0, 0, 0, .255, .16, .23);
  cylinder(bowl, '#f1dfb9', 0, .106, 0, .26, .26, .035);
  for (let i = 0; i < 25; i++) {
    const a = i * 2.4, r = .205 * Math.sqrt((i + 1) / 25);
    oval(bowl, i % 3 ? '#f1cf78' : '#fff0b5', Math.cos(a) * r, .14 + .035 * Math.cos(i * 2), Math.sin(a) * r, .055, .055, .06);
  }
  const kernel = oval(actor, '#ffe09b', 0, 0, 0, .048, .048, .048);
  const hemi = new THREE.HemisphereLight('#ffe9ce', '#beaa9c', 2.0); world.add(hemi);
  const key = new THREE.DirectionalLight('#ffdbac', 3.0);
  key.position.set(2.8, 5.5, 3.3); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -5; key.shadow.camera.right = 5;
  key.shadow.camera.top = 5; key.shadow.camera.bottom = -5; key.shadow.normalBias = .035; world.add(key);
  const rim = new THREE.DirectionalLight('#a8d7ff', 1.4); rim.position.set(-3, 3, 1); world.add(rim);

  function solveArm(arm, target) {
    const a = arm.shoulder, delta = target.clone().sub(a);
    const distance = Math.max(.02, Math.min(.79, delta.length()));
    const dir = delta.normalize();
    const pole = V(arm.side * .65, -.8, .15);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const along = (.40 * .40 - .40 * .40 + distance * distance) / (2 * distance);
    const e = a.clone().addScaledVector(dir, along).addScaledVector(pole, Math.sqrt(Math.max(0, .16 - along * along)));
    const end = a.clone().addScaledVector(dir, distance);
    poseSegment(arm.upper, a, e); poseSegment(arm.fore, e, end);
    arm.elbow.position.copy(e); arm.hand.position.copy(end); return end;
  }
  function picture(t) {
    const g = ctx.createLinearGradient(0, 0, 0, 288);
    g.addColorStop(0, '#487eab'); g.addColorStop(.55, '#e9a17d'); g.addColorStop(1, '#614c70');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 288);
    ctx.fillStyle = '#ffe0a1'; ctx.beginPath(); ctx.arc(365 + Math.sin(t * .3) * 9, 88, 34, 0, Math.PI * 2); ctx.fill();
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = ['#877392', '#615b79', '#424960'][layer]; ctx.beginPath(); ctx.moveTo(0, 288);
      for (let x = 0; x <= 512; x += 8) ctx.lineTo(x, 143 + layer * 37 + Math.sin(x * .018 + layer * 2 + t * .08) * 24 + Math.sin(x * .038 + layer) * 13);
      ctx.lineTo(512, 288); ctx.fill();
    }
    texture.needsUpdate = true;
  }
  let aspect = '';
  function resize(format) {
    if (aspect === format) return;
    aspect = format;
    const [w, h] = format === '9:16' ? [720, 1280] : [1280, 720];
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function render(scene, progress, time, format) {
    resize(format);
    const p = clamp(progress), action = scene.action;
    const family = scene.setting === 'family-drama';
    const two = scene.cast === 2 || family;
    tv.visible = !family; tvLight.visible = !family; familyTable.visible = family;
    bowl.visible = !family; notebook.visible = family && scene.prop && scene.prop !== 'none';
    daughterHair.visible = motherHair.visible = family;
    glasses.visible = family;
    for (const [o, original] of motherHairParts) o.material = family ? mat('#66534a') : original;
    for (const [o, original] of originalClothes) o.material = family ? mat('#8271a7') : original;
    if (notebook.visible) {
      const move = scene.prop === 'hidden' ? 0 : scene.propEnter ? smooth(p / .3) : 1;
      notebook.position.set(1.38 * (1 - move), .93 + .10 * move, .03 + .53 * move);
      notebook.rotation.set(.12 * move, -.12 * move, 0);
      pen.visible = scene.prop === 'writing';
      cover.visible = scene.prop === 'hidden'; pageSurface.visible = scene.prop !== 'hidden';
    }
    actor.position.x = two ? -.64 : 0;
    companion.visible = two; companion.position.x = .64;
    if (companionHead) companionHead.rotation.y = (family ? -.48 : .25) + Math.sin(time * 1.3) * .025;
    if (companionMouth) companionMouth.scale.y = action === 'talk' && scene.speaker === 'secondary' ? .025 + .035 * Math.abs(Math.sin(time * 9)) : .025;
    const eat = action === 'eat';
    // Reach, lift, bite and return within the shot.
    const reach = smooth(p / .23), lift = smooth((p - .23) / .30), lower = smooth((p - .72) / .28);
    let hand = V(.39, 1.02, .18);
    if (eat) {
      hand.lerp(V(.47, 1.19, .55), reach);
      hand.lerp(V(.07, 1.79, .38), lift);
      hand.lerp(V(.39, 1.02, .18), lower);
    }
    if (action === 'talk') hand = V(.46 + .08 * Math.sin(time * 6), 1.32 + .06 * Math.cos(time * 5), .34);
    if (action === 'surprise') hand = V(.24, 1.67, .38);
    solveArm(arms[0], V(-.38, 1.02, .24));
    const handPos = solveArm(arms[1], hand);
    kernel.visible = eat && p > .14 && p < .63;
    kernel.position.copy(handPos).add(V(-.025, .06, .025));
    if (family) {
      solveArm(companionArms[0], scene.prop === 'writing' ? V(-.62 + Math.sin(time * 5) * .05, 1.12, .53) : V(-.39, 1.02, .24));
      solveArm(companionArms[1], V(.38, 1.02, .24));
      if (scene.prop === 'writing' || scene.prop === 'reveal') solveArm(arms[1], V(.60, 1.10, .49));
    }
    const crying = action === 'cry' || scene.emotion === 'sad', surprised = action === 'surprise';
    companionTears.forEach(t => { if (t) t.visible = family && scene.secondaryEmotion === 'sad'; });
    companionBrows.forEach((b, i) => { if (b) b.rotation.z = scene.secondaryEmotion === 'sad' || scene.secondaryEmotion === 'worried' ? (i ? -.28 : .28) : 0; });
    const blink = Math.pow(Math.max(0, Math.cos(time * 2.1 + .6)), 100);
    eyes.forEach(e => e.scale.y = Math.max(.08, 1 - blink) * (surprised ? 1.25 : crying ? .77 : 1));
    brows[0].rotation.z = crying || scene.emotion === 'worried' ? .32 : surprised ? .18 : -.06;
    brows[1].rotation.z = crying || scene.emotion === 'worried' ? -.32 : surprised ? -.18 : .06;
    mouth.scale.y = action === 'talk' && scene.speaker !== 'secondary' ? .025 + .035 * Math.abs(Math.sin(time * 9)) : surprised ? .065 : crying ? .037 : .024;
    mouth.scale.x = crying ? .073 : surprised ? .06 : .096;
    tears.forEach((t, i) => {
      t.visible = crying && p > .10 + i * .08;
      t.scale.set(.036, .085, .026).multiplyScalar(family ? .65 : 1);
      const fall = ((p * 1.7 + i * .28) % 1);
      t.position.y = -.065 - fall * .19;
      t.position.z = .36 - fall * .035;
    });
    head.rotation.y = (family ? .46 : -.40) + Math.sin(time * 1.2) * .035 + (crying ? .15 : 0);
    head.rotation.x = eat ? lift * (1 - lower) * .08 : crying ? .1 + Math.sin(time * 3) * .025 : 0;
    head.rotation.z = crying ? -.06 : surprised ? .07 : Math.sin(time * 1.7) * .014;
    picture(time);
    const shots = {
      wide: [V(3.15, 2.45, 5.7), V(-.8, 1.15, .02), 40],
      medium: [V(2.0, 1.85, 3.8), V(0, 1.28, .06), 35],
      close: [V(1.05, 1.95, 2.65), V(0, 1.74, 0), 32]
    };
    const [pos, target, fov] = shots[scene.camera] || shots.medium;
    if (family) {
      const familyShots = {
        wide: [V(2.5, 2.4, 5.6), V(0, 1.25, 0), 39],
        medium: [V(1.3, 1.95, 3.8), V(0, 1.43, 0), 36],
        close: [V(.7, 1.98, 2.8), V(0, 1.74, 0), 32]
      };
      const shot = familyShots[scene.camera] || familyShots.medium;
      pos.copy(shot[0]); target.copy(shot[1]);
      if (scene.camera === 'close' && scene.focus === 'prop' && ['reveal', 'writing'].includes(scene.prop)) {
        pos.set(.5, 2.15, 2.05); target.set(0, 1.05, .53);
      }
    }
    if (two && scene.camera !== 'wide' && !(family && scene.focus === 'prop')) {
      const focus = scene.camera === 'close' ? (scene.speaker === 'secondary' ? .64 : -.64) : 0;
      target.x = focus;
      pos.x += focus;
    }
    const zoom = format === '9:16' ? (scene.camera === 'wide' ? 1.9 : 1.35) : 1;
    camera.position.copy(pos).sub(target).multiplyScalar(zoom * (1 - p * .025)).add(target);
    camera.lookAt(target); camera.fov = family && scene.camera === 'close' && scene.focus === 'prop' ? 30 : fov; camera.updateProjectionMatrix();
    renderer.render(world, camera);
  }
  return { render, dispose() { renderer.dispose(); texture.dispose(); } };
}
