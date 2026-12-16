// Главный экран: светлая студия, сова «Приоритета» из красного стекла с прозрачной кромкой,
// летающие светящиеся частички и глянцевый пол с отражением.
// В тёмной (сине-белой) теме сова из голубовато-белого стекла на синем фоне цвета логотипа.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { createOwlShapes } from './owl-shape.js';

const OWL_H = 4.4;
const OWL_DEPTH = 0.42;
const BEVEL_T = 0.13; // толщина фаски
const BEVEL_S = 0.06; // насколько фаска выходит за контур (зазоры между деталями совы около 0.2)

const THEMES = {
  light: { bgIn: '#ffffff', bgOut: '#e6e8ec', fog: '#eceef1', floor: '#f4f5f7', floorOpacity: 0.72, env: 1, hemi: 1.1, key: 1.6, exposure: 1.02, shadow: 0.22 },
  dark: { bgIn: '#4d6d93', bgOut: '#22344a', fog: '#283c54', floor: '#2a3e56', floorOpacity: 0.7, env: 0.85, hemi: 0.7, key: 1.3, exposure: 1.0, shadow: 0.4 },
};

// ---------- Текстуры ----------
function backgroundTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(700, 200, 20, 640, 260, 720);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// Карта нормалей «подушки»: лицевая сторона совы чуть выпуклая, поэтому отражение
// ложится на неё градиентом и диагональной полосой, а не ровной заливкой
function cushionNormalMap() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const img = x.createImageData(S, S);
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const u = i / (S - 1) - 0.5, v = j / (S - 1) - 0.5;
      // Лёгкий излом по диагонали: отражение делится на светлую и тёмную части, как у литого стекла
      const d = (u + v) * 0.7071;
      const crease = 1 / (1 + Math.exp(-d * 28)) - 0.5;
      const nx = -u * 0.5 + crease * 0.22, ny = v * 0.3 + crease * 0.22;
      const l = Math.hypot(nx, ny, 1);
      const o = (j * S + i) * 4;
      img.data[o] = (nx / l * 0.5 + 0.5) * 255;
      img.data[o + 1] = (ny / l * 0.5 + 0.5) * 255;
      img.data[o + 2] = (1 / l * 0.5 + 0.5) * 255;
      img.data[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  // UV лицевых граней равны координатам контура: x от -1.2 до 1.2, y от -2.2 до 2.2
  t.repeat.set(1 / 2.7, 1 / 4.7);
  t.offset.set(0.5, 0.5);
  return t;
}

// ---------- Окружение для отражений: светлая студия с красными панелями ----------
function studioEnvironment(renderer, pmrem, tint) {
  const env = new RoomEnvironment();
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(6) });
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), red);
  p1.position.set(-9, 4, 2); p1.rotation.y = Math.PI / 2;
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(4, 6), red);
  p2.position.set(8, 2, -6); p2.rotation.y = -Math.PI / 3;
  // Большой софтбокс спереди сверху: даёт на лицевой стороне совы диагональный блик
  const soft = new THREE.Mesh(new THREE.PlaneGeometry(10, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(5) }));
  soft.position.set(-3, 7, 7); soft.lookAt(0, 0, 0); soft.rotateZ(0.6);
  env.add(p1, p2, soft);
  return pmrem.fromScene(env, 0.035).texture;
}

// ---------- Геометрия ----------
function owlGeometry() {
  const g = new THREE.ExtrudeGeometry(createOwlShapes(THREE, OWL_H), {
    depth: OWL_DEPTH, bevelEnabled: true, bevelThickness: BEVEL_T, bevelSize: BEVEL_S,
    bevelSegments: 12, curveSegments: 64,
  });
  g.translate(0, OWL_H / 2 + BEVEL_T, -OWL_DEPTH / 2);
  // Гладкие нормали по фаске и дугам, острые углы (уши, клюв, уголок тела) остаются острыми
  return toCreasedNormals(g, Math.PI / 4.5);
}

// Летающие частички: мягкие светящиеся точки медленно поднимаются и покачиваются вокруг совы.
// Движение считается в шейдере, поэтому сотни точек почти ничего не стоят.
function particlesMesh(count) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = -7.5 + Math.random() * 15;
    pos[i * 3 + 1] = Math.random() * 7.5;
    pos[i * 3 + 2] = -3.5 + Math.random() * 7.5;
    seed[i * 4] = Math.random() * 100; // фаза
    seed[i * 4 + 1] = 0.08 + Math.random() * 0.22; // скорость подъёма
    seed[i * 4 + 2] = 0.5 + Math.random() * 1.6; // размер
    seed[i * 4 + 3] = Math.random(); // яркость
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color('#d7141a') }, uOpacity: { value: 0.7 }, uScale: { value: 1 }, uIntro: { value: 0 } },
    vertexShader: `
      attribute vec4 seed;
      uniform float uTime, uScale, uIntro;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float t = uTime + seed.x;
        p.y = mod(position.y + uTime * seed.y, 7.5);
        p.x += sin(t * 0.35) * 0.45;
        p.z += cos(t * 0.27) * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = seed.z * uScale * (42.0 / -mv.z);
        float edge = smoothstep(0.0, 0.8, p.y) * smoothstep(7.5, 6.2, p.y);
        float twinkle = 0.55 + 0.45 * sin(t * (1.2 + seed.w * 2.0));
        vAlpha = edge * twinkle * (0.35 + 0.65 * seed.w) * uIntro;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a;
        gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
      }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return pts;
}

export async function createStudio({ section, canvas, reduced, onReady }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  const mobile = window.matchMedia('(max-width: 768px)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = mobile ? 0.6 : 0.85;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envs = { light: studioEnvironment(renderer, pmrem, '#ff1a22'), dark: studioEnvironment(renderer, pmrem, '#6f9bd1') };
  scene.environment = envs.light;
  scene.fog = new THREE.Fog('#eceef1', 22, 48);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);

  // ---------- Свет ----------
  const hemi = new THREE.HemisphereLight(0xffffff, 0xdfe2e6, 1);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-6, 10, 8);
  scene.add(key);
  const sweep = new THREE.PointLight(0xffffff, 0, 9, 1.6);
  scene.add(sweep);

  // ---------- Пол с отражением ----------
  let reflector = null;
  if (!mobile) {
    reflector = new Reflector(new THREE.PlaneGeometry(120, 120), {
      textureWidth: Math.round(section.clientWidth * dpr * 0.5),
      textureHeight: Math.round(section.clientHeight * dpr * 0.5),
      color: 0xc4c6ca,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.y = -0.01;
    scene.add(reflector);
  }
  const floorMat = new THREE.MeshStandardMaterial({ color: '#f4f5f7', roughness: 0.35, metalness: 0, transparent: true, opacity: 0.72, envMapIntensity: 0.25 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // ---------- Сова ----------
  const owlGroup = new THREE.Group();
  scene.add(owlGroup);
  // Лицевые грани: насыщенное красное стекло
  const redGlass = new THREE.MeshPhysicalMaterial({
    color: '#ff2b31', metalness: 0, roughness: 0.04, transmission: 0.9, thickness: 0.7, ior: 1.5,
    attenuationColor: new THREE.Color('#b8000a'), attenuationDistance: 0.5,
    clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 1.7,
    normalMap: cushionNormalMap(), clearcoatNormalMap: null,
  });
  redGlass.clearcoatNormalMap = redGlass.normalMap;
  // Кромка и фаска: прозрачное стекло с лёгким розовым оттенком и дисперсией
  const rimGlass = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: 0, roughness: 0.02, transmission: 1, thickness: 1.1, ior: 1.52,
    dispersion: mobile ? 0 : 0.4, attenuationColor: new THREE.Color('#ff6a70'), attenuationDistance: 1.6,
    clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 2.1,
  });
  const owl = new THREE.Mesh(owlGeometry(), [redGlass, rimGlass]);
  owlGroup.add(owl);
  // Мягкая тень и красный отсвет под совой
  const blob = blobTexture();
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#3a1a1c', alphaMap: blob, transparent: true, opacity: 0.22, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.6), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.1, 0.012, 0.15);
  owlGroup.add(shadow);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ff2a30', alphaMap: blob, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.6), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0.2, 0.014, 1.2);
  owlGroup.add(glow);

  // ---------- Частички ----------
  const particles = particlesMesh(mobile ? 110 : 240);
  particles.material.uniforms.uScale.value = dpr * (mobile ? 1.1 : 1.4);
  owlGroup.add(particles);

  // ---------- Тема ----------
  let bgTex = null;
  function applyTheme(name) {
    const t = THEMES[name] || THEMES.light;
    bgTex?.dispose();
    bgTex = backgroundTexture(t.bgIn, t.bgOut);
    scene.background = bgTex;
    scene.fog.color.set(t.fog);
    floorMat.color.set(t.floor);
    floorMat.opacity = reflector ? t.floorOpacity : 1;
    scene.environmentIntensity = t.env;
    hemi.intensity = t.hemi;
    hemi.groundColor.set(name === 'dark' ? '#22344a' : '#dfe2e6');
    key.intensity = t.key;
    renderer.toneMappingExposure = t.exposure;
    shadowMat.opacity = t.shadow;
    shadowMat.color.set(name === 'dark' ? '#0d1626' : '#3a1a1c');
    const blue = name === 'dark';
    scene.environment = envs[blue ? 'dark' : 'light'];
    redGlass.color.set(blue ? '#f4f8ff' : '#ff2b31');
    redGlass.attenuationColor.set(blue ? '#6f98c8' : '#b8000a');
    redGlass.attenuationDistance = blue ? 1.6 : 0.5;
    // В синей теме сова из матового бело-голубого стекла: меньше прозрачности, больше молочного тела
    redGlass.transmission = blue ? 0.45 : 0.9;
    redGlass.roughness = blue ? 0.12 : 0.04;
    rimGlass.attenuationColor.set(blue ? '#c4dbf3' : '#ff6a70');
    glowMat.color.set(blue ? '#9cc0ea' : '#ff2a30');
    glowMat.opacity = blue ? 0.35 : 0.3;
    particles.material.uniforms.uColor.value.set(blue ? '#ffffff' : '#d7141a');
    particles.material.uniforms.uOpacity.value = blue ? 0.85 : 0.8;
    particles.material.blending = blue ? THREE.AdditiveBlending : THREE.NormalBlending;
  }
  const currentTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  applyTheme(currentTheme());
  const onTheme = () => { applyTheme(currentTheme()); if (reduced) render(); };
  window.addEventListener('theme:change', onTheme);

  // ---------- Раскладка ----------
  const view = { pos: new THREE.Vector3(), look: new THREE.Vector3(), rot: -0.32 };
  function resize() {
    const w = section.clientWidth, h = section.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    reflector?.getRenderTarget().setSize(Math.round(w * dpr * 0.5), Math.round(h * dpr * 0.5));
    if (w < 768) {
      owlGroup.position.set(0.35, 0, 0);
      view.pos.set(0, 2.4, 21.5);
      view.look.set(0.1, 0.2, 0);
      view.rot = -0.25;
    } else if (w < 1100) {
      owlGroup.position.set(2.9, 0, 0);
      view.pos.set(0, 2.9, 13.2);
      view.look.set(0, 2.25, 0);
      view.rot = -0.3;
    } else {
      // Сова занимает правую половину кадра, между ней и текстом свободный воздух
      const k = Math.min(1, Math.max(0, (w / h - 1.4) / 0.6));
      owlGroup.position.set(2.0 + k * 0.85, 0, 0);
      view.pos.set(0, 3.0, 11.3);
      view.look.set(0, 2.5, 0);
      view.rot = -0.32;
    }
  }
  resize();
  const ro = new ResizeObserver(() => { resize(); if (reduced) render(); });
  ro.observe(section);

  // ---------- Анимация ----------
  const gsap = window.gsap;
  const anim = { intro: reduced ? 1 : 0, scroll: 0 };
  const mouse = new THREE.Vector2();
  const smooth = new THREE.Vector2();
  const onMove = (e) => {
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  };
  let sweepTimer;
  function runSweep() {
    const box = new THREE.Box3().setFromObject(owl);
    const y = box.min.y + (box.max.y - box.min.y) * (0.3 + Math.random() * 0.45);
    gsap.timeline()
      .set(sweep.position, { x: box.min.x - 2, y, z: 2.4 })
      .to(sweep, { intensity: 40, duration: 0.6, ease: 'power1.out' }, 0)
      .to(sweep.position, { x: box.max.x + 2, duration: 2.4, ease: 'power2.inOut' }, 0)
      .to(sweep, { intensity: 0, duration: 0.7, ease: 'power1.in' }, 1.7);
    sweepTimer = setTimeout(runSweep, 7000 + Math.random() * 3000);
  }
  if (!reduced) {
    window.addEventListener('pointermove', onMove, { passive: true });
    gsap.to(anim, { intro: 1, duration: 2.8, ease: 'expo.out', delay: 0.1 });
    sweepTimer = setTimeout(runSweep, 2600);
  }

  let visible = true;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
  io.observe(section);
  const timer = new THREE.Timer();
  timer.connect(document);
  const tmp = new THREE.Vector3();

  function render() {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    const t = timer.getElapsed();
    const e = anim.intro;
    smooth.lerp(mouse, reduced ? 1 : 1 - Math.pow(0.02, dt));

    // Камера: мягкий въезд, параллакс от мыши, приближение при прокрутке
    camera.position.set(
      view.pos.x + smooth.x * 0.6,
      view.pos.y + (1 - e) * 1.2 - smooth.y * 0.3,
      view.pos.z + (1 - e) * 4 - anim.scroll * 3,
    );
    tmp.copy(view.look);
    tmp.y += anim.scroll * 0.5;
    camera.lookAt(tmp);

    // Сова разворачивается к зрителю и слегка следует за курсором
    owl.rotation.y = view.rot + (1 - e) * -0.8 + smooth.x * 0.12 + Math.sin(t * 0.35) * 0.03;
    owl.position.y = -(1 - e) * 0.25;


    // Частички плывут вверх (движение в шейдере)
    particles.material.uniforms.uTime.value = t;
    particles.material.uniforms.uIntro.value = e;

    renderer.render(scene, camera);
  }

  if (reduced) render();
  else renderer.setAnimationLoop(() => { if (visible && !document.hidden) render(); });
  onReady?.();

  return {
    setScroll(p) { anim.scroll = p; if (reduced) render(); },
    dispose() {
      renderer.setAnimationLoop(null);
      timer.dispose();
      clearTimeout(sweepTimer);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('theme:change', onTheme);
      renderer.dispose();
      pmrem.dispose();
    },
  };
}
