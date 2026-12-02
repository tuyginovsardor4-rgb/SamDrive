import * as THREE from 'three';

export interface ProceduralTextures {
  terrainColor: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  runway: THREE.CanvasTexture;
  buildingFacade: THREE.CanvasTexture;
  buildingBump: THREE.CanvasTexture;
  helipad: THREE.CanvasTexture;
  carbonFiber: THREE.CanvasTexture;
  crackedGlass: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sparkSprite: THREE.CanvasTexture;
  smokeSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Terrain micro-detail texture
  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = 512;
  terrainCanvas.height = 512;
  const tCtx = terrainCanvas.getContext('2d')!;
  tCtx.fillStyle = '#d4d4d4';
  tCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 185 + Math.floor(Math.random() * 60);
    tCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    const sz = 1 + Math.random() * 3;
    tCtx.fillRect(x, y, sz, sz);
  }
  const terrainColor = configureTexture(
    new THREE.CanvasTexture(terrainCanvas),
    true,
    maxAnisotropy,
    56,
    56
  );

  // 2. Terrain bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 75 + Math.floor(Math.random() * 106);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  const terrainBump = configureTexture(
    new THREE.CanvasTexture(bumpCanvas),
    false,
    maxAnisotropy,
    56,
    56
  );

  // 3. Runway & Airfield Asphalt Texture
  const runwayCanvas = document.createElement('canvas');
  runwayCanvas.width = 512;
  runwayCanvas.height = 1024;
  const rCtx = runwayCanvas.getContext('2d')!;
  rCtx.fillStyle = '#1b202b';
  rCtx.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 1024;
    const v = 20 + Math.floor(Math.random() * 24);
    rCtx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    rCtx.fillRect(x, y, 2, 2);
  }
  rCtx.fillStyle = '#cbd5e1';
  rCtx.fillRect(22, 0, 10, 1024);
  rCtx.fillRect(480, 0, 10, 1024);
  rCtx.fillStyle = '#f59e0b';
  for (let y = 24; y < 1024; y += 128) {
    rCtx.fillRect(248, y, 16, 72);
  }
  rCtx.fillStyle = '#e2e8f0';
  for (let i = 0; i < 6; i++) {
    rCtx.fillRect(62 + i * 24, 28, 12, 84);
    rCtx.fillRect(318 + i * 24, 28, 12, 84);
  }
  const runway = configureTexture(
    new THREE.CanvasTexture(runwayCanvas),
    true,
    maxAnisotropy,
    1,
    6
  );

  // 4. Realistic Architectural Skyscraper Curtain-Wall Facade + Bump Map
  const bldCanvas = document.createElement('canvas');
  bldCanvas.width = 512;
  bldCanvas.height = 1024;
  const fCtx = bldCanvas.getContext('2d')!;

  const bldBumpCanvas = document.createElement('canvas');
  bldBumpCanvas.width = 512;
  bldBumpCanvas.height = 1024;
  const bbCtx = bldBumpCanvas.getContext('2d')!;

  fCtx.fillStyle = '#2b3444';
  fCtx.fillRect(0, 0, 512, 1024);
  bbCtx.fillStyle = '#d0d0d0';
  bbCtx.fillRect(0, 0, 512, 1024);

  const cols = 10;
  const rows = 28;
  const cellW = 512 / cols;
  const cellH = 1024 / rows;

  for (let r = 0; r < rows; r++) {
    fCtx.fillStyle = '#364154';
    fCtx.fillRect(0, r * cellH, 512, 8);
    bbCtx.fillStyle = '#f0f0f0';
    bbCtx.fillRect(0, r * cellH, 512, 8);

    for (let c = 0; c < cols; c++) {
      const gx = c * cellW + 4;
      const gy = r * cellH + 9;
      const gw = cellW - 8;
      const gh = cellH - 11;

      bbCtx.fillStyle = '#404040';
      bbCtx.fillRect(gx, gy, gw, gh);

      const roll = Math.random();
      const grad = fCtx.createLinearGradient(gx, gy, gx, gy + gh);
      if (roll > 0.72) {
        grad.addColorStop(0, '#728dad');
        grad.addColorStop(0.45, '#bfa57d');
        grad.addColorStop(1, '#947a59');
      } else if (roll > 0.42) {
        grad.addColorStop(0, '#4c6e91');
        grad.addColorStop(0.5, '#314f6e');
        grad.addColorStop(1, '#223850');
      } else {
        grad.addColorStop(0, '#2a3d55');
        grad.addColorStop(1, '#1a2638');
      }
      fCtx.fillStyle = grad;
      fCtx.fillRect(gx, gy, gw, gh);

      fCtx.fillStyle = 'rgba(200, 220, 245, 0.12)';
      fCtx.fillRect(gx, gy, 2, gh);
    }
  }

  const buildingFacade = configureTexture(
    new THREE.CanvasTexture(bldCanvas),
    true,
    maxAnisotropy,
    1,
    2
  );
  const buildingBump = configureTexture(
    new THREE.CanvasTexture(bldBumpCanvas),
    false,
    maxAnisotropy,
    1,
    2
  );

  // 5. Realistic Concrete Rooftop Helipad Texture
  const heliCanvas = document.createElement('canvas');
  heliCanvas.width = 256;
  heliCanvas.height = 256;
  const hCtx = heliCanvas.getContext('2d')!;
  hCtx.fillStyle = '#334155';
  hCtx.fillRect(0, 0, 256, 256);
  hCtx.strokeStyle = '#eab308';
  hCtx.lineWidth = 10;
  hCtx.beginPath();
  hCtx.arc(128, 128, 102, 0, Math.PI * 2);
  hCtx.stroke();
  hCtx.fillStyle = '#e2e8f0';
  hCtx.fillRect(76, 68, 22, 120);
  hCtx.fillRect(158, 68, 22, 120);
  hCtx.fillRect(76, 117, 104, 22);
  const helipad = new THREE.CanvasTexture(heliCanvas);
  helipad.colorSpace = THREE.SRGBColorSpace;
  helipad.anisotropy = maxAnisotropy;
  helipad.needsUpdate = true;

  // 6. Carbon Fiber Weave
  const cfCanvas = document.createElement('canvas');
  cfCanvas.width = 64;
  cfCanvas.height = 64;
  const cfCtx = cfCanvas.getContext('2d')!;
  cfCtx.fillStyle = '#12161f';
  cfCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      cfCtx.fillStyle = (x + y) % 16 === 0 ? '#242b38' : '#171c26';
      cfCtx.fillRect(x, y, 4, 4);
      cfCtx.fillRect(x + 4, y + 4, 4, 4);
    }
  }
  const carbonFiber = configureTexture(
    new THREE.CanvasTexture(cfCanvas),
    true,
    maxAnisotropy,
    6,
    6
  );

  // 7. Shattered / Cracked Glass Pattern for Crash Damage
  const cgCanvas = document.createElement('canvas');
  cgCanvas.width = 256;
  cgCanvas.height = 256;
  const cgCtx = cgCanvas.getContext('2d')!;
  cgCtx.clearRect(0, 0, 256, 256);
  cgCtx.strokeStyle = 'rgba(226, 240, 255, 0.85)';
  cgCtx.lineWidth = 1.6;
  const cx = 128;
  const cy = 110;
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
    const len = 45 + Math.random() * 80;
    cgCtx.beginPath();
    cgCtx.moveTo(cx, cy);
    const midX = cx + Math.cos(ang) * len * 0.5 + (Math.random() - 0.5) * 14;
    const midY = cy + Math.sin(ang) * len * 0.5 + (Math.random() - 0.5) * 14;
    cgCtx.lineTo(midX, midY);
    cgCtx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    cgCtx.stroke();
  }
  for (let r = 22; r <= 88; r += 22) {
    cgCtx.beginPath();
    cgCtx.arc(cx, cy, r, 0, Math.PI * 2);
    cgCtx.stroke();
  }
  const crackedGlass = new THREE.CanvasTexture(cgCanvas);
  crackedGlass.colorSpace = THREE.SRGBColorSpace;
  crackedGlass.needsUpdate = true;

  // 8. Soft Radial Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 256;
  shCanvas.height = 256;
  const sCtx = shCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 9. Soft glow sprite for sparks
  const spCanvas = document.createElement('canvas');
  spCanvas.width = 64;
  spCanvas.height = 64;
  const spCtx = spCanvas.getContext('2d')!;
  const spGrad = spCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  spGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  spGrad.addColorStop(0.35, 'rgba(251, 191, 36, 0.85)');
  spGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 64, 64);
  const sparkSprite = new THREE.CanvasTexture(spCanvas);
  sparkSprite.colorSpace = THREE.SRGBColorSpace;
  sparkSprite.needsUpdate = true;

  // 10. Soft smoke puff sprite for damaged engine smoke
  const smCanvas = document.createElement('canvas');
  smCanvas.width = 64;
  smCanvas.height = 64;
  const smCtx = smCanvas.getContext('2d')!;
  const smGrad = smCtx.createRadialGradient(32, 32, 3, 32, 32, 30);
  smGrad.addColorStop(0, 'rgba(40, 44, 52, 0.72)');
  smGrad.addColorStop(0.6, 'rgba(55, 62, 74, 0.35)');
  smGrad.addColorStop(1, 'rgba(30, 35, 42, 0)');
  smCtx.fillStyle = smGrad;
  smCtx.fillRect(0, 0, 64, 64);
  const smokeSprite = new THREE.CanvasTexture(smCanvas);
  smokeSprite.colorSpace = THREE.SRGBColorSpace;
  smokeSprite.needsUpdate = true;

  return {
    terrainColor,
    terrainBump,
    runway,
    buildingFacade,
    buildingBump,
    helipad,
    carbonFiber,
    crackedGlass,
    contactShadow,
    sparkSprite,
    smokeSprite,
    dispose: () => {
      terrainColor.dispose();
      terrainBump.dispose();
      runway.dispose();
      buildingFacade.dispose();
      buildingBump.dispose();
      helipad.dispose();
      carbonFiber.dispose();
      crackedGlass.dispose();
      contactShadow.dispose();
      sparkSprite.dispose();
      smokeSprite.dispose();
    },
  };
}
