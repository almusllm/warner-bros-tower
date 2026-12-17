/* Warner Bros. Tower: the ascent.
   A scroll-directed film of the real Revit geometry. The camera spirals once around
   the tower and climbs through its three hybrid masses, while the image moves from a
   line drawing to a lit model and finally into the D5 render it was calibrated to. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer, RenderPass, EffectPass, Effect, EffectAttribute, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

const D2R = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ---------- the D5 camera this film lands on (solved from the render's silhouette) ---------- */
export const RENDER_CAM = {
  pos: new THREE.Vector3(-102.18, 75.72, -508.31),
  yaw: -78.2362 * D2R,          // heading in plan, Revit axes
  vfov: 23.4874,                // degrees, for a 16:9 frame
  cy: 0.50314,                  // principal point (fraction of height from the top)
  aspect: 16 / 9,
};
const RENDER_DIR = new THREE.Vector3(Math.cos(RENDER_CAM.yaw), 0, -Math.sin(RENDER_CAM.yaw));
const RENDER_AZ = Math.atan2(-RENDER_CAM.pos.z, RENDER_CAM.pos.x) / D2R;   // 101.4

/* ---------- camera keys: progress, azimuth, distance, height, target height, vertical fov ---------- */
// The film turns exactly once (360 degrees) and climbs from the podium to the crown.
const AZ0 = RENDER_AZ - 360;
// the camera is on the render's camera from here on, so the last image can develop exactly over the model
const LAND = 0.92;
const KEYS = [
  { p: 0.00, az: AZ0 + 0,   r: 1700, y: 62,  ty: 78,  fov: 7.7 },   // elevation: a drawing
  { p: 0.07, az: AZ0 + 10,  r: 980,  y: 40,  ty: 66,  fov: 11.5 },
  { p: 0.17, az: AZ0 + 52,  r: 330,  y: 7,   ty: 30,  fov: 42 },   // 00 podium, street level
  { p: 0.31, az: AZ0 + 120, r: 235,  y: 38,  ty: 41.5, fov: 48 },  // 01 bridge 1, L09-12
  { p: 0.45, az: AZ0 + 190, r: 215,  y: 70,  ty: 70,  fov: 50 },   // 02 bridge 2, L16-19
  { p: 0.59, az: AZ0 + 252, r: 205,  y: 100, ty: 100, fov: 50 },   // 03 bridge 3, L23-26
  { p: 0.72, az: AZ0 + 300, r: 190,  y: 172, ty: 132, fov: 46 },   // 04 crown
  { p: 0.81, az: AZ0 + 336, r: 420,  y: 120, ty: 84,  fov: 32 },
  { p: 0.92, az: RENDER_AZ, r: Math.hypot(RENDER_CAM.pos.x, RENDER_CAM.pos.z), y: RENDER_CAM.pos.y, ty: RENDER_CAM.pos.y, fov: RENDER_CAM.vfov },
];
// the scenes the captions follow
export const SCENES = [
  { from: 0.00, to: 0.12 },
  { from: 0.12, to: 0.25, band: [0.6, 23.4] },
  // each bridge whole, from its soffit to its roof garden, measured on the model; only the bridge
  // is marked (what stands outside the two towers' footprints), not the towers behind it
  { from: 0.25, to: 0.38, band: [31.6, 51.4], bridge: true },
  { from: 0.38, to: 0.52, band: [60.6, 80.4], bridge: true },
  { from: 0.52, to: 0.66, band: [90.6, 110.4], bridge: true },
  { from: 0.66, to: 0.80, band: [140.0, 151.4] },
  { from: 0.80, to: 1.00 },
];

/* ---------- light over the day: dawn, noon, the render's afternoon ---------- */
const SUN = [
  { p: 0.00, az: 70,  el: 8,  c: '#ffe6cf', i: 0.0, sky: ['#f2efe9', '#e8e6e2'] },
  { p: 0.14, az: 78,  el: 11, c: '#ffe2c6', i: 3.4, sky: ['#f4ece3', '#c9d3de'] },
  { p: 0.34, az: 110, el: 34, c: '#fff0dc', i: 4.4, sky: ['#eef0ee', '#b7c7d8'] },
  { p: 0.55, az: 170, el: 62, c: '#fffaf2', i: 4.8, sky: ['#eef1f2', '#a9bed4'] },
  { p: 0.74, az: 235, el: 38, c: '#fff1de', i: 4.4, sky: ['#f1ede6', '#b3c3d6'] },
  { p: 1.00, az: 250, el: 48, c: '#fff6ea', i: 4.6, sky: ['#eef1f3', '#9fb8d3'] },
];

function sampleKeys(keys, p, fields) {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1].p) i++;
  const a = keys[Math.max(i - 1, 0)], b = keys[i], c = keys[i + 1], d = keys[Math.min(i + 2, keys.length - 1)];
  const t = clamp((p - b.p) / (c.p - b.p));
  const out = {};
  for (const f of fields) {
    // Catmull-Rom through the keys for a continuous camera
    const p0 = a[f], p1 = b[f], p2 = c[f], p3 = d[f];
    const t2 = t * t, t3 = t2 * t;
    out[f] = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  return out;
}
function sampleLinear(keys, p) {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1].p) i++;
  const b = keys[i], c = keys[i + 1];
  return { a: b, b: c, t: easeInOut(clamp((p - b.p) / (c.p - b.p))) };
}

/* ---------- final image effect: ink, paper, the screen, grain ---------- */
class FilmEffect extends Effect {
  constructor(u) {
    super('Film', /* glsl */`
      uniform float uInk; uniform vec3 uInkC; uniform vec2 uTexel; uniform float uCrease;
      uniform sampler2D uRender; uniform float uReveal; uniform float uK; uniform float uAspect;
      uniform float uRAspect; uniform float uRcy; uniform float uTime; uniform float uGrain;
      uniform float uScreen; uniform vec3 uPaper; uniform vec2 uShift; uniform vec4 uCrop; uniform float uInkFar; uniform float uCut; uniform float uTone;
      // Khronos PBR Neutral, applied to the lit model only, so the paper and the final image keep their exact colour
      vec3 neutral(vec3 c){ float x = min(c.r, min(c.g, c.b)); float o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o;
        float pk = max(c.r, max(c.g, c.b)); const float sc = 0.76; if (pk < sc) return c; const float d = 1. - sc;
        float np = 1. - d * d / (pk + d - sc); c *= np / pk; float g = 1. - 1. / (0.15 * (pk - np) + 1.); return mix(c, vec3(np), g); }
      float iz(vec2 uv){ return 1.0 / max(-getViewZ(readDepth(uv)), 0.05); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
      void mainImage(const in vec4 ic, const in vec2 uv, out vec4 oc){
        vec2 t = uTexel; float c = iz(uv);
        float l = iz(uv - vec2(t.x, 0.)), r = iz(uv + vec2(t.x, 0.)), u = iz(uv + vec2(0., t.y)), d = iz(uv - vec2(0., t.y));
        float jump = max(max(abs(l - c), abs(r - c)), max(abs(u - c), abs(d - c))) / c;
        float crease = max(abs(l + r - 2. * c), abs(u + d - 2. * c)) / c;
        float e = max(smoothstep(0.015, 0.05, jump), smoothstep(uCrease, uCrease * 3., crease));
        float z = 1. / c; e *= 1. - smoothstep(uInkFar, uInkFar * 2.4, z);
        vec3 col = mix(mix(ic.rgb, neutral(ic.rgb), uTone), uInkC, e * uInk);
        // the screen: the calibrated D5 render, framed inside the wider model world
        vec2 ndc = uv * 2. - 1.;
        vec2 rn = vec2((ndc.x - uShift.x) * uK * uAspect / uRAspect, (ndc.y - uShift.y) * uK);
        vec2 ruv = rn * 0.5 + 0.5;
        float inside = step(uCrop.x, ruv.x) * step(ruv.x, uCrop.z) * step(uCrop.y, ruv.y) * step(ruv.y, uCrop.w);
        // the building materialises from the ground up with a soft, uneven front
        float n = vnoise(ruv * vec2(64., 36.)) * 0.05 + vnoise(ruv * vec2(11., 6.)) * 0.09;
        float h = ruv.y + n * 0.7;
        float front = uReveal * 1.3 - 0.12;
        float m = (1. - smoothstep(front - 0.015, front + 0.05, h)) * step(0.0001, uReveal);
        float glow = (1. - smoothstep(0.0, 0.03, abs(h - front))) * (1. - smoothstep(0.9, 1.0, uReveal)) * step(0.0001, uReveal);
        if (uCut > 0.5) {
          // the finished building, cut out on the page's paper, develops over the model in its exact place
          vec4 rc = inside > 0.0 ? texture2D(uRender, ruv) : vec4(uPaper, 0.0);
          // the world around the building gives way to the page first; the model stays until the front passes it
          vec3 base = mix(col, uPaper, smoothstep(0.0, 0.55, uReveal) * (1.0 - rc.a));
          col = mix(base, rc.rgb, max(rc.a, inside * uReveal) * m);
          col += vec3(1.0, 0.82, 0.62) * glow * rc.a * 0.32;
        } else {
          if (inside > 0.0) {
            vec3 rc = texture2D(uRender, ruv).rgb;
            col = mix(col, rc, m);
            col += vec3(1.0, 0.82, 0.62) * glow * 0.32;
          }
          // a hairline frame marks the screen while it forms
          float edge = inside < 0.5 ? 0.0 : min(min(ruv.x - uCrop.x, uCrop.z - ruv.x) / (t.x * uK * uAspect / uRAspect), min(ruv.y - uCrop.y, uCrop.w - ruv.y) / (t.y * uK));
          float frame = inside * (1. - smoothstep(0.6, 1.8, edge)) * uScreen;
          col = mix(col, uInkC, frame * 0.8);
          col = mix(col, mix(col, uPaper, 0.42), (1. - inside) * uReveal);
        }
        // film grain, gentle vignette
        float g = hash(uv * vec2(1931., 1171.) + fract(uTime) * 61.) - 0.5;
        float settle = uCut * uReveal;
        col += g * uGrain * (1. - settle * 0.8);
        float vig = smoothstep(1.25, 0.35, length((uv - 0.5) * vec2(uAspect, 1.) * 0.9));
        col *= mix(mix(0.9, 1.0, vig), 1.0, settle);
        oc = vec4(col, ic.a);
      }`, { attributes: EffectAttribute.DEPTH, uniforms: new Map(Object.entries(u).map(([k, v]) => [k, new THREE.Uniform(v)])) });
  }
}

export class Hero {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.mobile = opts.mobile ?? matchMedia('(max-width: 800px), (pointer: coarse)').matches;
    this.progress = 0;        // where the scroll says we are
    this.shown = 0;           // where the camera is, eased towards progress
    this.intro = 0;           // the entrance drawing, 0..1
    this.ready = false;
    this.dirty = true;
    this.listeners = [];
  }

  on(fn) { this.listeners.push(fn); }

  async init() {
    const mobile = this.mobile;
    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.6);
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, stencil: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!this.opts.capture });
    renderer.setPixelRatio(dpr);
    // if the graphics driver drops us, stop cleanly and let the page fall back to the still render
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      cancelAnimationFrame(this.raf);
      this.listeners.forEach((f) => f({ type: 'lost' }));
    }, { once: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = this.scene = new THREE.Scene();
    const cam = this.camera = new THREE.PerspectiveCamera(30, 1, 8, 7000);

    // sky dome
    this.skyU = { uH: { value: new THREE.Color() }, uZ: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color('#fff1dc') }, uLit: { value: 0 }, uPaperC: { value: new THREE.Color('#f2f0eb') } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
      fragmentShader: `varying vec3 vD;uniform vec3 uH,uZ,uSun,uSunC,uPaperC;uniform float uLit;
        void main(){float h=clamp(vD.y,0.,1.);vec3 c=mix(uH,uZ,smoothstep(0.0,0.75,pow(h,0.85)));float s=max(dot(vD,uSun),0.);
        c+=uSunC*(pow(s,64.)*0.5+pow(s,7.)*0.10)*uLit;gl_FragColor=vec4(mix(uPaperC,c,uLit),1.);}`,
    }));
    sky.frustumCulled = false;
    scene.add(sky);
    scene.fog = new THREE.FogExp2(new THREE.Color('#efede8'), 0.00062);

    this.hemi = new THREE.HemisphereLight('#f6f8fc', '#d6ccbc', 0);
    scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff6ea', 0);
    sun.castShadow = true;
    const sm = mobile ? 2048 : 4096;
    sun.shadow.mapSize.set(sm, sm);
    Object.assign(sun.shadow.camera, { left: -200, right: 200, top: 200, bottom: -200, near: 50, far: 1800 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sun.shadow.radius = 2.5;
    scene.add(sun, sun.target);

    // shared uniforms for the building material
    this.mu = {
      uLit: { value: 0 }, uClip: { value: 999 }, uBand: { value: new THREE.Vector2(-99, -98) }, uBandAmt: { value: 0 },
      uWine: { value: new THREE.Color('#80364c') }, uPaperC: { value: new THREE.Color('#f2f0eb') },
      // the two towers' footprints in plan (centre, axis) and half sizes, read off the model
      uMask: { value: 0 }, uTw1: { value: new THREE.Vector4(-32.015, 5.495, -0.5647, -0.8253) },
      uTw2: { value: new THREE.Vector4(34.97, -0.89, -0.3417, -0.9398) }, uTwH: { value: new THREE.Vector4(26.28, 16.92, 26.31, 17.09) },
    };
    const mu = this.mu;
    const patch = (s) => {
      Object.assign(s.uniforms, mu);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY; varying vec2 vWXZ;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 wpB = modelMatrix * vec4(transformed, 1.0); vWY = wpB.y; vWXZ = wpB.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vWY; varying vec2 vWXZ; uniform float uLit, uClip, uBandAmt, uMask; uniform vec2 uBand; uniform vec3 uWine, uPaperC;
        uniform vec4 uTw1, uTw2, uTwH;
        float inTw(vec2 p, vec4 t, vec2 h) { vec2 d = p - t.xy; vec2 u = t.zw; vec2 v = vec2(-u.y, u.x);
          return 1.0 - smoothstep(0.6, 1.6, max(abs(dot(d, u)) - h.x, abs(dot(d, v)) - h.y)); }`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vWY > uClip) discard;')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          gl_FragColor.rgb = mix(uPaperC, gl_FragColor.rgb, uLit);
          float inBand = smoothstep(uBand.x - 0.6, uBand.x + 0.4, vWY) * (1.0 - smoothstep(uBand.y - 0.4, uBand.y + 0.6, vWY));
          float bandEdge = max(1.0 - smoothstep(0.0, 0.5, abs(vWY - uBand.x)), 1.0 - smoothstep(0.0, 0.5, abs(vWY - uBand.y)));
          float bridgeOnly = mix(1.0, 1.0 - max(inTw(vWXZ, uTw1, uTwH.xy), inTw(vWXZ, uTw2, uTwH.zw)), uMask);
          inBand *= bridgeOnly; bandEdge *= bridgeOnly;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(gl_FragColor.rgb, uWine, 0.34), inBand * uBandAmt);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uWine, bandEdge * uBandAmt * 0.9);
          float pen = 1.0 - smoothstep(0.0, 0.7, abs(vWY - uClip));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uWine, pen * step(uClip, 400.0));`);
    };
    const mat = this.mat = new THREE.MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.86, metalness: 0, flatShading: true });
    mat.onBeforeCompile = patch;
    const groundMat = this.groundMat = new THREE.MeshStandardMaterial({ color: '#e9e7e1', roughness: 1 });
    groundMat.onBeforeCompile = (s) => {
      s.uniforms.uLit = mu.uLit; s.uniforms.uPaperC = mu.uPaperC;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGXZ;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit; uniform vec3 uPaperC; varying vec2 vGXZ;')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 0.45 + 0.55 * smoothstep(300.0, 1600.0, length(vGXZ)));\n gl_FragColor.rgb = mix(uPaperC, gl_FragColor.rgb, uLit);');
    };

    const ground = new THREE.Mesh(new THREE.CircleGeometry(5000, 96), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.72; ground.receiveShadow = true;
    scene.add(ground);

    // the model
    const url = mobile ? (this.opts.modelLite || this.opts.model) : this.opts.model;
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url, (e) => {
      if (e.total) this.listeners.forEach((f) => f({ type: 'progress', value: e.loaded / e.total }));
    });
    performance.mark('wbt:model');
    // the final image follows the model, so the model has the connection to itself (it is only needed at the end)
    const texP = new THREE.TextureLoader().loadAsync(mobile ? this.opts.renderLite : this.opts.render);
    gltf.scene.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    scene.add(gltf.scene);

    // post-processing
    const composer = this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: mobile ? 0 : 4 });
    composer.addPass(new RenderPass(scene, cam));
    if (!mobile) {
      const ao = this.ao = new N8AOPostPass(scene, cam, 1, 1);
      Object.assign(ao.configuration, { aoRadius: 5, distanceFalloff: 1.1, intensity: 0, color: new THREE.Color('#2b2520'), halfRes: true, gammaCorrection: false });
      ao.setQualityMode('Medium');
      composer.addPass(ao);
    }
    this.fu = {
      uInk: 1, uInkC: new THREE.Color('#191817'), uTexel: new THREE.Vector2(), uCrease: 0.0016,
      uRender: Hero.blank(), uReveal: 0, uK: 1, uAspect: 1, uRAspect: RENDER_CAM.aspect, uRcy: RENDER_CAM.cy,
      uTime: 0, uGrain: 0.022, uScreen: 0, uPaper: new THREE.Color('#f2f0eb'), uShift: new THREE.Vector2(), uCrop: new THREE.Vector4(0, 0, 1, 1), uInkFar: 900, uCut: this.opts.cutout ? 1 : 0, uTone: 0,
    };
    this.film = new FilmEffect(this.fu);
    this.tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    composer.addPass(new EffectPass(cam, this.film));
    this.toneExposure = 1;

    // the render the film lands on: it loads alongside, and the film does not wait for it
    this.texReady = false;
    texP.then((tex) => {
      tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4;
      this.film.uniforms.get('uRender').value = tex;
      this.renderer.initTexture(tex);
      this.texReady = true; this.dirty = true;
    }).catch((e) => console.warn(e));

    // start one step down on integrated and mobile graphics; the governor takes it from there
    let gpu = '';
    try { const g = renderer.getContext(); const d = g.getExtension('WEBGL_debug_renderer_info'); gpu = d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; } catch (_) {}
    this.gpu = gpu;
    this.tier = 0;
    this.ft = [];
    if (!mobile && /intel|mali|adreno|powervr|swiftshader|llvmpipe/i.test(gpu)) this.setTier(1, true);
    this.resize();
    this._onResize = () => this.resize();
    addEventListener('resize', this._onResize);
    await this.warm();
    this.ready = true;
    this.readyAt = performance.now();
    performance.mark('wbt:ready');
    this.listeners.forEach((f) => f({ type: 'ready' }));
    this.loop();
  }

  /* Compile every shader, fill every shadow and AO target and upload the render before the
     film starts, so the first lit frame (and the landing on the render) never stalls.
     Done behind a hidden canvas while the loader is still up. */
  async warm() {
    const r = this.renderer;
    this.listeners.forEach((f) => f({ type: 'stage', text: 'Preparing the film' }));
    const vis = this.canvas.style.visibility;
    this.canvas.style.visibility = 'hidden';
    try {
      performance.mark('wbt:warm');
      if (r.compileAsync && r.extensions.has('KHR_parallel_shader_compile')) await r.compileAsync(this.scene, this.camera);
      performance.mark('wbt:compiled');
      // the opening frame now; the lit frames and the landing are warmed in the background
      // while the visitor reads the title (one per idle frame, see loop)
      this.warmQ = [0.3, 0.6, 0.96];
      this.apply(0, 0); this.composer.render();
      // give the driver a beat to finish linking before the first visible frame
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    } catch (e) { console.warn(e); }
    this.canvas.style.visibility = vis;
    this.dirty = true;
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.w = w; this.h = h;
    const pr = this.renderer.getPixelRatio();
    this.film.uniforms.get('uTexel').value.set(1 / (w * pr), 1 / (h * pr));
    this.film.uniforms.get('uAspect').value = w / h;
    this.dirty = true;
  }

  set(progress) { this.progress = clamp(progress); this.dirty = true; }

  /* quality steps: pixel ratio, multisampling, ambient occlusion, shadow resolution */
  setTier(t, quiet) {
    this.tier = t;
    const dpr = window.devicePixelRatio || 1;
    const pr = [Math.min(dpr, this.mobile ? 2 : 1.6), Math.min(dpr, 1.25), 1.0, 0.8][t];
    this.renderer.setPixelRatio(pr);
    this.composer.multisampling = this.mobile || t >= 2 ? 0 : t === 1 ? 2 : 4;
    if (this.ao) this.ao.enabled = t < 2;
    const sm = [this.mobile ? 2048 : 4096, 2048, 2048, 1024][t];
    if (this.sun.shadow.mapSize.x !== sm) {
      this.sun.shadow.mapSize.set(sm, sm);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    if (!quiet) this.resize();
  }

  /* the scene at a given moment of the film */
  apply(p, time) {
    const cam = this.camera, mu = this.mu, fu = this.film.uniforms;
    const k = sampleKeys(KEYS, Math.min(p, LAND), ['az', 'r', 'y', 'ty', 'fov']);
    const a = k.az * D2R;
    // a little parallax wobble so the camera breathes like a held shot
    const breathe = Math.sin(time * 0.35) * 0.35 * smooth(0.12, 0.3, p) * (1 - smooth(0.78, 0.88, p));
    cam.position.set(Math.cos(a) * k.r, k.y + breathe, -Math.sin(a) * k.r);

    // land exactly on the render's camera; widen the lens so the render sits inside as a screen
    const land = smooth(0.80, LAND, p);
    const aspect = this.w / this.h;
    const portrait = aspect < 0.9;
    // the window of the render shown as the screen: all of it on wide screens, the towers on a phone
    // on a phone the framed render shows the towers only; the cut-out building is shown whole, parcel included
    const crop = portrait ? (this.opts.cutout ? [0.12, 0.0, 0.92, 1.0] : [0.30, 0.0, 0.74, 1.0]) : [0, 0, 1, 1];
    const cropW = (crop[2] - crop[0]) * 2, cropCx = (crop[0] + crop[2]) - 1;   // in render ndc
    const kFit = portrait ? (cropW * RENDER_CAM.aspect) / (aspect * 1.8) : Math.max(1.14, (RENDER_CAM.aspect / aspect) / 0.8, 1 / 0.7);
    const kNow = lerp(1, kFit, land);
    // where the subject sits in the frame: right of centre on wide screens, high on phones
    const orbit = 1 - smooth(0.78, 0.86, p);
    const sx = portrait ? lerp(0, -cropCx / (kFit * aspect / RENDER_CAM.aspect), land) + 0.16 * (1 - smooth(0.0, 0.12, p)) : lerp(0.4, 0.3, smooth(0.0, 0.12, p)) * orbit * (1 - land);
    const sy = portrait ? lerp(0.2, this.opts.cutout ? 0.1 : 0.22, land) : 0.17 * land;
    this.film.uniforms.get('uShift').value.set(sx, sy);
    this.film.uniforms.get('uCrop').value.set(...crop);
    const tgt = new THREE.Vector3(0, k.ty, 0);
    const renderTarget = cam.position.clone().add(RENDER_DIR.clone().multiplyScalar(300));
    tgt.lerp(renderTarget, land);
    cam.lookAt(tgt);
    const vf = lerp(k.fov, 2 * Math.atan(Math.tan(RENDER_CAM.vfov * D2R / 2) * kNow) / D2R, land);
    // on narrow screens keep more of the horizontal view, without going fisheye
    // and on squarer landscape screens open a little wider, so the elevation clears the title
    const widen = portrait ? Math.sqrt(1.6 / aspect) * lerp(1.12, 1, smooth(0.0, 0.16, p)) : lerp(Math.max(1, 1.78 / aspect), 1, smooth(0.0, 0.16, p));
    cam.fov = lerp(2 * Math.atan(Math.tan(vf * D2R / 2) * widen) / D2R, vf, land);
    cam.updateProjectionMatrix();
    // the render's principal point sits a hair below centre; then shift the whole frame for the layout
    const pm = cam.projectionMatrix.elements;
    pm[9] += (RENDER_CAM.cy - 0.5) * 2 / kNow * land;
    pm[8] -= sx; pm[9] -= sy;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    fu.get('uK').value = kNow;
    fu.get('uInkFar').value = Math.max(700, k.r * 1.25);

    // stages: drawing -> model -> light -> screen
    const intro = this.intro;
    const lit = smooth(0.08, 0.2, p);
    mu.uLit.value = lit;
    fu.get('uTone').value = lit;
    this.skyU.uLit.value = lit;
    mu.uClip.value = intro < 1 ? lerp(-2, 156, easeInOut(intro)) : 999;
    fu.get('uInk').value = lerp(1.0, 0.42, lit) * (1 - smooth(0.9, 1.0, p) * 0.6);
    if (this.ao) this.ao.configuration.intensity = 1.9 * lit;

    // light through the day
    const s = sampleLinear(SUN, p);
    const saz = lerp(s.a.az, s.b.az, s.t) * D2R, sel = lerp(s.a.el, s.b.el, s.t) * D2R;
    const sd = new THREE.Vector3(Math.cos(saz) * Math.cos(sel), Math.sin(sel), -Math.sin(saz) * Math.cos(sel));
    this.sun.position.copy(sd).multiplyScalar(900);
    this.sun.color.copy(new THREE.Color(s.a.c).lerp(new THREE.Color(s.b.c), s.t));
    this.sun.intensity = lerp(s.a.i, s.b.i, s.t) * lit;
    this.hemi.intensity = 1.95 * lit;
    this.skyU.uSun.value.copy(sd);
    this.skyU.uH.value.copy(new THREE.Color(s.a.sky[0]).lerp(new THREE.Color(s.b.sky[0]), s.t));
    this.skyU.uZ.value.copy(new THREE.Color(s.a.sky[1]).lerp(new THREE.Color(s.b.sky[1]), s.t));
    this.scene.fog.color.copy(this.skyU.uH.value).lerp(new THREE.Color('#f2f0eb'), 1 - lit);

    // highlight the level band of the active scene
    let band = null, amt = 0, onlyBridge = false;
    for (const sc of SCENES) {
      if (!sc.band) continue;
      const w = smooth(sc.from, sc.from + 0.035, p) * (1 - smooth(sc.to - 0.035, sc.to, p));
      if (w > amt) { amt = w; band = sc.band; onlyBridge = !!sc.bridge; }
    }
    if (band) mu.uBand.value.set(band[0], band[1]);
    mu.uMask.value = onlyBridge ? 1 : 0;
    mu.uBandAmt.value = amt * lit;

    // the screen
    fu.get('uScreen').value = this.opts.cutout ? 0 : smooth(0.885, 0.925, p) * (1 - smooth(0.975, 1.0, p) * 0.6);
    fu.get('uReveal').value = this.texReady ? smooth(0.925, 0.99, p) : 0;
    fu.get('uTime').value = time;
  }

  loop() {
    const tick = (now) => {
      this.raf = requestAnimationFrame(tick);
      if (this.paused) return;
      const time = now / 1000;
      const d = this.progress - this.shown;
      const moving = Math.abs(d) > 0.00005;
      // an extra layer of inertia: the camera follows the scroll like a dolly on a track
      this.shown += d * (this.opts.instant ? 1 : 0.075);
      if (this.warmQ && this.warmQ.length && !this.introAnim && !moving && now - (this.readyAt || now) > 500) {
        const keep = this.intro; this.intro = 1;
        this.apply(this.warmQ.shift(), 0); this.composer.render();
        this.intro = keep; this.dirty = true;
      }
      const animating = this.introAnim || moving || this.dirty;
      // watch the frame budget while the film is moving and step down if the device is struggling
      if (animating && this.wasAnimating && this.tier < 3) {
        this.ft.push(now - this.lastNow);
        if (this.ft.length > 40) this.ft.shift();
        if (this.ft.length === 40) {
          const avg = this.ft.reduce((a, b) => a + b, 0) / 40;
          if (avg > 24) { this.setTier(this.tier + 1); this.ft.length = 0; }
        }
      }
      this.wasAnimating = animating;
      this.lastNow = now;
      if (!animating && !this.grainLive) return;
      this.apply(this.shown, time);
      this.composer.render();
      this.dirty = false;
      this.listeners.forEach((f) => f({ type: 'frame', progress: this.shown, camera: this.camera }));
    };
    this.raf = requestAnimationFrame(tick);
  }

  static blank() {
    const t = new THREE.DataTexture(new Uint8Array([242, 240, 235, 0]), 1, 1);
    t.needsUpdate = true;
    return t;
  }

  playIntro(duration = 2.6) {
    return new Promise((res) => {
      const t0 = performance.now();
      this.introAnim = true;
      const step = () => {
        const t = clamp((performance.now() - t0) / (duration * 1000));
        this.intro = t;
        this.dirty = true;
        if (t < 1) requestAnimationFrame(step); else { this.introAnim = false; res(); }
      };
      step();
    });
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
