import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildHologramBrainStructure,
  computeFocusCameraForNode,
  sculptBrainstemSample,
  sculptCerebellumSample,
  sculptCorticalSurfacePoint,
  type NeuralBrainGraph,
  type NeuralClusterId,
  type NeuralMemoryNode,
} from '../../features/memory/neuralBrainModel.ts';

interface NeuralBrainCanvasProps {
  graph: NeuralBrainGraph;
  selectedMemoryId: string | null;
  onSelectMemory: (memoryId: string | null) => void;
  activeClusterFilter: NeuralClusterId | 'ALL';
  matchingIds: Set<string>;
  searchActive: boolean;
  resetNonce: number;
  zoomCommand?: { type: 'in' | 'out'; nonce: number } | null;
  autoRotate?: boolean;
  showWireOverlay?: boolean;
  className?: string;
}

interface NodeVisualBundle {
  id: string;
  node: NeuralMemoryNode;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshPhysicalMaterial;
  haloSprite: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  hitMesh: THREE.Mesh;
  baseWorldRadius: number;
}

interface EdgeVisualBundle {
  fromId: string;
  toId: string;
  sameCluster: boolean;
  pulseOffset: number;
  curve: THREE.QuadraticBezierCurve3;
  line: THREE.Line;
  lineMat: THREE.LineBasicMaterial;
  sparkMesh: THREE.Mesh;
  sparkMat: THREE.MeshBasicMaterial;
}

interface AxonPulseBundle {
  curve: THREE.CatmullRomCurve3;
  phase: number;
  mesh: THREE.Mesh;
}

function normalizeAngleDelta(target: number, current: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      2,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildHemisphereGeometry(
  hemiSign: -1 | 1,
  widthSegs: number,
  heightSegs: number
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, widthSegs, heightSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const sulcus = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const sz = pos.getZ(i);
    const sample = sculptCorticalSurfacePoint(hemiSign, sx, sy, sz);
    pos.setXYZ(i, sample.x, sample.y, sample.z);
    colors[i * 3] = sample.r;
    colors[i * 3 + 1] = sample.g;
    colors[i * 3 + 2] = sample.b;
    sulcus[i] = sample.sulcus;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSulcus', new THREE.BufferAttribute(sulcus, 1));
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildCerebellumGeometry(
  hemiSign: -1 | 1,
  widthSegs: number,
  heightSegs: number
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, widthSegs, heightSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const sulcus = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const sample = sculptCerebellumSample(
      hemiSign,
      pos.getX(i),
      pos.getY(i),
      pos.getZ(i)
    );
    pos.setXYZ(i, sample.x, sample.y, sample.z);
    colors[i * 3] = sample.r;
    colors[i * 3 + 1] = sample.g;
    colors[i * 3 + 2] = sample.b;
    sulcus[i] = sample.sulcus;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSulcus', new THREE.BufferAttribute(sulcus, 1));
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildBrainstemGeometry(
  radialSegs = 28,
  heightSegs = 20
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1, 1, 1, radialSegs, heightSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // -0.5 -> +0.5
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, 0.5 - y)); // 0 = top midbrain -> 1 = lower medulla
    const rLen = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    const sample = sculptBrainstemSample(angle, t);
    const capScale = rLen < 0.001 ? 0 : 1;
    pos.setXYZ(
      i,
      sample.x * capScale,
      sample.y,
      rLen < 0.001 ? -0.12 - t * 0.14 : sample.z
    );
    colors[i * 3] = sample.r;
    colors[i * 3 + 1] = sample.g;
    colors[i * 3 + 2] = sample.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function createCorticalMaterial(timeUniform: { value: number }): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
    sheen: 0.75,
    sheenRoughness: 0.32,
    sheenColor: new THREE.Color('#67e8f9'),
    emissive: new THREE.Color('#0c1b3a'),
    emissiveIntensity: 0.26,
    transparent: true,
    opacity: 0.90,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aSulcus;
        varying float vSulcus;
        varying vec3 vBrainPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSulcus = aSulcus;
        vBrainPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying float vSulcus;
        varying vec3 vBrainPos;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 holoViewDir = normalize(vViewPosition);
        float holoRim = pow(1.0 - clamp(abs(dot(normalize(normal), holoViewDir)), 0.0, 1.0), 2.5);
        float pulseWave = 0.5 + 0.5 * sin(uTime * 1.9 + vBrainPos.z * 5.2 - vBrainPos.y * 3.4);
        float sulcusEnergy = pow(clamp(vSulcus, 0.0, 1.0), 1.45) * (0.28 + 0.48 * pulseWave);
        vec3 cyanGlow = vec3(0.13, 0.83, 0.95);
        vec3 violetGlow = vec3(0.68, 0.34, 0.97);
        vec3 spectrumRim = mix(cyanGlow, violetGlow, 0.5 + 0.5 * sin(vBrainPos.x * 2.4 + uTime * 0.6));
        totalEmissiveRadiance += spectrumRim * holoRim * 0.72;
        totalEmissiveRadiance += mix(cyanGlow, vec3(0.95, 0.32, 0.68), 0.5 + 0.5 * vBrainPos.x) * sulcusEnergy * 0.38;`
      );
  };

  mat.customProgramCacheKey = () => 'faiza-cortical-v1';
  return mat;
}

function createCosmosBackdropMaterial(timeUniform: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldDir;
      void main() {
        float yMix = smoothstep(-0.85, 0.95, vWorldDir.y);
        float xWave = 0.5 + 0.5 * sin(vWorldDir.x * 2.4 + vWorldDir.z * 1.8 + uTime * 0.12);
        vec3 deepVoid = vec3(0.014, 0.022, 0.055);
        vec3 midnightIndigo = vec3(0.039, 0.062, 0.156);
        vec3 cosmicViolet = vec3(0.088, 0.052, 0.195);
        vec3 nebulaCyan = vec3(0.024, 0.118, 0.192);
        vec3 col = mix(deepVoid, midnightIndigo, yMix);
        col = mix(col, mix(cosmicViolet, nebulaCyan, xWave), 0.32 * (1.0 - abs(vWorldDir.y)));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

function disposeObjectSubtree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (obj as THREE.Mesh | THREE.Line | THREE.Points | THREE.Sprite).material;
    if (Array.isArray(mat)) {
      for (const m of mat) m.dispose();
    } else if (mat) {
      mat.dispose();
    }
  });
}

export const NeuralBrainCanvas: React.FC<NeuralBrainCanvasProps> = ({
  graph,
  selectedMemoryId,
  onSelectMemory,
  activeClusterFilter,
  matchingIds,
  searchActive,
  resetNonce,
  zoomCommand,
  autoRotate = true,
  showWireOverlay = true,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelsHostRef = useRef<HTMLDivElement | null>(null);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  hoveredIdRef.current = hoveredId;

  const structure = useMemo(() => buildHologramBrainStructure(), []);

  const graphRef = useRef(graph);
  graphRef.current = graph;
  const selectedIdRef = useRef(selectedMemoryId);
  selectedIdRef.current = selectedMemoryId;
  const clusterFilterRef = useRef(activeClusterFilter);
  clusterFilterRef.current = activeClusterFilter;
  const matchingIdsRef = useRef(matchingIds);
  matchingIdsRef.current = matchingIds;
  const searchActiveRef = useRef(searchActive);
  searchActiveRef.current = searchActive;
  const onSelectRef = useRef(onSelectMemory);
  onSelectRef.current = onSelectMemory;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const showWireOverlayRef = useRef(showWireOverlay);
  showWireOverlayRef.current = showWireOverlay;

  const sizeRef = useRef({ width: 800, height: 540 });
  const cameraRef = useRef({
    yaw: -0.52,
    pitch: 0.14,
    zoom: 1,
    panX: 0,
    panY: 0,
    targetYaw: -0.52,
    targetPitch: 0.14,
    targetZoom: 1,
    targetPanX: 0,
    targetPanY: 0,
    velYaw: 0,
    velPitch: 0,
  });

  const dragStateRef = useRef<{
    active: boolean;
    mode: 'rotate' | 'pan';
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    movedDist: number;
    pinchDist: number | null;
    pinchMidX: number;
    pinchMidY: number;
  }>({
    active: false,
    mode: 'rotate',
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    movedDist: 0,
    pinchDist: null,
    pinchMidX: 0,
    pinchMidY: 0,
  });

  // Dynamic Three.js scene graph refs so graph updates rebuild only nodes/edges without recreating WebGL context
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const nodeBundlesRef = useRef<NodeVisualBundle[]>([]);
  const edgeBundlesRef = useRef<EdgeVisualBundle[]>([]);
  const raycastTargetsRef = useRef<THREE.Mesh[]>([]);
  const sharedTexturesRef = useRef<{ glowTex: THREE.CanvasTexture | null }>({ glowTex: null });
  const sharedGeosRef = useRef<{
    nodeSphere: THREE.SphereGeometry | null;
    nodeRing: THREE.TorusGeometry | null;
    hitSphere: THREE.SphereGeometry | null;
    sparkSphere: THREE.SphereGeometry | null;
  }>({
    nodeSphere: null,
    nodeRing: null,
    hitSphere: null,
    sparkSphere: null,
  });

  useEffect(() => {
    const cam = cameraRef.current;
    if (!selectedMemoryId) {
      cam.targetZoom = 1;
      cam.targetPanX = 0;
      cam.targetPanY = 0;
      return;
    }
    const targetNode = graph.nodeMap[selectedMemoryId];
    if (!targetNode) return;
    const pose = computeFocusCameraForNode(targetNode, sizeRef.current.width);
    cam.targetYaw = normalizeAngleDelta(pose.yaw, cam.yaw);
    cam.targetPitch = pose.pitch;
    cam.targetZoom = pose.zoom;
    cam.targetPanX = pose.panX;
    cam.targetPanY = pose.panY;
    cam.velYaw = 0;
    cam.velPitch = 0;
  }, [graph.nodeMap, selectedMemoryId]);

  useEffect(() => {
    if (resetNonce === 0) return;
    const cam = cameraRef.current;
    cam.targetYaw = normalizeAngleDelta(-0.52, cam.yaw);
    cam.targetPitch = 0.14;
    cam.targetZoom = 1;
    cam.targetPanX = 0;
    cam.targetPanY = 0;
    cam.velYaw = 0;
    cam.velPitch = 0;
  }, [resetNonce]);

  useEffect(() => {
    if (!zoomCommand) return;
    const cam = cameraRef.current;
    const factor = zoomCommand.type === 'in' ? 1.24 : 1 / 1.24;
    cam.targetZoom = Math.max(0.62, Math.min(2.75, cam.targetZoom * factor));
  }, [zoomCommand]);

  // Rebuild dynamic real-DB memory nodes and synaptic edges whenever `graph` changes
  const rebuildGraphMeshes = () => {
    const dynGroup = dynamicGroupRef.current;
    const glowTex = sharedTexturesRef.current.glowTex;
    const geos = sharedGeosRef.current;
    if (!dynGroup || !glowTex || !geos.nodeSphere || !geos.nodeRing || !geos.hitSphere || !geos.sparkSphere) {
      return;
    }

    // Dispose old dynamic node/edge materials & line/curve geometries (keep shared node/ring geometries)
    for (const bundle of nodeBundlesRef.current) {
      bundle.coreMat.dispose();
      bundle.haloMat.dispose();
      bundle.ringMat.dispose();
      (bundle.hitMesh.material as THREE.Material).dispose();
    }
    for (const edge of edgeBundlesRef.current) {
      edge.line.geometry.dispose();
      edge.lineMat.dispose();
      edge.sparkMat.dispose();
    }
    dynGroup.clear();
    nodeBundlesRef.current = [];
    edgeBundlesRef.current = [];
    raycastTargetsRef.current = [];

    const currentGraph = graphRef.current;

    // 1. Synaptic Pathways between real memories
    for (const edge of currentGraph.edges) {
      const a = currentGraph.nodeMap[edge.fromId];
      const b = currentGraph.nodeMap[edge.toId];
      if (!a || !b) continue;

      const pA = new THREE.Vector3(a.x, a.y, a.z);
      const pB = new THREE.Vector3(b.x, b.y, b.z);
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      // Bow pathway slightly inward/outward around limbic center
      mid.multiplyScalar(0.84);

      const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
      const pts = curve.getPoints(20);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);

      const colA = new THREE.Color(a.cluster.color);
      const colB = new THREE.Color(b.cluster.color);
      const vColors = new Float32Array(pts.length * 3);
      const tempCol = new THREE.Color();
      for (let i = 0; i < pts.length; i++) {
        tempCol.copy(colA).lerp(colB, i / (pts.length - 1));
        vColors[i * 3] = tempCol.r;
        vColors[i * 3 + 1] = tempCol.g;
        vColors[i * 3 + 2] = tempCol.b;
      }
      lineGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));

      const lineMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: edge.sameCluster ? 0.56 : 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      dynGroup.add(line);

      const sparkMat = new THREE.MeshBasicMaterial({
        color: colA.clone().lerp(colB, 0.5),
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sparkMesh = new THREE.Mesh(geos.sparkSphere, sparkMat);
      sparkMesh.scale.setScalar(0.011);
      dynGroup.add(sparkMesh);

      edgeBundlesRef.current.push({
        fromId: edge.fromId,
        toId: edge.toId,
        sameCluster: edge.sameCluster,
        pulseOffset: edge.pulseOffset,
        curve,
        line,
        lineMat,
        sparkMesh,
        sparkMat,
      });
    }

    // 2. Real Memory Nodes (1-to-1 with PostgreSQL MemoryItem records)
    for (const node of currentGraph.nodes) {
      const group = new THREE.Group();
      group.position.set(node.x, node.y, node.z);

      const baseWorldRadius = 0.022 + (node.radius - 5.2) * 0.0042;
      const nodeCol = new THREE.Color(node.cluster.color);

      const coreMat = new THREE.MeshPhysicalMaterial({
        color: nodeCol,
        emissive: nodeCol,
        emissiveIntensity: 0.95,
        roughness: 0.14,
        metalness: 0.15,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.96,
      });
      const coreMesh = new THREE.Mesh(geos.nodeSphere, coreMat);
      coreMesh.scale.setScalar(baseWorldRadius);
      group.add(coreMesh);

      const haloMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: nodeCol,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.scale.setScalar(baseWorldRadius * 4.4);
      group.add(haloSprite);

      const ringMat = new THREE.MeshBasicMaterial({
        color: node.memory.isPinned ? 0xffffff : nodeCol,
        transparent: true,
        opacity: node.memory.isPinned ? 0.75 : 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(geos.nodeRing, ringMat);
      ringMesh.scale.setScalar(baseWorldRadius * 1.68);
      group.add(ringMesh);

      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(geos.hitSphere, hitMat);
      hitMesh.scale.setScalar(Math.max(0.068, baseWorldRadius * 2.7));
      hitMesh.userData.memoryId = node.id;
      group.add(hitMesh);

      dynGroup.add(group);
      raycastTargetsRef.current.push(hitMesh);
      nodeBundlesRef.current.push({
        id: node.id,
        node,
        group,
        coreMesh,
        coreMat,
        haloSprite,
        haloMat,
        ringMesh,
        ringMat,
        hitMesh,
        baseWorldRadius,
      });
    }
  };

  useEffect(() => {
    rebuildGraphMeshes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL 3D acceleration is unavailable in this browser environment.');
      return;
    }

    const gl = renderer.getContext();
    let isSoftwareGl = false;
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);
    } catch {
      isSoftwareGl = false;
    }

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
    camera.position.set(0, 0, 3.55);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const uTime = { value: 0 };

    // Cosmos Sky Dome
    const skyGeo = new THREE.SphereGeometry(28, 28, 20);
    const skyMat = createCosmosBackdropMaterial(uTime);
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // 3-Point + Bioluminescent Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.35);
    keyLight.position.set(3.2, 4.4, 4.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xa855f7, 1.35);
    fillLight.position.set(-4.2, 1.2, 2.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.95);
    rimLight.position.set(0.4, 3.2, -4.4);
    scene.add(rimLight);

    const coreCyanLight = new THREE.PointLight(0x22d3ee, 2.2, 5.5, 1.6);
    coreCyanLight.position.set(0, 0.08, 0.15);
    scene.add(coreCyanLight);

    const accentRoseLight = new THREE.PointLight(0xec4899, 1.9, 6.0, 1.6);
    accentRoseLight.position.set(0.9, -0.5, -0.5);
    scene.add(accentRoseLight);

    // Two-level Camera Pivot matching projectPoint3D transforms cleanly
    const pitchPivot = new THREE.Group();
    const yawPivot = new THREE.Group();
    pitchPivot.add(yawPivot);
    scene.add(pitchPivot);

    // Shared Glow Texture & Node Geometries
    const glowTex = createRadialGlowTexture();
    sharedTexturesRef.current.glowTex = glowTex;
    sharedGeosRef.current = {
      nodeSphere: new THREE.SphereGeometry(1, 20, 16),
      nodeRing: new THREE.TorusGeometry(1, 0.08, 10, 32),
      hitSphere: new THREE.SphereGeometry(1, 10, 8),
      sparkSphere: new THREE.SphereGeometry(1, 10, 8),
    };

    // Anatomical 3D Brain Group
    const brainAnatomyGroup = new THREE.Group();
    yawPivot.add(brainAnatomyGroup);

    const widthSegs = isSoftwareGl ? 48 : 72;
    const heightSegs = isSoftwareGl ? 36 : 54;
    const corticalMat = createCorticalMaterial(uTime);

    const leftHemiGeo = buildHemisphereGeometry(-1, widthSegs, heightSegs);
    const rightHemiGeo = buildHemisphereGeometry(1, widthSegs, heightSegs);
    const leftHemiMesh = new THREE.Mesh(leftHemiGeo, corticalMat);
    const rightHemiMesh = new THREE.Mesh(rightHemiGeo, corticalMat);
    leftHemiMesh.renderOrder = 2;
    rightHemiMesh.renderOrder = 2;
    brainAnatomyGroup.add(leftHemiMesh, rightHemiMesh);

    // Ribbed Cerebellum Pair
    const cerebellumMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.58,
      clearcoatRoughness: 0.24,
      emissive: new THREE.Color('#2e1065'),
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.92,
    });
    const leftCerebGeo = buildCerebellumGeometry(-1, isSoftwareGl ? 28 : 42, isSoftwareGl ? 22 : 32);
    const rightCerebGeo = buildCerebellumGeometry(1, isSoftwareGl ? 28 : 42, isSoftwareGl ? 22 : 32);
    const leftCerebMesh = new THREE.Mesh(leftCerebGeo, cerebellumMat);
    const rightCerebMesh = new THREE.Mesh(rightCerebGeo, cerebellumMat);
    brainAnatomyGroup.add(leftCerebMesh, rightCerebMesh);

    // Sculpted Pons & Medulla Brainstem
    const brainstemMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.12,
      clearcoat: 0.72,
      emissive: new THREE.Color('#083344'),
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.92,
    });
    const brainstemGeo = buildBrainstemGeometry(isSoftwareGl ? 22 : 32, 22);
    const brainstemMesh = new THREE.Mesh(brainstemGeo, brainstemMat);
    brainAnatomyGroup.add(brainstemMesh);

    // Delicate Surface Holographic Contour Overlay (toggleable)
    const wireOverlayGroup = new THREE.Group();
    for (const ribbon of structure.ribbons) {
      if (ribbon.kind === 'axon') continue;
      const pts = ribbon.points.map(
        (p) => new THREE.Vector3(p.x * 1.012, p.y * 1.012, p.z * 1.012)
      );
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(ribbon.color),
        transparent: true,
        opacity: ribbon.kind === 'cortex' ? 0.22 : 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      wireOverlayGroup.add(new THREE.Line(geo, mat));
    }
    brainAnatomyGroup.add(wireOverlayGroup);

    // Internal Corpus Callosum & Thalamocortical Axon Pathways + Traveling Impulses
    const axonGroup = new THREE.Group();
    const axonPulses: AxonPulseBundle[] = [];
    const axonPulseGeo = new THREE.SphereGeometry(0.011, 8, 8);
    for (const ribbon of structure.ribbons) {
      if (ribbon.kind !== 'axon') continue;
      const pts = ribbon.points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.0055, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(ribbon.color),
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      axonGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

      const pulseMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pulseMesh = new THREE.Mesh(axonPulseGeo, pulseMat);
      axonGroup.add(pulseMesh);
      axonPulses.push({ curve, phase: ribbon.phase, mesh: pulseMesh });
    }
    brainAnatomyGroup.add(axonGroup);

    // Holographic Emitter Pedestal Rings below Brainstem
    const emitterGroup = new THREE.Group();
    emitterGroup.position.set(0, -0.96, -0.14);
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.007, 8, 72),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring1.rotation.x = Math.PI / 2;

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.94, 0.0055, 8, 84),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring2.rotation.x = Math.PI / 2;

    const ringDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.3),
      new THREE.MeshBasicMaterial({
        map: glowTex,
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ringDisc.rotation.x = Math.PI / 2;
    emitterGroup.add(ring1, ring2, ringDisc);
    yawPivot.add(emitterGroup);

    // Cosmic Ambient Stardust Particles
    const starCount = isSoftwareGl ? 140 : 280;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starPalette = [
      new THREE.Color('#22d3ee'),
      new THREE.Color('#a855f7'),
      new THREE.Color('#3b82f6'),
      new THREE.Color('#ec4899'),
      new THREE.Color('#10b981'),
    ];
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 2.39996) % (Math.PI * 2));
      const phi = Math.acos(1 - 2 * ((i + 0.5) / starCount));
      const rad = 1.45 + ((i * 17) % 100) * 0.025;
      starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = rad * Math.cos(phi) * 0.78;
      starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
      const c = starPalette[i % starPalette.length];
      starCol[i * 3] = c.r;
      starCol[i * 3 + 1] = c.g;
      starCol[i * 3 + 2] = c.b;
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starsGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starsMat = new THREE.PointsMaterial({
      size: 0.036,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starsGeo, starsMat);
    yawPivot.add(starPoints);

    // Dynamic Memory Nodes & Synaptic Pathways Group
    const dynamicGroup = new THREE.Group();
    yawPivot.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;
    rebuildGraphMeshes();

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion =
      Boolean(motionQuery?.matches) ||
      document.documentElement.getAttribute('data-reduced-motion') === 'true';

    const handleMotionChange = () => {
      reducedMotion =
        Boolean(motionQuery?.matches) ||
        document.documentElement.getAttribute('data-reduced-motion') === 'true';
    };
    motionQuery?.addEventListener?.('change', handleMotionChange);

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(280, Math.round(rect.height));
      sizeRef.current = { width: w, height: h };
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    // Raycasting & Pointer/Touch Controls
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const getLocalCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top, width: rect.width, height: rect.height };
    };

    const pickMemoryNode = (clientX: number, clientY: number): string | null => {
      const { x, y, width, height } = getLocalCoords(clientX, clientY);
      if (width <= 0 || height <= 0) return null;
      pointerNdc.x = (x / width) * 2 - 1;
      pointerNdc.y = -(y / height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargetsRef.current, false);
      if (hits.length === 0) return null;
      const memId = hits[0].object.userData.memoryId;
      return typeof memId === 'string' ? memId : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      canvas.setPointerCapture?.(e.pointerId);
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      const isPan = e.button === 2 || e.shiftKey;
      dragStateRef.current = {
        active: true,
        mode: isPan ? 'pan' : 'rotate',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        movedDist: 0,
        pinchDist: null,
        pinchMidX: 0,
        pinchMidY: 0,
      };
      cameraRef.current.velYaw = 0;
      cameraRef.current.velPitch = 0;
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      const drag = dragStateRef.current;
      const cam = cameraRef.current;

      if (drag.active) {
        const dx = x - drag.lastX;
        const dy = y - drag.lastY;
        drag.movedDist += Math.hypot(dx, dy);
        drag.lastX = x;
        drag.lastY = y;

        if (drag.mode === 'pan') {
          cam.targetPanX = Math.max(-320, Math.min(320, cam.targetPanX + dx));
          cam.targetPanY = Math.max(-240, Math.min(240, cam.targetPanY + dy));
        } else {
          const rotDeltaY = dx * 0.0065;
          const rotDeltaX = dy * 0.0055;
          cam.targetYaw += rotDeltaY;
          cam.targetPitch = Math.max(-1.15, Math.min(1.15, cam.targetPitch + rotDeltaX));
          cam.velYaw = rotDeltaY * 0.45;
          cam.velPitch = rotDeltaX * 0.45;
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 35) return;
      lastHoverCheck = now;
      const nextHover = pickMemoryNode(e.clientX, e.clientY);
      if (nextHover !== hoveredIdRef.current) {
        setHoveredId(nextHover);
      }
      canvas.style.cursor = nextHover ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const drag = dragStateRef.current;
      if (!drag.active) return;
      drag.active = false;
      canvas.releasePointerCapture?.(e.pointerId);

      if (drag.movedDist < 7) {
        const picked = pickMemoryNode(e.clientX, e.clientY);
        onSelectRef.current(picked);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cam = cameraRef.current;
      const zoomFactor = e.deltaY < 0 ? 1.09 : 0.92;
      cam.targetZoom = Math.max(0.62, Math.min(2.75, cam.targetZoom * zoomFactor));
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        const { x, y } = getLocalCoords(t.clientX, t.clientY);
        dragStateRef.current = {
          active: true,
          mode: 'rotate',
          startX: t.clientX,
          startY: t.clientY,
          lastX: x,
          lastY: y,
          movedDist: 0,
          pinchDist: null,
          pinchMidX: 0,
          pinchMidY: 0,
        };
        cameraRef.current.velYaw = 0;
        cameraRef.current.velPitch = 0;
      } else if (e.touches.length >= 2) {
        const a = e.touches[0];
        const b = e.touches[1];
        const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
        const midX = (a.clientX + b.clientX) / 2;
        const midY = (a.clientY + b.clientY) / 2;
        dragStateRef.current.active = true;
        dragStateRef.current.movedDist = 20;
        dragStateRef.current.pinchDist = dist;
        dragStateRef.current.pinchMidX = midX;
        dragStateRef.current.pinchMidY = midY;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!dragStateRef.current.active) return;
      e.preventDefault();
      const cam = cameraRef.current;
      const drag = dragStateRef.current;

      if (e.touches.length === 1 && drag.pinchDist === null) {
        const t = e.touches[0];
        const { x, y } = getLocalCoords(t.clientX, t.clientY);
        const dx = x - drag.lastX;
        const dy = y - drag.lastY;
        drag.movedDist += Math.hypot(dx, dy);
        drag.lastX = x;
        drag.lastY = y;

        const rotDeltaY = dx * 0.0075;
        const rotDeltaX = dy * 0.0065;
        cam.targetYaw += rotDeltaY;
        cam.targetPitch = Math.max(-1.15, Math.min(1.15, cam.targetPitch + rotDeltaX));
        cam.velYaw = rotDeltaY * 0.4;
        cam.velPitch = rotDeltaX * 0.4;
      } else if (e.touches.length >= 2) {
        const a = e.touches[0];
        const b = e.touches[1];
        const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
        const midX = (a.clientX + b.clientX) / 2;
        const midY = (a.clientY + b.clientY) / 2;

        if (drag.pinchDist && drag.pinchDist > 10) {
          const ratio = dist / drag.pinchDist;
          cam.targetZoom = Math.max(0.62, Math.min(2.75, cam.targetZoom * ratio));
          cam.targetPanX = Math.max(-320, Math.min(320, cam.targetPanX + (midX - drag.pinchMidX)));
          cam.targetPanY = Math.max(-240, Math.min(240, cam.targetPanY + (midY - drag.pinchMidY)));
        }
        drag.pinchDist = dist;
        drag.pinchMidX = midX;
        drag.pinchMidY = midY;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      const drag = dragStateRef.current;
      if (e.touches.length === 0) {
        if (drag.active && drag.movedDist < 10 && drag.pinchDist === null) {
          const picked = pickMemoryNode(drag.startX, drag.startY);
          onSelectRef.current(picked);
        }
        drag.active = false;
        drag.pinchDist = null;
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        const { x, y } = getLocalCoords(t.clientX, t.clientY);
        drag.lastX = x;
        drag.lastY = y;
        drag.pinchDist = null;
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: true });

    // Pooled Label Elements inside labelsHostRef (zero React state churn during animation)
    const labelPool: HTMLDivElement[] = [];
    const maxLabels = 14;
    const labelsHost = labelsHostRef.current;
    if (labelsHost) {
      labelsHost.innerHTML = '';
      for (let i = 0; i < maxLabels; i++) {
        const el = document.createElement('div');
        el.className =
          'pointer-events-none absolute top-0 left-0 px-2.5 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap transition-opacity duration-150';
        el.style.display = 'none';
        el.style.backgroundColor = 'rgba(7, 13, 32, 0.92)';
        labelsHost.appendChild(el);
        labelPool.push(el);
      }
    }

    // Pre-allocated scratch vectors for 60fps loop
    const projVec = new THREE.Vector3();
    const camPosVec = new THREE.Vector3();
    const clock = new THREE.Clock();
    let rafId = 0;
    let frameIndex = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden) return;
      frameIndex += 1;
      if (isSoftwareGl && frameIndex % 2 === 1) return;

      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      uTime.value = reducedMotion ? 0 : elapsed;

      const cam = cameraRef.current;
      const drag = dragStateRef.current;
      const { width, height } = sizeRef.current;

      if (!drag.active) {
        if (Math.abs(cam.velYaw) > 0.0001 || Math.abs(cam.velPitch) > 0.0001) {
          cam.targetYaw += cam.velYaw;
          cam.targetPitch = Math.max(-1.15, Math.min(1.15, cam.targetPitch + cam.velPitch));
          cam.velYaw *= 0.91;
          cam.velPitch *= 0.91;
        } else if (!selectedIdRef.current && autoRotateRef.current && !reducedMotion) {
          cam.targetYaw += delta * 0.22;
        }
      }

      const lerpFactor = reducedMotion ? 0.35 : 0.11;
      cam.yaw += (cam.targetYaw - cam.yaw) * lerpFactor;
      cam.pitch += (cam.targetPitch - cam.pitch) * lerpFactor;
      cam.zoom += (cam.targetZoom - cam.zoom) * lerpFactor;
      cam.panX += (cam.targetPanX - cam.panX) * lerpFactor;
      cam.panY += (cam.targetPanY - cam.panY) * lerpFactor;

      yawPivot.rotation.y = cam.yaw;
      pitchPivot.rotation.x = cam.pitch;

      const baseUnit = Math.min(width, height);
      const panWorldScale = 1 / (baseUnit * 0.37 * cam.zoom);
      const panWX = cam.panX * panWorldScale;
      const panWY = cam.panY * panWorldScale;
      camera.position.set(-panWX, panWY, 3.55 / cam.zoom);
      camera.lookAt(-panWX, panWY, 0);

      // Subtle living cortical breath & emitter rotation
      if (!reducedMotion) {
        const breathe = 1 + Math.sin(elapsed * 1.4) * 0.008;
        brainAnatomyGroup.scale.setScalar(breathe);
        ring1.rotation.z = elapsed * 0.32;
        ring2.rotation.z = -elapsed * 0.24;
        starPoints.rotation.y = elapsed * 0.04;
        coreCyanLight.intensity = 1.9 + Math.sin(elapsed * 2.1) * 0.45;
      }

      wireOverlayGroup.visible = showWireOverlayRef.current;

      // Animate internal Corpus Callosum pulses
      for (let i = 0; i < axonPulses.length; i++) {
        const ap = axonPulses[i];
        const t = reducedMotion ? 0.5 : (elapsed * 0.32 + ap.phase / (Math.PI * 2)) % 1;
        ap.curve.getPoint(t, projVec);
        ap.mesh.position.copy(projVec);
      }

      // Update real Memory Node states & Synaptic Pathways
      const currentGraph = graphRef.current;
      const selectedId = selectedIdRef.current;
      const activeCluster = clusterFilterRef.current;
      const matches = matchingIdsRef.current;
      const isSearching = searchActiveRef.current;
      const hovered = hoveredIdRef.current;
      const selectedNeighbors = new Set<string>(
        selectedId ? currentGraph.neighborsById[selectedId] || [] : []
      );

      for (const edge of edgeBundlesRef.current) {
        const aNode = currentGraph.nodeMap[edge.fromId];
        const bNode = currentGraph.nodeMap[edge.toId];
        const touchesSelected =
          selectedId !== null && (edge.fromId === selectedId || edge.toId === selectedId);
        const catOk =
          activeCluster === 'ALL' ||
          (aNode?.clusterId === activeCluster && bNode?.clusterId === activeCluster);
        const matchOk = !isSearching || matches.has(edge.fromId) || matches.has(edge.toId);

        let opacity = edge.sameCluster ? 0.52 : 0.34;
        let showSpark = !reducedMotion && catOk && matchOk && !selectedId;

        if (selectedId) {
          if (touchesSelected) {
            opacity = 0.95;
            showSpark = !reducedMotion;
          } else {
            opacity = 0.06;
            showSpark = false;
          }
        } else if (!catOk || !matchOk) {
          opacity = 0.05;
        } else if (isSearching && matches.has(edge.fromId) && matches.has(edge.toId)) {
          opacity = 0.88;
        }

        edge.lineMat.opacity = opacity;
        edge.sparkMesh.visible = showSpark;
        if (showSpark) {
          const speed = touchesSelected ? 0.65 : 0.25;
          const u = (elapsed * speed + edge.pulseOffset) % 1;
          edge.curve.getPoint(u, projVec);
          edge.sparkMesh.position.copy(projVec);
          edge.sparkMesh.scale.setScalar(touchesSelected ? 0.016 : 0.01);
        }
      }

      // Update nodes & prepare projected labels
      let labelSlot = 0;
      camera.getWorldPosition(camPosVec);

      for (const bundle of nodeBundlesRef.current) {
        const { node } = bundle;
        const isSelected = node.id === selectedId;
        const isNeighbor = selectedNeighbors.has(node.id);
        const isHovered = node.id === hovered;
        const isSearchMatch = isSearching && matches.has(node.id);
        const matchesFilter = activeCluster === 'ALL' || node.clusterId === activeCluster;

        const dimmed =
          (!matchesFilter && !isSelected) ||
          (isSearching && !isSearchMatch && !isSelected) ||
          (selectedId !== null && !isSelected && !isNeighbor);

        const pulse = reducedMotion ? 0 : Math.sin(elapsed * 2.6 + node.phase) * 0.1;
        const mult = isSelected ? 1.62 : isHovered || isSearchMatch ? 1.35 : 1 + pulse;

        bundle.coreMesh.scale.setScalar(bundle.baseWorldRadius * mult);
        bundle.coreMat.opacity = dimmed ? 0.2 : 0.98;
        bundle.coreMat.emissiveIntensity = isSelected ? 1.85 : isHovered ? 1.45 : dimmed ? 0.2 : 0.95;

        bundle.haloSprite.scale.setScalar(
          bundle.baseWorldRadius * mult * (isSelected ? 5.6 : isSearchMatch ? 4.8 : 4.2)
        );
        bundle.haloMat.opacity = dimmed ? 0.08 : isSelected ? 0.95 : 0.68;

        const showRing =
          isSelected || isSearchMatch || isNeighbor || isHovered || node.memory.isPinned;
        bundle.ringMesh.visible = showRing;
        if (showRing) {
          bundle.ringMesh.lookAt(camPosVec);
          bundle.ringMesh.scale.setScalar(
            bundle.baseWorldRadius * mult * (isSelected ? 1.85 : 1.55)
          );
          bundle.ringMat.opacity = dimmed ? 0.14 : isSelected ? 0.95 : 0.78;
          bundle.ringMat.color.set(
            isSelected ? '#ffffff' : isSearchMatch ? '#22d3ee' : node.cluster.color
          );
        }

        const shouldShowLabel =
          labelSlot < maxLabels &&
          (isSelected ||
            isHovered ||
            isSearchMatch ||
            (!dimmed && (cam.zoom >= 1.32 || node.memory.isPinned)));

        if (shouldShowLabel && labelsHost) {
          bundle.group.getWorldPosition(projVec);
          projVec.project(camera);
          if (projVec.z >= -1 && projVec.z <= 1) {
            const sx = ((projVec.x + 1) * 0.5) * width;
            const sy = ((-projVec.y + 1) * 0.5) * height;
            if (sx > 16 && sx < width - 80 && sy > 18 && sy < height - 18) {
              const el = labelPool[labelSlot++];
              const text =
                node.memory.title.length > 26
                  ? `${node.memory.title.slice(0, 25)}…`
                  : node.memory.title;
              el.textContent = text;
              el.style.display = 'block';
              el.style.color = isSelected ? '#ffffff' : '#e2e8f0';
              el.style.borderColor = isSelected ? '#ffffff' : node.cluster.color;
              el.style.transform = `translate3d(${Math.round(sx + 14)}px, ${Math.round(sy - 11)}px, 0)`;
            }
          }
        }
      }

      for (let i = labelSlot; i < labelPool.length; i++) {
        labelPool[i].style.display = 'none';
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      motionQuery?.removeEventListener?.('change', handleMotionChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);

      dynamicGroupRef.current = null;
      nodeBundlesRef.current = [];
      edgeBundlesRef.current = [];
      raycastTargetsRef.current = [];

      disposeObjectSubtree(scene);
      sharedGeosRef.current.nodeSphere?.dispose();
      sharedGeosRef.current.nodeRing?.dispose();
      sharedGeosRef.current.hitSphere?.dispose();
      sharedGeosRef.current.sparkSphere?.dispose();
      sharedTexturesRef.current.glowTex?.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [structure]);

  const hoveredNode = hoveredId ? graph.nodeMap[hoveredId] : null;

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full select-none overflow-hidden ${className}`}
    >
      <canvas
        ref={canvasRef}
        aria-label="FAIZA Neural Memory Brain Visualization"
        className="block w-full h-full touch-none"
      />

      {/* Crisp pooled 3D-projected label layer (no backdrop-blur over WebGL) */}
      <div
        ref={labelsHostRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden z-10"
      />

      {webglError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-[#050916]/95 text-center">
          <div className="max-w-sm space-y-2">
            <p className="font-display text-sm font-semibold text-white">
              3D Cortex Unavailable
            </p>
            <p className="text-xs text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {hoveredNode && hoveredNode.id !== selectedMemoryId && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-3 sm:left-4 z-10 max-w-xs rounded-lg border bg-[#070E22]/[0.94] px-3 py-2 text-xs text-slate-100 shadow-lg"
          style={{ borderColor: hoveredNode.cluster.color }}
        >
          <p className="font-semibold truncate">{hoveredNode.memory.title}</p>
          <p className="text-[11px] mt-0.5 font-mono" style={{ color: hoveredNode.cluster.color }}>
            {hoveredNode.cluster.label} · Importance {hoveredNode.memory.importance}/5
          </p>
        </div>
      )}
    </div>
  );
};
