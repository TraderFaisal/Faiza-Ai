import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { TypographyLayerConfig, TypographyStyleId } from '../../types/vfxEngine.ts';
import { TYPOGRAPHY_STYLES, detectTypographyLanguage, resolveFontStack, splitGraphemeClusters } from './typographyStyles.ts';

// Reusable math helpers (zero per-frame GC allocation)
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _emissive = new THREE.Color();

export function detectSoftwareWebGl(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function isWebGlSupported(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function wrapTextLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['FAIZA VFX'];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = candidate;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

/**
 * Generates a high-DPI shaped text CanvasTexture using the native HarfBuzz / OS
 * text shaper so Bengali conjuncts (যুক্তাক্ষর), vowel marks, and ligatures
 * render flawlessly without Latin-only typeface JSON limitations.
 */
function buildTextCanvasTexture(params: {
  text: string;
  subtext?: string;
  fontStack: string;
  lang: 'bn' | 'en';
  frontColor: string;
  frontColorSecondary: string;
  isGradient: boolean;
  isSideSlab: boolean;
  sideColor: string;
  gradientPhase: number;
  width: number;
  height: number;
}): { texture: THREE.CanvasTexture; aspect: number; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  canvas.width = params.width;
  canvas.height = params.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const maxChars = params.lang === 'bn' ? 20 : 18;
  const lines = wrapTextLines(params.text, maxChars);
  const longest = Math.max(...lines.map((l) => splitGraphemeClusters(l).length), 4);
  const fontSize = Math.round(
    Math.min(
      (canvas.width * 0.84) / Math.max(4, longest * (params.lang === 'bn' ? 0.64 : 0.58)),
      canvas.height * (lines.length > 1 ? 0.34 : 0.44)
    )
  );
  const lineH = Math.round(fontSize * (params.lang === 'bn' ? 1.24 : 1.06));
  const totalH = (lines.length - 1) * lineH;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2 - (params.subtext ? fontSize * 0.14 : 0);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${fontSize}px ${params.fontStack}`;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  if (params.isSideSlab) {
    ctx.fillStyle = params.sideColor;
    ctx.strokeStyle = params.sideColor;
    ctx.lineWidth = Math.max(4, fontSize * 0.065);
    for (let i = 0; i < lines.length; i += 1) {
      const y = cy - totalH / 2 + i * lineH;
      ctx.strokeText(lines[i], cx, y);
      ctx.fillText(lines[i], cx, y);
    }
  } else {
    const grad = params.isGradient
      ? ctx.createLinearGradient(
          canvas.width * (0.1 + params.gradientPhase * 0.25),
          cy - fontSize * 0.65,
          canvas.width * (0.9 - params.gradientPhase * 0.2),
          cy + fontSize * 0.65
        )
      : null;
    if (grad) {
      grad.addColorStop(0, params.frontColor);
      grad.addColorStop(0.5, params.frontColorSecondary);
      grad.addColorStop(1, params.frontColor);
    }

    // Crisp beveled rim stroke
    ctx.strokeStyle = params.frontColor;
    ctx.lineWidth = Math.max(3, fontSize * 0.032);
    for (let i = 0; i < lines.length; i += 1) {
      const y = cy - totalH / 2 + i * lineH;
      ctx.strokeText(lines[i], cx, y);
    }

    ctx.fillStyle = grad || params.frontColor;
    for (let i = 0; i < lines.length; i += 1) {
      const y = cy - totalH / 2 + i * lineH;
      ctx.fillText(lines[i], cx, y);
    }

    // Specular horizon sheen stripe for metallic / glossy readability
    const sheen = ctx.createLinearGradient(0, cy - fontSize * 0.55, 0, cy + fontSize * 0.55);
    sheen.addColorStop(0, 'rgba(255,255,255,0.42)');
    sheen.addColorStop(0.32, 'rgba(255,255,255,0.12)');
    sheen.addColorStop(0.49, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(0.52, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';

    if (params.subtext?.trim()) {
      const subSize = Math.max(18, Math.round(fontSize * 0.28));
      ctx.font = `600 ${subSize}px ${params.fontStack}`;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(params.subtext.trim(), cx, cy + totalH / 2 + fontSize * 0.72);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return { texture, aspect: canvas.width / canvas.height, canvas };
}

function createProceduralSurfaceNormalMap(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  // Subtle brushed metal horizontal micro-grain encoded as neutral normal map
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 1) {
    const shade = 122 + Math.round(Math.sin(y * 1.7) * 6 + Math.cos(y * 3.1) * 3);
    ctx.fillStyle = `rgb(128,${shade},255)`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ThreeTypographyStageHandle {
  canvas: HTMLCanvasElement;
  isSoftwareGl: boolean;
  updateLayer: (layer: TypographyLayerConfig, visibleTextOverride?: string, gradientPhase?: number) => void;
  setPose: (params: {
    rotXDeg: number;
    rotYDeg: number;
    rotZDeg: number;
    translateX: number;
    translateY: number;
    translateZ: number;
    scaleX: number;
    scaleY: number;
    opacity: number;
  }) => void;
  resize: (width: number, height: number) => void;
  renderFrame: (timeSec?: number) => void;
  dispose: () => void;
}

/**
 * Self-contained Three.js PBR 3D Typography stage with RoomEnvironment studio
 * reflections, 3-point lighting, multi-slab Bengali-safe extruded text, software
 * WebGL cost gating, and complete GPU resource disposal.
 */
export function createThreeTypographyStage(container: HTMLElement, width: number, height: number): ThreeTypographyStageHandle {
  const isSoftwareGl = detectSoftwareWebGl();

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, Math.max(0.2, width / Math.max(1, height)), 0.1, 40);
  camera.position.set(0, 0, 7.6);

  // Studio Environment Map (RoomEnvironment) for realistic metal/chrome/glass reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRt = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRt.texture;
  pmrem.dispose();

  // Balanced 3-point warm/cool studio lighting rig
  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
  keyLight.position.set(4.5, 5.2, 6.0);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const hemiFill = new THREE.HemisphereLight(0xbcd8ff, 0x1e293b, 0.95);
  scene.add(hemiFill);

  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.4);
  rimLight.position.set(-5.0, 2.0, -4.5);
  scene.add(rimLight);

  const heroGroup = new THREE.Group();
  scene.add(heroGroup);

  // Shared procedural micro-brushed normal map & plane geometry cache
  const brushedNormal = createProceduralSurfaceNormalMap();
  brushedNormal.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const sharedPlaneGeo = new THREE.PlaneGeometry(5.6, 2.2, 1, 1);

  // Reusable GPU resource trackers
  let frontTex: THREE.CanvasTexture | null = null;
  let sideTex: THREE.CanvasTexture | null = null;
  let frontMat: THREE.MeshPhysicalMaterial | null = null;
  let sideMat: THREE.MeshStandardMaterial | null = null;
  let glowMat: THREE.MeshBasicMaterial | null = null;
  let cachedSignature = '';
  let cachedStyleId: TypographyStyleId = 'gold_metallic';

  const clearTextGroup = () => {
    while (heroGroup.children.length > 0) {
      heroGroup.remove(heroGroup.children[0]);
    }
    frontTex?.dispose();
    sideTex?.dispose();
    frontMat?.dispose();
    sideMat?.dispose();
    glowMat?.dispose();
    frontTex = null;
    sideTex = null;
    frontMat = null;
    sideMat = null;
    glowMat = null;
  };

  const updateLayer = (layer: TypographyLayerConfig, visibleTextOverride?: string, gradientPhase = 0) => {
    const text = (visibleTextOverride ?? layer.text) || ' ';
    const spec = TYPOGRAPHY_STYLES[layer.styleId] || TYPOGRAPHY_STYLES.gold_metallic;
    const lang = detectTypographyLanguage(text, layer.language);
    const fontStack = resolveFontStack(layer);
    const frontColor = layer.frontColorOverride || spec.frontColor;
    const sideColor = layer.sideColorOverride || spec.sideColor;
    const glowColor = layer.glowColorOverride || spec.glowColor;
    const qGrad = Math.round(gradientPhase * 8) / 8;

    const sig = [
      text,
      layer.subtext || '',
      layer.styleId,
      layer.fontFamily,
      layer.extrusionDepth.toFixed(2),
      layer.bevelSize.toFixed(2),
      layer.reflectionIntensity.toFixed(2),
      layer.glowIntensity.toFixed(2),
      layer.shadowEnabled ? '1' : '0',
      frontColor,
      sideColor,
      glowColor,
      spec.isAnimatedMaterial ? qGrad.toFixed(2) : '0',
    ].join('|');

    if (sig === cachedSignature) return;
    cachedSignature = sig;
    cachedStyleId = layer.styleId;

    clearTextGroup();

    const texW = isSoftwareGl ? 640 : 1024;
    const texH = isSoftwareGl ? 256 : 400;

    const frontRes = buildTextCanvasTexture({
      text,
      subtext: layer.subtext,
      fontStack,
      lang,
      frontColor,
      frontColorSecondary: spec.frontColorSecondary,
      isGradient: Boolean(spec.isGradient),
      isSideSlab: false,
      sideColor,
      gradientPhase: qGrad,
      width: texW,
      height: texH,
    });
    const sideRes = buildTextCanvasTexture({
      text,
      subtext: layer.subtext,
      fontStack,
      lang,
      frontColor,
      frontColorSecondary: spec.frontColorSecondary,
      isGradient: false,
      isSideSlab: true,
      sideColor,
      gradientPhase: 0,
      width: texW,
      height: texH,
    });

    frontTex = frontRes.texture;
    sideTex = sideRes.texture;
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    frontTex.anisotropy = maxAniso;
    sideTex.anisotropy = maxAniso;

    _colorA.set('#ffffff');
    _colorB.set(sideColor);
    _emissive.set(spec.emissiveColor || '#000000');

    const isGlassLike = spec.transmission > 0.35;
    frontMat = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      color: _colorA,
      transparent: true,
      alphaTest: 0.04,
      opacity: isGlassLike && isSoftwareGl ? 0.86 : 1,
      metalness: spec.metalness,
      roughness: spec.roughness,
      clearcoat: spec.clearcoat,
      ior: spec.ior,
      iridescence: spec.iridescence,
      envMapIntensity: Math.max(0.2, layer.reflectionIntensity ?? spec.reflectionIntensity),
      emissive: _emissive,
      emissiveIntensity: spec.emissiveIntensity,
      normalMap: spec.metalness > 0.6 ? brushedNormal : null,
      normalScale: new THREE.Vector2(0.18, 0.18),
      side: THREE.DoubleSide,
    });

    sideMat = new THREE.MeshStandardMaterial({
      map: sideTex,
      color: _colorB,
      transparent: true,
      alphaTest: 0.05,
      metalness: Math.min(0.85, spec.metalness * 0.75),
      roughness: Math.min(0.85, spec.roughness + 0.25),
      envMapIntensity: 0.8,
      side: THREE.DoubleSide,
    });

    // Multi-slab extruded 3D stack (gives genuine volumetric thickness & side lighting)
    const depthUnits = Math.max(0.08, Math.min(0.85, layer.extrusionDepth ?? spec.depth));
    const slabCount = isSoftwareGl ? 6 : 14;
    for (let i = slabCount; i >= 1; i -= 1) {
      const mesh = new THREE.Mesh(sharedPlaneGeo, sideMat);
      const t = i / slabCount;
      mesh.position.z = -t * depthUnits;
      mesh.scale.set(1 + t * layer.bevelSize * 0.12, 1 + t * layer.bevelSize * 0.12, 1);
      mesh.renderOrder = slabCount - i;
      heroGroup.add(mesh);
    }

    // Subtle soft glow halo plane behind front face when glowIntensity > 0.2
    if (layer.glowIntensity > 0.2) {
      glowMat = new THREE.MeshBasicMaterial({
        map: frontTex,
        color: new THREE.Color(glowColor),
        transparent: true,
        opacity: Math.min(0.42, layer.glowIntensity * 0.24),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glowMesh = new THREE.Mesh(sharedPlaneGeo, glowMat);
      glowMesh.position.z = -depthUnits * 0.25;
      glowMesh.scale.set(1.03, 1.045, 1);
      glowMesh.renderOrder = slabCount + 1;
      heroGroup.add(glowMesh);
    }

    // Front specular PBR hero face
    const frontMesh = new THREE.Mesh(sharedPlaneGeo, frontMat);
    frontMesh.position.z = 0.015;
    frontMesh.renderOrder = slabCount + 2;
    heroGroup.add(frontMesh);

    // Optional soft drop shadow plane behind extrusion
    if (layer.shadowEnabled) {
      const shadowMat = new THREE.MeshBasicMaterial({
        map: sideTex,
        color: 0x000000,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });
      const shadowMesh = new THREE.Mesh(sharedPlaneGeo, shadowMat);
      shadowMesh.position.set(0.08, -0.1, -depthUnits - 0.18);
      shadowMesh.renderOrder = 0;
      heroGroup.add(shadowMesh);
    }
  };

  const setPose = (pose: {
    rotXDeg: number;
    rotYDeg: number;
    rotZDeg: number;
    translateX: number;
    translateY: number;
    translateZ: number;
    scaleX: number;
    scaleY: number;
    opacity: number;
  }) => {
    heroGroup.rotation.set(
      THREE.MathUtils.degToRad(pose.rotXDeg),
      THREE.MathUtils.degToRad(pose.rotYDeg),
      THREE.MathUtils.degToRad(pose.rotZDeg)
    );
    heroGroup.position.set(pose.translateX * 6.2, -pose.translateY * 4.2, pose.translateZ);
    heroGroup.scale.set(Math.max(0.01, pose.scaleX), Math.max(0.01, pose.scaleY), 1);
    if (frontMat) frontMat.opacity = Math.max(0, Math.min(1, pose.opacity));
    if (sideMat) sideMat.opacity = Math.max(0, Math.min(1, pose.opacity));
  };

  const resize = (nextW: number, nextH: number) => {
    const safeW = Math.max(64, nextW);
    const safeH = Math.max(64, nextH);
    camera.aspect = safeW / safeH;
    camera.updateProjectionMatrix();
    renderer.setSize(safeW, safeH, false);
  };

  const renderFrame = (timeSec = 0) => {
    // Subtle studio key-light sweep so metallic/chrome/holographic bevels stay alive
    if (cachedStyleId === 'gold_metallic' || cachedStyleId === 'chrome' || cachedStyleId === 'holographic' || cachedStyleId === 'liquid') {
      keyLight.position.x = 3.8 + Math.sin(timeSec * 1.1) * 2.2;
      keyLight.position.y = 4.5 + Math.cos(timeSec * 0.7) * 0.8;
    }
    renderer.render(scene, camera);
  };

  const dispose = () => {
    clearTextGroup();
    sharedPlaneGeo.dispose();
    brushedNormal.dispose();
    envRt.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return {
    canvas: renderer.domElement,
    isSoftwareGl,
    updateLayer,
    setPose,
    resize,
    renderFrame,
    dispose,
  };
}
