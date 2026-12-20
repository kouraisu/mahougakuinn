import * as THREE from 'three';
import type { EnemyArchetype, NpcVariant } from './types';
import type { ProceduralTextureSet } from './textures';

export function createSkyDome(
  topHex: number,
  midHex: number,
  horizonHex: number,
): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      midColor: { value: new THREE.Color(midHex) },
      horizonColor: { value: new THREE.Color(horizonHex) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t1 = smoothstep(-0.08, 0.28, h);
        float t2 = smoothstep(0.22, 0.82, h);
        vec3 col = mix(horizonColor, midColor, t1);
        col = mix(col, topColor, t2);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(118, 24, 16), mat);
}

export interface ProgressiveMagicCircleRig {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  midStar: THREE.Mesh;
  runeDisc: THREE.Mesh;
  nodesGroup: THREE.Group;
  pillar: THREE.Mesh;
  setProgress: (ratio: number, colorHex: number, elapsed: number, completionFlash: number) => void;
}

export function createProgressiveMagicCircle(
  runeTex: THREE.CanvasTexture,
): ProgressiveMagicCircleRig {
  const group = new THREE.Group();

  // Outer golden inscription ring (appears first)
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(2.3, 2.52, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.08;
  group.add(outerRing);

  // Mid rotating hexagram / rune disc (builds at step 2)
  const runeDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 4.8),
    new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0xffd27a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  runeDisc.rotation.x = -Math.PI / 2;
  runeDisc.position.y = 0.12;
  group.add(runeDisc);

  // Inner floating star ring rising slightly above ground
  const midStar = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.045, 8, 6),
    new THREE.MeshBasicMaterial({
      color: 0xffe49c,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  midStar.rotation.x = Math.PI / 2;
  midStar.position.y = 0.25;
  group.add(midStar);

  // 6 orbiting rune crystal nodes
  const nodesGroup = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const node = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({
        color: 0xfff0c2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    node.position.set(Math.cos(a) * 2.2, 0.55, Math.sin(a) * 2.2);
    nodesGroup.add(node);
  }
  group.add(nodesGroup);

  // Vertical cast beam pillar (flashes when chant completes!)
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.85, 11.0, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffdd88,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  pillar.position.y = 5.5;
  group.add(pillar);

  const setProgress = (
    ratio: number,
    colorHex: number,
    elapsed: number,
    completionFlash: number,
  ) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    const vis = clamped > 0.01 || completionFlash > 0.01;
    group.visible = vis;
    if (!vis) return;

    const rMat = outerRing.material as THREE.MeshBasicMaterial;
    rMat.color.setHex(colorHex);
    rMat.opacity = Math.min(0.95, clamped * 1.4 + completionFlash * 0.6);
    outerRing.scale.setScalar(0.75 + clamped * 0.35 + completionFlash * 0.3);

    const dMat = runeDisc.material as THREE.MeshBasicMaterial;
    dMat.color.setHex(colorHex);
    dMat.opacity = Math.min(0.92, Math.max(0, (clamped - 0.12) * 1.15) + completionFlash * 0.7);
    runeDisc.rotation.z = elapsed * (0.35 + clamped * 1.6);
    runeDisc.scale.setScalar(0.65 + clamped * 0.45 + completionFlash * 0.38);

    const sMat = midStar.material as THREE.MeshBasicMaterial;
    sMat.color.setHex(colorHex);
    sMat.opacity = Math.min(0.95, Math.max(0, (clamped - 0.32) * 1.35) + completionFlash * 0.6);
    midStar.rotation.z = -elapsed * (0.7 + clamped * 2.2);
    midStar.position.y = 0.25 + clamped * 0.95 + Math.sin(elapsed * 4) * 0.08;

    nodesGroup.rotation.y = elapsed * (0.8 + clamped * 2.0);
    const activeNodes = Math.ceil(clamped * 6);
    nodesGroup.children.forEach((child, idx) => {
      const m = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.color.setHex(colorHex);
      m.opacity = idx < activeNodes ? 0.9 : Math.min(0.25, clamped * 0.25);
      child.position.y = 0.4 + Math.sin(elapsed * 4.5 + idx) * 0.14 + clamped * 0.85;
    });

    const pMat = pillar.material as THREE.MeshBasicMaterial;
    pMat.color.setHex(colorHex);
    pMat.opacity = completionFlash * 0.48;
    pillar.scale.set(1 + (1 - completionFlash) * 0.35, 1, 1 + (1 - completionFlash) * 0.35);
  };

  return { group, outerRing, midStar, runeDisc, nodesGroup, pillar, setProgress };
}

export function createAcademyBanner(colorHex = 0x8d2d34): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b332d, metalness: 0.72, roughness: 0.38 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4aa4c, metalness: 0.88, roughness: 0.24 });
  const clothMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.86, side: THREE.DoubleSide });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 4.4, 8), poleMat);
  pole.position.y = 2.2;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 8), goldMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.6, 4.0, 0);
  g.add(arm);

  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldMat);
  finial.position.y = 4.5;
  g.add(finial);

  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.35), clothMat);
  cloth.position.set(0.6, 2.8, 0.04);
  g.add(cloth);

  const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.24, 6), goldMat);
  emblem.position.set(0.6, 3.0, 0.06);
  g.add(emblem);

  return g;
}

export function createBrazier(flameHex = 0xff9a38): { group: THREE.Group; flame: THREE.Mesh } {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: 0.8, roughness: 0.42 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xa87c3a, metalness: 0.78, roughness: 0.34 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.75, 8), ironMat);
  base.position.y = 0.375;
  group.add(base);

  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.34, 0.45, 8),
    bronzeMat,
  );
  bowl.position.y = 0.96;
  group.add(bowl);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.85, 8),
    new THREE.MeshBasicMaterial({ color: flameHex }),
  );
  flame.position.y = 1.52;
  group.add(flame);

  return { group, flame };
}

export function createContactShadow(
  shadowTex: THREE.CanvasTexture,
  radius: number,
  opacity = 0.42,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.018;
  return mesh;
}

export interface WizardRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  wandOrb: THREE.Mesh;
  shieldDome: THREE.Mesh;
  scarf: THREE.Mesh;
}

function addCharacterFaceAndHair(
  parent: THREE.Group,
  headY: number,
  hairHex: number,
  eyeHex: number,
  frontDir: -1 | 1,
  options?: { hasGlasses?: boolean; braidSide?: number; twinBraids?: boolean },
) {
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4d6bc, roughness: 0.62 });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xe89c8a,
    roughness: 0.8,
    transparent: true,
    opacity: 0.48,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.78 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.35 });
  const irisMat = new THREE.MeshStandardMaterial({ color: eyeHex, roughness: 0.25 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.85 });

  // Head slightly sculpted oval
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 16), skinMat);
  head.position.y = headY;
  head.scale.set(1.0, 0.96, 0.98);
  head.castShadow = true;
  parent.add(head);

  // Subtle rounded nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
  nose.position.set(0, headY - 0.02, frontDir * 0.205);
  parent.add(nose);

  // Expressive eyes with sclera, iris, catchlight dot & brows
  [-0.072, 0.072].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), eyeWhiteMat);
    sclera.position.set(ex, headY + 0.008, frontDir * 0.175);
    sclera.scale.set(1.05, 1.15, 0.62);
    parent.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), irisMat);
    iris.position.set(ex, headY + 0.006, frontDir * 0.194);
    iris.scale.set(0.95, 1.1, 0.55);
    parent.add(iris);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), shineMat);
    shine.position.set(ex + 0.01 * frontDir, headY + 0.022, frontDir * 0.206);
    parent.add(shine);

    // Delicate eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.016), browMat);
    brow.position.set(ex, headY + 0.064, frontDir * 0.188);
    brow.rotation.z = ex < 0 ? 0.08 * frontDir : -0.08 * frontDir;
    parent.add(brow);

    // Warm rosy cheek blush
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.032, 10), blushMat);
    blush.position.set(ex * 1.38, headY - 0.042, frontDir * 0.19);
    blush.rotation.y = frontDir === -1 ? Math.PI : 0;
    parent.add(blush);
  });

  // Gentle smile line
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.006, 6, 12, Math.PI * 0.72),
    new THREE.MeshStandardMaterial({ color: 0xb66c5c, roughness: 0.7 }),
  );
  smile.position.set(0, headY - 0.062, frontDir * 0.194);
  smile.rotation.z = Math.PI * 1.14;
  parent.add(smile);

  // Round gold wire spectacles (e.g. Librarian Haru)
  if (options?.hasGlasses) {
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xd9b252, metalness: 0.9, roughness: 0.22 });
    [-0.072, 0.072].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 18), glassMat);
      rim.position.set(gx, headY + 0.008, frontDir * 0.214);
      parent.add(rim);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.008, 0.008), glassMat);
    bridge.position.set(0, headY + 0.012, frontDir * 0.214);
    parent.add(bridge);
  }

  // Sculpted hair cap + back sweep + forehead bangs + side locks
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat,
  );
  crown.position.set(0, headY + 0.02, -frontDir * 0.018);
  crown.castShadow = true;
  parent.add(crown);

  // Back hair volume peeking under the hat
  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.215, 14, 12), hairMat);
  backHair.position.set(0, headY - 0.04, -frontDir * 0.075);
  backHair.scale.set(1.04, 1.18, 0.85);
  backHair.castShadow = true;
  parent.add(backHair);

  // Layered bangs framing forehead
  [-0.1, -0.03, 0.04, 0.1].forEach((bx, idx) => {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.145, 7), hairMat);
    bang.position.set(bx, headY + 0.105, frontDir * 0.185);
    bang.rotation.x = frontDir * (Math.PI - 0.35);
    bang.rotation.z = (idx - 1.5) * 0.16;
    parent.add(bang);
  });

  // Cheek-framing side locks
  [-0.195, 0.195].forEach((sx) => {
    const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.18, 6, 8), hairMat);
    lock.position.set(sx, headY - 0.06, frontDir * 0.07);
    lock.rotation.z = sx < 0 ? 0.12 : -0.12;
    parent.add(lock);
  });

  // Optional side braid (Mia)
  if (options?.braidSide) {
    const side = options.braidSide;
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.058 - i * 0.008, 8, 8), hairMat);
      seg.position.set(side * (0.2 + i * 0.014), headY - 0.16 - i * 0.085, -frontDir * 0.02 + frontDir * i * 0.03);
      parent.add(seg);
    }
    const ribbon = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.012, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xd9a944, roughness: 0.45 }),
    );
    ribbon.position.set(side * 0.25, headY - 0.42, frontDir * 0.08);
    ribbon.rotation.x = Math.PI / 2;
    parent.add(ribbon);
  }

  // Optional twin braids (Ellen)
  if (options?.twinBraids) {
    [-1, 1].forEach((side) => {
      for (let i = 0; i < 3; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.052 - i * 0.007, 8, 8), hairMat);
        seg.position.set(side * (0.21 + i * 0.02), headY - 0.14 - i * 0.09, frontDir * 0.04);
        parent.add(seg);
      }
      const tie = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0x7ac797, roughness: 0.5 }),
      );
      tie.position.set(side * 0.25, headY - 0.36, frontDir * 0.04);
      parent.add(tie);
    });
  }
}

export function createWizardAvatar(shadowTex: THREE.CanvasTexture): WizardRig {
  const root = new THREE.Group();
  root.add(createContactShadow(shadowTex, 0.76, 0.46));

  const body = new THREE.Group();
  root.add(body);

  const robeMat = new THREE.MeshStandardMaterial({ color: 0x263254, roughness: 0.74, metalness: 0.06 });
  const robeDarkMat = new THREE.MeshStandardMaterial({ color: 0x1b2440, roughness: 0.82, metalness: 0.04 });
  const capeMat = new THREE.MeshStandardMaterial({ color: 0x364774, roughness: 0.78, metalness: 0.04, side: THREE.DoubleSide });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4ecda, roughness: 0.82 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xa63c38, roughness: 0.8 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd6ae4f, roughness: 0.26, metalness: 0.84 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4b3120, roughness: 0.62, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4d6bc, roughness: 0.62 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5d3d26, roughness: 0.68, metalness: 0.05 });

  // Detailed buckled leather boots peeking under skirt
  const legGeo = new THREE.CapsuleGeometry(0.105, 0.24, 8, 12);
  const leftLeg = new THREE.Mesh(legGeo, leatherMat);
  leftLeg.position.set(-0.14, 0.21, 0);
  leftLeg.castShadow = true;
  const lToe = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), leatherMat);
  lToe.position.set(0, -0.14, -0.07);
  lToe.scale.set(0.95, 0.62, 1.25);
  leftLeg.add(lToe);
  const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.112, 0.06, 12), trimMat);
  lCuff.position.y = 0.06;
  leftLeg.add(lCuff);
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, leatherMat);
  rightLeg.position.set(0.14, 0.21, 0);
  rightLeg.castShadow = true;
  const rToe = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), leatherMat);
  rToe.position.set(0, -0.14, -0.07);
  rToe.scale.set(0.95, 0.62, 1.25);
  rightLeg.add(rToe);
  const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.112, 0.06, 12), trimMat);
  rCuff.position.y = 0.06;
  rightLeg.add(rCuff);
  body.add(rightLeg);

  // Layered flared robe skirt (24 segments for smooth folds)
  const skirtPoints = [
    new THREE.Vector2(0.55, 0.18),
    new THREE.Vector2(0.52, 0.3),
    new THREE.Vector2(0.45, 0.52),
    new THREE.Vector2(0.35, 0.78),
    new THREE.Vector2(0.26, 1.02),
  ];
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtPoints, 24), robeMat);
  skirt.castShadow = true;
  body.add(skirt);

  // Inner midnight hem lining & cream center panel stole (-Z front)
  const innerHem = new THREE.Mesh(new THREE.TorusGeometry(0.525, 0.032, 8, 24), robeDarkMat);
  innerHem.rotation.x = Math.PI / 2;
  innerHem.position.y = 0.2;
  body.add(innerHem);

  const goldHem1 = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.02, 8, 24), trimMat);
  goldHem1.rotation.x = Math.PI / 2;
  goldHem1.position.y = 0.24;
  body.add(goldHem1);

  const goldHem2 = new THREE.Mesh(new THREE.TorusGeometry(0.495, 0.012, 8, 24), trimMat);
  goldHem2.rotation.x = Math.PI / 2;
  goldHem2.position.y = 0.32;
  body.add(goldHem2);

  // Front stole panel (-Z) with gold diamond stars
  const stole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.04), creamMat);
  stole.position.set(0, 0.58, -0.37);
  stole.rotation.x = 0.28;
  body.add(stole);
  [0.4, 0.56, 0.72].forEach((sy, idx) => {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), trimMat);
    star.position.set(0, sy, -0.44 + idx * 0.045);
    body.add(star);
  });

  // Tailored torso with white shirt collar + crimson cravat bow
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.275, 0.52, 16), robeMat);
  torso.position.y = 1.16;
  torso.castShadow = true;
  body.add(torso);

  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.26, 0.06), creamMat);
  shirtFront.position.set(0, 1.28, -0.21);
  body.add(shirtFront);

  const cravat = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), crimsonMat);
  cravat.position.set(0, 1.32, -0.245);
  cravat.scale.set(1.2, 1.4, 0.5);
  body.add(cravat);

  // Stitched belt, brass buckle, cross-body strap, hip satchel & glowing emerald vial
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.282, 0.088, 18), leatherMat);
  belt.position.y = 0.96;
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.095, 0.05), trimMat);
  buckle.position.set(0, 0.96, -0.265);
  body.add(buckle);

  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), leatherMat);
  satchel.position.set(-0.31, 0.85, 0.06);
  satchel.rotation.z = 0.24;
  body.add(satchel);
  const satchelClasp = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), trimMat);
  satchelClasp.position.set(-0.37, 0.84, 0.06);
  body.add(satchelClasp);

  const vial = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0x6ce8ad,
      emissive: 0x3bc988,
      emissiveIntensity: 0.75,
      roughness: 0.18,
    }),
  );
  vial.position.set(0.32, 0.86, 0.04);
  body.add(vial);
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.05, 8), woodMat);
  cork.position.set(0.32, 0.92, 0.04);
  body.add(cork);

  // Layered academy shoulder mantle/capelet with gold trim & clasp
  const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.47, 0.44, 20, 1, true), capeMat);
  mantle.position.y = 1.25;
  mantle.castShadow = true;
  body.add(mantle);

  const mantleTrim = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.018, 8, 22), trimMat);
  mantleTrim.rotation.x = Math.PI / 2;
  mantleTrim.position.y = 1.04;
  body.add(mantleTrim);

  // Long fluttering back cloak panel (+Z behind player)
  const backCloak = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.03), capeMat);
  backCloak.position.set(0, 0.76, 0.36);
  backCloak.rotation.x = -0.31;
  backCloak.castShadow = true;
  body.add(backCloak);

  // Academy crimson scarf + twin trailing ribbon tails flowing behind (+Z)
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.064, 10, 20), crimsonMat);
  scarf.rotation.x = Math.PI / 2 + 0.12;
  scarf.position.y = 1.43;
  body.add(scarf);

  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.03), crimsonMat);
  tail1.position.set(-0.08, 1.22, 0.27);
  tail1.rotation.set(-0.34, 0.12, 0.18);
  body.add(tail1);

  const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.028), crimsonMat);
  tail2.position.set(0.09, 1.26, 0.26);
  tail2.rotation.set(-0.28, -0.1, -0.22);
  body.add(tail2);

  // Detailed face & styled chestnut hair (facing -Z)
  addCharacterFaceAndHair(body, 1.62, 0x4b3324, 0x3b588c, -1);

  // Iconic crooked 2-segment pointed star-witch hat
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 1.77, 0);
  hatGroup.rotation.x = 0.08;
  body.add(hatGroup);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.032, 24), robeMat);
  brim.castShadow = true;
  hatGroup.add(brim);

  const brimRim = new THREE.Mesh(new THREE.TorusGeometry(0.485, 0.015, 8, 24), trimMat);
  brimRim.rotation.x = Math.PI / 2;
  hatGroup.add(brimRim);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.244, 0.085, 20), crimsonMat);
  hatBand.position.y = 0.048;
  hatGroup.add(hatBand);

  const hatBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.03), trimMat);
  hatBuckle.position.set(0, 0.052, -0.236);
  hatGroup.add(hatBuckle);

  // Base cone curving backwards
  const coneBase = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.245, 0.36, 20), robeMat);
  coneBase.position.set(0, 0.23, 0.03);
  coneBase.rotation.x = 0.16;
  coneBase.castShadow = true;
  hatGroup.add(coneBase);

  // Bent crooked tip drooping playfully behind
  const coneTip = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.42, 16), robeMat);
  coneTip.position.set(0.04, 0.49, 0.2);
  coneTip.rotation.set(0.75, 0, -0.18);
  coneTip.castShadow = true;
  hatGroup.add(coneTip);

  // Dangling golden star charm off hat tip
  const hatStar = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.055, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffdf7a,
      emissive: 0xffc642,
      emissiveIntensity: 0.9,
      metalness: 0.6,
      roughness: 0.2,
    }),
  );
  hatStar.position.set(0.09, 0.48, 0.38);
  hatGroup.add(hatStar);

  // Articulated flared bell-sleeve arms with white ruffle cuffs & hands
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.31, 1.33, 0);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), capeMat);
    arm.add(puff);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.125, 0.36, 12), capeMat);
    sleeve.position.y = -0.19;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const sleeveTrim = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.012, 6, 14), trimMat);
    sleeveTrim.rotation.x = Math.PI / 2;
    sleeveTrim.position.y = -0.35;
    arm.add(sleeveTrim);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.05, 10), creamMat);
    cuff.position.y = -0.37;
    arm.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), skinMat);
    hand.position.y = -0.41;
    arm.add(hand);
    return arm;
  };

  const leftArm = makeArm(-1);
  // Left hand holds a mini academy spellbook
  const miniBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.22, 0.045),
    new THREE.MeshStandardMaterial({ color: 0x6f392c, roughness: 0.7 }),
  );
  miniBook.position.set(-0.04, -0.42, -0.09);
  miniBook.rotation.set(0.45, 0.2, 0.18);
  leftArm.add(miniBook);
  const miniPages = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.19, 0.04), creamMat);
  miniPages.position.set(-0.032, -0.42, -0.095);
  miniPages.rotation.set(0.45, 0.2, 0.18);
  leftArm.add(miniPages);
  body.add(leftArm);

  const rightArm = makeArm(1);

  // Ornate crescent-topped golden star staff in right hand (pointing forward -Z)
  const wandGroup = new THREE.Group();
  wandGroup.position.set(0.03, -0.38, -0.06);
  // Negative X rotation tilts +Y (the glowing crescent tip) forward toward -Z
  wandGroup.rotation.x = -Math.PI * 0.34;
  rightArm.add(wandGroup);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 1.05, 10), woodMat);
  shaft.position.y = 0.22;
  wandGroup.add(shaft);

  const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.18, 10), crimsonMat);
  gripWrap.position.y = 0.02;
  wandGroup.add(gripWrap);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.08, 12), trimMat);
  collar.position.y = 0.7;
  wandGroup.add(collar);

  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 8, 18, Math.PI * 1.45), trimMat);
  crescent.position.y = 0.84;
  crescent.rotation.z = Math.PI * 0.78;
  wandGroup.add(crescent);

  const wandOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.088, 1),
    new THREE.MeshStandardMaterial({
      color: 0xffe49a,
      emissive: 0xffc652,
      emissiveIntensity: 1.45,
      roughness: 0.12,
      metalness: 0.22,
    }),
  );
  wandOrb.position.y = 0.85;
  wandGroup.add(wandOrb);

  body.add(rightArm);

  // Arcane shield dome (visible when Shield spell is active)
  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.18, 2),
    new THREE.MeshStandardMaterial({
      color: 0x7aa8ff,
      emissive: 0x4b7be5,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      wireframe: false,
      depthWrite: false,
    }),
  );
  shieldDome.position.y = 1.05;
  shieldDome.visible = false;
  root.add(shieldDome);

  return { root, body, leftLeg, rightLeg, leftArm, rightArm, wandOrb, shieldDome, scarf };
}

export function createFirstPersonWand(): { group: THREE.Group; orb: THREE.Mesh } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4e321e, roughness: 0.58 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6be5a,
    roughness: 0.22,
    metalness: 0.9,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.78, 12), woodMat);
  shaft.position.y = 0.06;
  group.add(shaft);

  // Decorative brass collar bands
  [0.24, 0.36].forEach((y) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 16), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    group.add(band);
  });

  // Crescent moon cradle matching the academy star staff
  const crescent = new THREE.Mesh(
    new THREE.TorusGeometry(0.072, 0.011, 8, 20, Math.PI * 1.35),
    goldMat,
  );
  crescent.position.y = 0.5;
  crescent.rotation.z = Math.PI * 0.82;
  group.add(crescent);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.004, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.65 }),
  );
  halo.position.y = 0.5;
  halo.rotation.x = Math.PI / 2.6;
  group.add(halo);

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.044, 1),
    new THREE.MeshStandardMaterial({
      color: 0xfff4c8,
      emissive: 0xffc857,
      emissiveIntensity: 1.65,
      roughness: 0.12,
    }),
  );
  orb.position.y = 0.5;
  group.add(orb);

  group.scale.setScalar(0.84);
  group.position.set(0.36, -0.42, -0.68);
  // Negative X rotation tilts the staff tip forward (-Z) toward the reticle
  group.rotation.set(-0.34, -0.2, 0.14);
  return { group, orb };
}

export function createNpcMesh(
  variant: NpcVariant,
  shadowTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  if (variant === 'grimo') {
    g.add(createContactShadow(shadowTex, 0.44, 0.42));
    const furMat = new THREE.MeshStandardMaterial({ color: 0x24242f, roughness: 0.82 });
    const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xd99b9b, roughness: 0.85 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffd268,
      emissive: 0xffb830,
      emissiveIntensity: 1.25,
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x181410 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.22, 8, 12), furMat);
    body.position.y = 0.28;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), furMat);
    head.position.set(0, 0.56, 0.04);
    g.add(head);
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.15, 5), furMat);
      ear.position.set(side * 0.095, 0.72, 0.04);
      ear.rotation.z = -side * 0.2;
      g.add(ear);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 4), innerEarMat);
      inner.position.set(side * 0.095, 0.71, 0.07);
      inner.rotation.z = -side * 0.2;
      g.add(inner);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), eyeMat);
      eye.position.set(side * 0.056, 0.58, 0.18);
      g.add(eye);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.034, 0.01), pupilMat);
      pupil.position.set(side * 0.056, 0.58, 0.205);
      g.add(pupil);

      // Cute white whiskers
      const whisker = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.006, 0.006),
        new THREE.MeshBasicMaterial({ color: 0xf6f0e4 }),
      );
      whisker.position.set(side * 0.12, 0.54, 0.17);
      whisker.rotation.z = side * 0.1;
      g.add(whisker);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), innerEarMat);
    nose.position.set(0, 0.55, 0.2);
    g.add(nose);
    // Red collar & gold bell
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.125, 0.024, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xb04236, roughness: 0.6 }),
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.43, 0.02);
    g.add(collar);
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xe6b94c, metalness: 0.88, roughness: 0.22 }),
    );
    bell.position.set(0, 0.395, 0.145);
    g.add(bell);
    // Curled tail
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.038, 0.42, 8), furMat);
    tail.position.set(0, 0.36, -0.2);
    tail.rotation.x = -0.5;
    g.add(tail);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), furMat);
    tip.position.set(0, 0.56, -0.31);
    g.add(tip);
    return g;
  }

  g.add(createContactShadow(shadowTex, 0.72, 0.42));
  const paletteMap: Record<Exclude<NpcVariant, 'grimo'>, { robe: number; cape: number; hair: number; eye: number; accent: number; glasses?: boolean; braidSide?: number; twinBraids?: boolean; hatStyle?: 'witch' | 'floral' | 'crown' | 'beret' | 'none'; prop?: 'lantern' | 'flask' | 'book' | 'staff' | 'scroll' }> = {
    mia: { robe: 0x7d2e42, cape: 0x9b4456, hair: 0x6b3c27, eye: 0x7c3b2c, accent: 0xe2b85c, braidSide: 1, hatStyle: 'witch', prop: 'lantern' },
    haru: { robe: 0x2d4a3f, cape: 0x426658, hair: 0x282c38, eye: 0x3b6659, accent: 0xd4aa4c, glasses: true, hatStyle: 'none', prop: 'book' },
    ellen: { robe: 0x524269, cape: 0x6d5c84, hair: 0xc2a26d, eye: 0x4d8c69, accent: 0x80d49e, twinBraids: true, hatStyle: 'floral', prop: 'flask' },
    shion: { robe: 0x2a2736, cape: 0x9e343c, hair: 0xe6c88a, eye: 0xd49a3a, accent: 0xf4cb64, hatStyle: 'crown', prop: 'staff' },
    ceres: { robe: 0x2b5c44, cape: 0x3d7a5c, hair: 0x82b87b, eye: 0x3b8c60, accent: 0xc8e69a, twinBraids: true, hatStyle: 'floral', prop: 'flask' },
    reina: { robe: 0x1e2c5c, cape: 0x354988, hair: 0xcbd5f5, eye: 0x6f86e8, accent: 0xa7bfff, hatStyle: 'crown', prop: 'staff' },
    garen: { robe: 0x4a2f2a, cape: 0x664038, hair: 0x3d3530, eye: 0xa8553a, accent: 0xd99b52, hatStyle: 'none', prop: 'staff' },
    kai: { robe: 0x8a3e2e, cape: 0xb0533c, hair: 0x5c3622, eye: 0xd97336, accent: 0xf0c252, hatStyle: 'none', prop: 'lantern' },
    yuzu: { robe: 0x4d7358, cape: 0x6b9475, hair: 0xf0d68a, eye: 0x4f9e68, accent: 0xfff0b3, braidSide: -1, hatStyle: 'beret', prop: 'flask' },
    nina: { robe: 0x314a6b, cape: 0x4a6994, hair: 0xd67c9b, eye: 0x5e8be0, accent: 0xf5d47a, glasses: true, hatStyle: 'beret', prop: 'scroll' },
    aldus: { robe: 0x3a3545, cape: 0x554e66, hair: 0xe6e6f0, eye: 0x7c8bd6, accent: 0xd4aa4c, glasses: true, hatStyle: 'witch', prop: 'book' },
    peko: { robe: 0x6b5c3e, cape: 0x8c7852, hair: 0xa66246, eye: 0x529968, accent: 0x8ee6a8, hatStyle: 'beret', prop: 'flask' },
    victor: { robe: 0x2c303a, cape: 0x424a5e, hair: 0x4f4640, eye: 0xc59b3b, accent: 0xe2b85c, hatStyle: 'none', prop: 'scroll' },
  };
  const palette = paletteMap[variant];

  const robeMat = new THREE.MeshStandardMaterial({ color: palette.robe, roughness: 0.76 });
  const capeMat = new THREE.MeshStandardMaterial({ color: palette.cape, roughness: 0.78, side: THREE.DoubleSide });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4ecda, roughness: 0.82 });
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.28, metalness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4d6bc, roughness: 0.62 });

  // Layered flared skirt via LatheGeometry
  const skirtPoints = [
    new THREE.Vector2(0.5, 0.04),
    new THREE.Vector2(0.46, 0.24),
    new THREE.Vector2(0.36, 0.6),
    new THREE.Vector2(0.25, 0.96),
  ];
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtPoints, 22), robeMat);
  skirt.castShadow = true;
  g.add(skirt);

  // Double gold hem rings
  const hem1 = new THREE.Mesh(new THREE.TorusGeometry(0.485, 0.02, 8, 22), accentMat);
  hem1.rotation.x = Math.PI / 2;
  hem1.position.y = 0.08;
  g.add(hem1);

  const hem2 = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.012, 8, 22), accentMat);
  hem2.rotation.x = Math.PI / 2;
  hem2.position.y = 0.16;
  g.add(hem2);

  // Role-specific front panel (apron for Ellen, cream vest stole for Mia & Haru)
  const frontPanel = new THREE.Mesh(
    new THREE.BoxGeometry(variant === 'ellen' ? 0.3 : 0.14, variant === 'ellen' ? 0.62 : 0.66, 0.028),
    creamMat,
  );
  frontPanel.position.set(0, 0.54, 0.38);
  frontPanel.rotation.x = -0.33;
  g.add(frontPanel);

  // Torso + collar + layered capelet
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.255, 0.48, 16), capeMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  g.add(torso);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.036, 8, 18), creamMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.37;
  g.add(collar);

  const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), accentMat);
  brooch.position.set(0, 1.33, 0.23);
  g.add(brooch);

  const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.41, 0.34, 18, 1, true), capeMat);
  mantle.position.y = 1.24;
  mantle.castShadow = true;
  g.add(mantle);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.032, 8, 18), accentMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.96;
  g.add(belt);

  // Articulated arms with flared sleeves & hands
  const makeNpcArm = (side: -1 | 1, fwdRot = -0.18) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.28, 1.28, 0.02);
    arm.rotation.x = fwdRot;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), capeMat);
    arm.add(puff);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 0.34, 12), capeMat);
    sleeve.position.y = -0.17;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.045, 10), creamMat);
    cuff.position.y = -0.34;
    arm.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), skinMat);
    hand.position.y = -0.38;
    arm.add(hand);
    return arm;
  };

  // Detailed face & styled hair (facing +Z)
  addCharacterFaceAndHair(g, 1.58, palette.hair, palette.eye, 1, {
    hasGlasses: palette.glasses,
    braidSide: palette.braidSide,
    twinBraids: palette.twinBraids,
  });

  if (palette.prop === 'lantern') {
    const lArm = makeNpcArm(-1, -0.12);
    const rArm = makeNpcArm(1, -0.58);
    const lantern = new THREE.Group();
    lantern.position.set(0.02, -0.46, 0.12);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.075, 0.19, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffb838, emissiveIntensity: 1.4 }),
    );
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.08, 8), accentMat);
    cap.position.y = 0.12;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.04, 8), accentMat);
    base.position.y = -0.1;
    lantern.add(glass, cap, base);
    rArm.add(lantern);
    g.add(lArm, rArm);
  } else if (palette.prop === 'flask') {
    const lArm = makeNpcArm(-1, -0.15);
    const rArm = makeNpcArm(1, -0.52);
    const flask = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0x72ebb0,
        emissive: 0x3ec482,
        emissiveIntensity: 0.9,
        roughness: 0.15,
      }),
    );
    flask.position.set(0, -0.4, 0.12);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.09, 8), creamMat);
    neck.position.set(0, -0.31, 0.12);
    rArm.add(flask, neck);
    g.add(lArm, rArm);
  } else if (palette.prop === 'staff') {
    const lArm = makeNpcArm(-1, -0.14);
    const rArm = makeNpcArm(1, -0.46);
    const staff = new THREE.Group();
    staff.position.set(0.04, -0.3, 0.1);
    staff.rotation.x = 0.25;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.032, 1.48, 8),
      new THREE.MeshStandardMaterial({ color: 0x4d3424, roughness: 0.65 }),
    );
    shaft.position.y = 0.25;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      new THREE.MeshStandardMaterial({
        color: palette.accent,
        emissive: palette.accent,
        emissiveIntensity: 1.1,
        metalness: 0.3,
        roughness: 0.2,
      }),
    );
    gem.position.y = 1.04;
    staff.add(shaft, gem);
    rArm.add(staff);
    g.add(lArm, rArm);
  } else if (palette.prop === 'scroll') {
    const lArm = makeNpcArm(-1, -0.48);
    const rArm = makeNpcArm(1, -0.48);
    const scroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.42, 10),
      creamMat,
    );
    scroll.rotation.z = Math.PI / 2;
    scroll.position.set(0, 1.06, 0.32);
    g.add(lArm, rArm, scroll);
  } else {
    const lArm = makeNpcArm(-1, -0.58);
    const rArm = makeNpcArm(1, -0.58);
    g.add(lArm, rArm);

    const book = new THREE.Group();
    book.position.set(0, 1.08, 0.34);
    book.rotation.x = -0.38;
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.26, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x6e3f28, roughness: 0.72 }),
    );
    const pagesL = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.22, 0.045), creamMat);
    pagesL.position.set(-0.085, 0, 0.02);
    pagesL.rotation.y = 0.16;
    const pagesR = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.22, 0.045), creamMat);
    pagesR.position.set(0.085, 0, 0.02);
    pagesR.rotation.y = -0.16;
    const bookmark = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.18, 0.01),
      new THREE.MeshStandardMaterial({ color: 0xb83c36, roughness: 0.7 }),
    );
    bookmark.position.set(0.04, -0.14, 0.045);
    book.add(cover, pagesL, pagesR, bookmark);
    g.add(book);
  }

  // Distinct headgear per character style
  if (palette.hatStyle === 'witch') {
    const hat = new THREE.Group();
    hat.position.set(0, 1.74, 0);
    hat.rotation.set(-0.08, 0, -0.06);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.43, 0.03, 22), robeMat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.22, 0.065, 18), accentMat);
    band.position.y = 0.04;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.52, 16), robeMat);
    tip.position.set(0, 0.3, -0.04);
    tip.rotation.x = -0.22;
    const starPin = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), accentMat);
    starPin.position.set(-0.14, 0.09, 0.19);
    hat.add(brim, band, tip, starPin);
    g.add(hat);
  } else if (palette.hatStyle === 'floral') {
    const hat = new THREE.Group();
    hat.position.set(0, 1.74, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.03, 22), robeMat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.22, 0.06, 18), accentMat);
    band.position.y = 0.04;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.46, 16), robeMat);
    cone.position.y = 0.27;
    hat.add(brim, band, cone);
    [-0.18, 0, 0.18].forEach((fx, i) => {
      const blossom = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 8, 8),
        new THREE.MeshStandardMaterial({ color: i === 1 ? 0xffe49c : 0xffffff, emissive: i === 1 ? 0xffcc66 : 0xddeeff, emissiveIntensity: 0.5 }),
      );
      blossom.position.set(fx, 0.08, 0.21);
      hat.add(blossom);
    });
    g.add(hat);
  } else if (palette.hatStyle === 'crown') {
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.022, 8, 18),
      accentMat,
    );
    crown.rotation.x = Math.PI / 2 - 0.15;
    crown.position.set(0, 1.79, 0.02);
    g.add(crown);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: palette.accent, emissiveIntensity: 1.4 }),
    );
    gem.position.set(0, 1.84, 0.19);
    g.add(gem);
  } else if (palette.hatStyle === 'beret') {
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.08, 16), capeMat);
    beret.position.set(0.03, 1.78, -0.02);
    beret.rotation.set(-0.08, 0, -0.14);
    g.add(beret);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), accentMat);
    pin.position.set(0.16, 1.81, 0.11);
    g.add(pin);
  }

  return g;
}

export function createClocktowerLandmark(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    color: 0xffffff,
    roughness: 0.82,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x33475e,
    roughness: 0.62,
    metalness: 0.15,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4aa4c,
    roughness: 0.25,
    metalness: 0.88,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xffdea0,
    emissive: 0xffb84d,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });

  // Plinth base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.2, 7.6), stoneMat);
  plinth.position.y = 1.6;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Main shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(7.2, 13, 6.2), stoneMat);
  shaft.position.y = 9.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Cornice collar
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.8, 7.1), stoneMat);
  cornice.position.y = 16.0;
  g.add(cornice);

  // Belfry arched room
  const belfry = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.4, 5.4), stoneMat);
  belfry.position.y = 18.6;
  belfry.castShadow = true;
  g.add(belfry);

  // Glowing clock face facing courtyard (+Z)
  const clockDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.15, 28),
    new THREE.MeshStandardMaterial({
      map: textures.clockFaceMap,
      emissive: 0x3e3222,
      emissiveIntensity: 0.4,
      roughness: 0.35,
    }),
  );
  clockDisc.position.set(0, 12.8, 3.16);
  g.add(clockDisc);

  // Arched glowing academy windows
  for (const xOff of [-2.4, 2.4]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.16), winMat);
    win.position.set(xOff, 7.4, 3.12);
    g.add(win);
  }
  const belfryWin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.18), winMat);
  belfryWin.position.set(0, 18.6, 2.72);
  g.add(belfryWin);

  // Pyramidal slate spire
  const spire = new THREE.Mesh(new THREE.ConeGeometry(5.1, 9.2, 4), roofMat);
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 25.2;
  spire.castShadow = true;
  g.add(spire);

  // Brass finial & star
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.4, 8), goldMat);
  finial.position.y = 30.6;
  g.add(finial);
  const starOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), goldMat);
  starOrb.position.y = 32.0;
  g.add(starOrb);

  // Side academy wings for wide landmark framing
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.0, 6.8, 5.4), stoneMat);
    wing.position.set(side * 9.0, 3.4, -0.4);
    wing.castShadow = true;
    wing.receiveShadow = true;
    g.add(wing);

    const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.6, 4), roofMat);
    wingRoof.rotation.y = Math.PI / 4;
    wingRoof.scale.set(1.15, 1, 0.85);
    wingRoof.position.set(side * 9.0, 8.6, -0.4);
    g.add(wingRoof);
  }

  return g;
}

export function createFountain(textures: ProceduralTextureSet): {
  group: THREE.Group;
  water: THREE.Mesh;
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: 0xffffff,
    roughness: 0.78,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.95, 0.65, 8), stoneMat);
  base.position.y = 0.325;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.2, 8, 8), stoneMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.68;
  group.add(rim);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 24),
    new THREE.MeshStandardMaterial({
      color: 0x4ea3be,
      emissive: 0x1a485a,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.35,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.62;
  group.add(water);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 1.5, 10), stoneMat);
  pedestal.position.y = 1.05;
  group.add(pedestal);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.38, 0.36, 12), stoneMat);
  bowl.position.y = 1.82;
  group.add(bowl);

  const crest = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: 0xd4aa4c,
      emissive: 0x7c5a18,
      emissiveIntensity: 0.4,
      metalness: 0.85,
      roughness: 0.25,
    }),
  );
  crest.position.y = 2.45;
  group.add(crest);

  return { group, water };
}

export function createLanternPost(
  shadowTex: THREE.CanvasTexture,
  initiallyLit = false,
): { group: THREE.Group; flame: THREE.Mesh; pointLight: THREE.PointLight | null } {
  const group = new THREE.Group();
  group.add(createContactShadow(shadowTex, 0.6, 0.38));

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2f3338,
    roughness: 0.42,
    metalness: 0.78,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb9ae9b, roughness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc99f42,
    roughness: 0.3,
    metalness: 0.82,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.46, 8), stoneMat);
  plinth.position.y = 0.23;
  plinth.castShadow = true;
  group.add(plinth);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.25, 10), ironMat);
  pole.position.y = 1.58;
  pole.castShadow = true;
  group.add(pole);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.16, 8), goldMat);
  collar.position.y = 2.72;
  group.add(collar);

  const cage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.22, 0.52, 6),
    new THREE.MeshStandardMaterial({
      color: 0x9aa4ad,
      roughness: 0.3,
      metalness: 0.6,
      wireframe: true,
    }),
  );
  cage.position.y = 3.04;
  group.add(cage);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.32, 6), ironMat);
  cap.position.y = 3.45;
  group.add(cap);

  const flame = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 1),
    new THREE.MeshStandardMaterial({
      color: initiallyLit ? 0xffe49e : 0x5c5b59,
      emissive: initiallyLit ? 0xffb83c : 0x1a1a1a,
      emissiveIntensity: initiallyLit ? 1.8 : 0,
      roughness: 0.2,
    }),
  );
  flame.position.y = 3.04;
  group.add(flame);

  return { group, flame, pointLight: null };
}

export function createTree(variant: 'cypress' | 'oak', scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x624630, roughness: 0.92 });
  if (variant === 'cypress') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 8), trunkMat);
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    g.add(trunk);

    const fMat = new THREE.MeshStandardMaterial({ color: 0x3b6344, roughness: 0.85 });
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.4, 9), fMat);
    c1.position.y = 2.9;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 2.8, 9),
      new THREE.MeshStandardMaterial({ color: 0x48744e, roughness: 0.85 }),
    );
    c2.position.y = 4.6;
    c2.castShadow = true;
    g.add(c1, c2);
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.4, 8), trunkMat);
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    g.add(trunk);

    const cols = [0x4c7a49, 0x5d8d54, 0x416c40];
    const offsets = [
      [0, 3.4, 0, 1.75],
      [1.05, 3.0, 0.5, 1.25],
      [-1.0, 3.1, -0.45, 1.3],
      [0.2, 4.35, -0.3, 1.15],
    ];
    offsets.forEach(([x, y, z, r], i) => {
      const leaf = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 1),
        new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.86 }),
      );
      leaf.position.set(x, y, z);
      leaf.castShadow = true;
      g.add(leaf);
    });
  }
  g.scale.setScalar(scale);
  return g;
}

export function createHerbBed(): { group: THREE.Group; blossoms: THREE.Group } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb7a792, roughness: 0.88 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.96 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.48, 1.25), stoneMat);
  box.position.y = 0.24;
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.02), soilMat);
  soil.position.y = 0.49;
  group.add(soil);

  const blossoms = new THREE.Group();
  group.add(blossoms);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4d7d4b, roughness: 0.82 });
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xb7d9f8,
    emissive: 0x4a7ea8,
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });

  const spots = [
    [-0.45, -0.18],
    [0.0, 0.14],
    [0.44, -0.1],
    [-0.18, -0.22],
    [0.34, 0.24],
  ];
  spots.forEach(([x, z], i) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.36 + (i % 2) * 0.12, 6), stemMat);
    stem.position.set(x, 0.68, z);
    blossoms.add(stem);

    const flower = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), petalMat);
    flower.position.set(x, 0.92 + (i % 2) * 0.12, z);
    blossoms.add(flower);
  });

  // Start wilted/compact
  blossoms.scale.set(0.75, 0.32, 0.75);
  blossoms.position.y = 0.34;
  return { group, blossoms };
}

export function createBookshelf(height = 4.6, width = 3.2): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4c3020, roughness: 0.74 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x352116, roughness: 0.88 });

  const frameBack = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.14), backMat);
  frameBack.position.set(0, height / 2, -0.32);
  g.add(frameBack);

  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.18, height, 0.78), woodMat);
    side.position.set(s * (width / 2 - 0.09), height / 2, 0);
    g.add(side);
  }
  const crown = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.26, 0.9), woodMat);
  crown.position.set(0, height + 0.08, 0.04);
  g.add(crown);

  const bookColors = [0x8c3b36, 0x35547a, 0x486e4c, 0x8b6b33, 0x5d406b, 0x7a4e32];
  const shelfCount = 4;
  for (let r = 0; r < shelfCount; r++) {
    const sy = 0.65 + r * 0.98;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.1, 0.72), woodMat);
    shelf.position.set(0, sy, 0);
    g.add(shelf);

    // Row of varied books
    let cursorX = -width / 2 + 0.28;
    let idx = r * 7;
    while (cursorX < width / 2 - 0.34) {
      const bw = 0.14 + ((idx * 17) % 10) * 0.008;
      const bh = 0.48 + ((idx * 13) % 12) * 0.02;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 0.44),
        new THREE.MeshStandardMaterial({
          color: bookColors[idx % bookColors.length],
          roughness: 0.76,
        }),
      );
      book.position.set(cursorX + bw / 2, sy + 0.05 + bh / 2, -0.02);
      g.add(book);
      cursorX += bw + 0.035;
      idx++;
    }
  }

  return g;
}

export function createFloatingBook(color = 0x3f6ea1): THREE.Group {
  const g = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.1 });
  const pageMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead0,
    emissive: 0x5a4826,
    emissiveIntensity: 0.25,
    roughness: 0.85,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4aa4c,
    metalness: 0.85,
    roughness: 0.25,
  });

  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.56), coverMat);
  leftWing.position.x = -0.21;
  leftWing.rotation.z = 0.26;
  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.56), coverMat);
  rightWing.position.x = 0.21;
  rightWing.rotation.z = -0.26;

  const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.05, 0.5), pageMat);
  leftPage.position.set(-0.2, 0.03, 0);
  leftPage.rotation.z = 0.26;
  const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.05, 0.5), pageMat);
  rightPage.position.set(0.2, 0.03, 0);
  rightPage.rotation.z = -0.26;

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.58, 8), goldMat);
  spine.rotation.x = Math.PI / 2;

  g.add(leftWing, rightWing, leftPage, rightPage, spine);
  return g;
}

export function createCauldron(): { group: THREE.Group; liquid: THREE.Mesh } {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262b30,
    roughness: 0.45,
    metalness: 0.78,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xc2984b,
    roughness: 0.3,
    metalness: 0.82,
  });

  const pot = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, 16, 12, 0, Math.PI * 2, Math.PI * 0.22, Math.PI * 0.78),
    ironMat,
  );
  pot.position.y = 0.92;
  pot.castShadow = true;
  group.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.08, 10, 20), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.62;
  group.add(rim);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.65, 8), ironMat);
    leg.position.set(Math.cos(a) * 0.66, 0.32, Math.sin(a) * 0.66);
    group.add(leg);
  }

  const liquid = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 20),
    new THREE.MeshStandardMaterial({
      color: 0x45b4c4,
      emissive: 0x288a9e,
      emissiveIntensity: 0.95,
      roughness: 0.15,
    }),
  );
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.y = 1.48;
  liquid.visible = false;
  group.add(liquid);

  return { group, liquid };
}

export function createAlembic(): { group: THREE.Group; burner: THREE.Mesh } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.78 });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc27747,
    roughness: 0.28,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbde6e2,
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.58,
  });

  const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.1), woodMat);
  table.position.y = 0.45;
  table.castShadow = true;
  group.add(table);

  const boiler = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), copperMat);
  boiler.position.set(-0.4, 1.45, 0);
  group.add(boiler);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.52, 10), copperMat);
  neck.position.set(-0.4, 1.98, 0);
  group.add(neck);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), copperMat);
  pipe.position.set(0.05, 1.96, 0);
  pipe.rotation.z = -1.12;
  group.add(pipe);

  const flask = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), glassMat);
  flask.position.set(0.54, 1.24, 0);
  group.add(flask);

  const burner = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.28, 8),
    new THREE.MeshStandardMaterial({
      color: 0x555555,
      emissive: 0xffa630,
      emissiveIntensity: 0,
      roughness: 0.25,
    }),
  );
  burner.position.set(-0.4, 1.0, 0);
  group.add(burner);

  return { group, burner };
}

export function createBench(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a5436, roughness: 0.78 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f3338, metalness: 0.72, roughness: 0.45 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.65), woodMat);
  seat.position.y = 0.52;
  seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.46, 0.08), woodMat);
  back.position.set(0, 0.92, -0.28);
  back.rotation.x = -0.15;
  g.add(seat, back);
  for (const s of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.58), ironMat);
    leg.position.set(s, 0.26, 0);
    g.add(leg);
  }
  return g;
}

export function createNoticeBoard(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5e3f28, roughness: 0.8 });
  const corkMat = new THREE.MeshStandardMaterial({ color: 0x9b7a55, roughness: 0.92 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf4ebd2, roughness: 0.88 });

  for (const s of [-0.9, 0.9]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 0.16), woodMat);
    post.position.set(s, 1.175, 0);
    post.castShadow = true;
    g.add(post);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.25, 0.12), corkMat);
  board.position.y = 1.65;
  board.castShadow = true;
  g.add(board);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.6), woodMat);
  roof.position.y = 2.4;
  g.add(roof);

  [
    [-0.52, 1.76, 0.04],
    [0.1, 1.62, -0.05],
    [0.56, 1.82, 0.08],
  ].forEach(([x, y, rz]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.56), paperMat);
    p.position.set(x, y, 0.072);
    p.rotation.z = rz;
    g.add(p);
  });

  return g;
}

export function createPortalArchway(
  colorHex: number,
  runeTex: THREE.CanvasTexture,
): { group: THREE.Group; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xa49988, roughness: 0.8 });

  // Solid jamb pillars on both sides
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 3.8, 0.95), stoneMat);
    pillar.position.set(s * 1.45, 1.9, 0);
    pillar.castShadow = true;
    group.add(pillar);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.68, 1.05), stoneMat);
  lintel.position.y = 4.0;
  lintel.castShadow = true;
  group.add(lintel);

  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 3.25),
    new THREE.MeshBasicMaterial({
      map: runeTex,
      color: colorHex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.position.y = 1.9;
  group.add(ring);

  const floorGlow = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 24),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.025;
  group.add(floorGlow);

  return { group, ring };
}

export function createHealingShrine(
  runeTex: THREE.CanvasTexture,
): { group: THREE.Group; water: THREE.Mesh; lotus: THREE.Mesh } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde8,
    roughness: 0.52,
    metalness: 0.15,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6be5a,
    roughness: 0.25,
    metalness: 0.85,
  });

  const step = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.32, 8), stoneMat);
  step.position.y = 0.16;
  step.receiveShadow = true;
  group.add(step);

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.35, 0.65, 16), stoneMat);
  basin.position.y = 0.62;
  basin.castShadow = true;
  group.add(basin);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.09, 8, 24), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.96;
  group.add(rim);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1.42, 24),
    new THREE.MeshStandardMaterial({
      color: 0x62f2d2,
      emissive: 0x20b89e,
      emissiveIntensity: 1.05,
      roughness: 0.12,
      metalness: 0.25,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.92;
  group.add(water);

  const lotus = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({
      color: 0xd8fff5,
      emissive: 0x52ffd8,
      emissiveIntensity: 1.7,
    }),
  );
  lotus.scale.set(0.85, 1.35, 0.85);
  lotus.position.y = 1.65;
  group.add(lotus);

  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 4.4),
    new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0x62f2d2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.03;
  group.add(halo);

  return { group, water, lotus };
}

export function createStarlightPickup(kind: 'hp' | 'mp'): THREE.Group {
  const g = new THREE.Group();
  const color = kind === 'hp' ? 0x62f2b4 : 0x9b82ff;
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.65,
      roughness: 0.12,
    }),
  );
  orb.position.y = 0.55;
  g.add(orb);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.025, 6, 18),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 }),
  );
  ring.position.y = 0.55;
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  return g;
}

export function createCrystalSeal(
  runeTex: THREE.CanvasTexture,
): { group: THREE.Group; crystal: THREE.Mesh; halo: THREE.Mesh } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.75 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.42, 0.9, 8), stoneMat);
  plinth.position.y = 0.45;
  plinth.castShadow = true;
  group.add(plinth);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshStandardMaterial({
      color: 0x89d6f8,
      emissive: 0x3b8fb8,
      emissiveIntensity: 1.25,
      roughness: 0.14,
      metalness: 0.25,
    }),
  );
  crystal.scale.set(0.75, 1.55, 0.75);
  crystal.position.y = 2.45;
  group.add(crystal);

  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0x88d4ff,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.05;
  group.add(halo);

  return { group, crystal, halo };
}

export interface EnemyVisual {
  group: THREE.Group;
  core: THREE.Mesh;
  telegraphRing: THREE.Mesh;
  hitMat: THREE.MeshStandardMaterial;
  orbitRing?: THREE.Mesh;
}

export function createEnemyMesh(
  archetype: EnemyArchetype,
  shadowTex: THREE.CanvasTexture,
): EnemyVisual {
  const group = new THREE.Group();
  const radius =
    archetype === 'boss'
      ? 2.45
      : archetype === 'golem'
        ? 1.35
        : archetype === 'wisp'
          ? 0.65
          : 0.78;
  group.add(createContactShadow(shadowTex, radius, 0.48));

  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 1.15, radius * 1.65, 32),
    new THREE.MeshBasicMaterial({
      color: archetype === 'boss' ? 0xe848ff : 0xff6247,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.05;
  group.add(telegraphRing);

  if (archetype === 'slime') {
    const hitMat = new THREE.MeshStandardMaterial({
      color: 0x3b3366,
      emissive: 0x1b1442,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      transparent: true,
      opacity: 0.88,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hitMat,
    );
    dome.scale.set(1.0, 0.9, 1.0);
    dome.position.y = 0.12;
    group.add(dome);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xdf9cff,
        emissive: 0xb14dff,
        emissiveIntensity: 1.2,
      }),
    );
    core.position.y = 0.46;
    group.add(core);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe488 });
    const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
    lEye.position.set(-0.22, 0.48, 0.56);
    const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
    rEye.position.set(0.22, 0.48, 0.56);
    group.add(lEye, rEye);

    return { group, core, telegraphRing, hitMat };
  }

  if (archetype === 'wisp') {
    const hitMat = new THREE.MeshStandardMaterial({
      color: 0x5c7c88,
      roughness: 0.35,
      metalness: 0.72,
    });
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: 0x76f2e2,
        emissive: 0x20d6c2,
        emissiveIntensity: 1.6,
        roughness: 0.15,
      }),
    );
    core.position.y = 1.65;
    group.add(core);

    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.055, 8, 16), hitMat);
    cage.position.y = 1.65;
    group.add(cage);

    const cage2 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 8, 16), hitMat);
    cage2.rotation.y = Math.PI / 2;
    cage2.position.y = 1.65;
    group.add(cage2);

    return { group, core, telegraphRing, hitMat };
  }

  if (archetype === 'boss') {
    // Astral Colossus (星喰らいの巨像) — towering dark obsidian & gold Sanctum boss
    const hitMat = new THREE.MeshStandardMaterial({
      color: 0x221f3d,
      roughness: 0.52,
      metalness: 0.48,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf0c252,
      roughness: 0.22,
      metalness: 0.9,
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 1.55), hitMat);
    torso.position.y = 2.6;
    torso.castShadow = true;
    group.add(torso);

    // Chest armor trim
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.35, 1.68), goldMat);
    trim.position.y = 3.55;
    group.add(trim);

    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), hitMat);
    head.position.y = 4.45;
    group.add(head);

    // Golden crown spikes
    [-0.55, 0, 0.55].forEach((xOff, i) => {
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, i === 1 ? 0.95 : 0.68, 5),
        goldMat,
      );
      spike.position.set(xOff, i === 1 ? 5.25 : 5.05, 0);
      group.add(spike);
    });

    // Radiant violet-magenta star core
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.58, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffb8ff,
        emissive: 0xc04aff,
        emissiveIntensity: 2.0,
        roughness: 0.12,
      }),
    );
    core.position.set(0, 2.65, 0.92);
    group.add(core);

    // Orbiting golden astral ring behind shoulders
    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.11, 10, 36), goldMat);
    orbitRing.position.set(0, 3.1, -0.55);
    group.add(orbitRing);

    for (const s of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.82, 0), goldMat);
      pauldron.position.set(s * 1.78, 3.45, 0);
      group.add(pauldron);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.25, 0.85), hitMat);
      arm.position.set(s * 1.9, 2.05, 0.28);
      group.add(arm);

      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.4, 0.92), hitMat);
      leg.position.set(s * 0.72, 0.7, 0);
      group.add(leg);
    }

    return { group, core, telegraphRing, hitMat, orbitRing };
  }

  // Rune Golem guardian
  const hitMat = new THREE.MeshStandardMaterial({
    color: 0x585f66,
    roughness: 0.85,
    metalness: 0.15,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xa67c3e,
    roughness: 0.32,
    metalness: 0.78,
  });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.55, 1.0), hitMat);
  torso.position.y = 1.65;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.65, 0.72), hitMat);
  head.position.y = 2.75;
  group.add(head);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffc668,
      emissive: 0xff8c28,
      emissiveIntensity: 1.7,
    }),
  );
  core.position.set(0, 1.7, 0.56);
  group.add(core);

  for (const s of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), bronzeMat);
    pauldron.position.set(s * 0.98, 2.28, 0);
    group.add(pauldron);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.38, 0.55), hitMat);
    arm.position.set(s * 1.05, 1.35, 0.15);
    group.add(arm);

    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.92, 0.62), hitMat);
    leg.position.set(s * 0.42, 0.46, 0);
    group.add(leg);
  }

  return { group, core, telegraphRing, hitMat };
}

export function createDungeonStairs(
  runeTex: THREE.CanvasTexture,
): { group: THREE.Group; glowRing: THREE.Mesh; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x5c6472,
    roughness: 0.78,
    metalness: 0.15,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6be5a,
    roughness: 0.28,
    metalness: 0.85,
  });

  // Outer carved stairwell frame
  const well = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.22, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x0c0f16, roughness: 0.95 }),
  );
  well.position.y = 0.04;
  group.add(well);

  // Descending stone steps
  for (let i = 0; i < 5; i++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.18, 0.45),
      stoneMat,
    );
    step.position.set(0, 0.14 - i * 0.12, 0.95 - i * 0.44);
    group.add(step);
  }

  // Twin side balustrades
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 2.85), stoneMat);
    rail.position.set(s * 1.45, 0.48, 0);
    group.add(rail);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffc048, emissiveIntensity: 1.4 }),
    );
    orb.position.set(s * 1.45, 1.05, 1.25);
    group.add(orb);
  }

  const arch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.34, 0.5), goldMat);
  arch.position.set(0, 2.25, -1.25);
  group.add(arch);
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, 0.32), stoneMat);
    col.position.set(s * 1.45, 1.1, -1.25);
    group.add(col);
  }

  const glowRing = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 3.8),
    new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0xa78bfa,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.06;
  group.add(glowRing);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.65, 3.2, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffd66b,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beacon.position.y = 1.6;
  group.add(beacon);

  return { group, glowRing, beacon };
}

export function createTreasureChest(): { group: THREE.Group; lid: THREE.Group; glow: THREE.Mesh } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e22, roughness: 0.74 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6be5a, roughness: 0.26, metalness: 0.88 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.58, 0.78), woodMat);
  base.position.y = 0.29;
  base.castShadow = true;
  group.add(base);

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.08), goldMat);
  clasp.position.set(0, 0.45, 0.41);
  group.add(clasp);

  const lid = new THREE.Group();
  lid.position.set(0, 0.58, -0.39);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.8), woodMat);
  lidMesh.position.set(0, 0.14, 0.39);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.84), goldMat);
  band.position.set(0, 0.24, 0.39);
  lid.add(lidMesh, band);
  group.add(lid);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.55 }),
  );
  glow.position.y = 0.78;
  group.add(glow);

  return { group, lid, glow };
}

export function createTrainingDummy(): { group: THREE.Group; core: THREE.Mesh } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5636, roughness: 0.8 });
  const targetMat = new THREE.MeshStandardMaterial({
    color: 0xf4604a,
    emissive: 0xd93c28,
    emissiveIntensity: 0.85,
  });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.9, 10), woodMat);
  post.position.y = 0.95;
  post.castShadow = true;
  group.add(post);

  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 0.14), woodMat);
  cross.position.y = 1.45;
  group.add(cross);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.85, 12), woodMat);
  body.position.y = 1.38;
  body.castShadow = true;
  group.add(body);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), targetMat);
  core.position.set(0, 1.45, 0.44);
  group.add(core);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), woodMat);
  head.position.y = 2.08;
  group.add(head);

  return { group, core };
}

export function createRankingMonument(runeTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x222633,
    roughness: 0.38,
    metalness: 0.42,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf0c252,
    roughness: 0.22,
    metalness: 0.9,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 2.0), stoneMat);
  plinth.position.y = 0.45;
  group.add(plinth);

  const stele = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 0.85), stoneMat);
  stele.position.y = 3.4;
  stele.castShadow = true;
  group.add(stele);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.48, 5.45, 0.6), goldMat);
  frame.position.y = 3.4;
  group.add(frame);

  // Front-facing glowing rune crest & golden ranking inscription bars (+Z)
  const frontEmblem = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 2.15),
    new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0xffd66b,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  frontEmblem.position.set(0, 4.45, 0.45);
  group.add(frontEmblem);

  const barWidths = [2.2, 1.9, 1.6, 1.3];
  barWidths.forEach((bw, idx) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(bw, 0.16, 0.05),
      new THREE.MeshStandardMaterial({
        color: idx === 0 ? 0xffe696 : 0xe4b856,
        emissive: idx === 0 ? 0xffc842 : 0x7a5614,
        emissiveIntensity: idx === 0 ? 1.1 : 0.45,
        metalness: 0.75,
        roughness: 0.2,
      }),
    );
    bar.position.set(0, 2.75 - idx * 0.42, 0.44);
    group.add(bar);
  });

  // Glowing star crest at apex
  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.68, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfff0b3,
      emissive: 0xffc842,
      emissiveIntensity: 1.5,
      metalness: 0.6,
      roughness: 0.15,
    }),
  );
  star.position.y = 6.95;
  group.add(star);

  const crestHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0xf0c252,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  crestHalo.rotation.x = -Math.PI / 2;
  crestHalo.position.y = 0.04;
  group.add(crestHalo);

  return group;
}
