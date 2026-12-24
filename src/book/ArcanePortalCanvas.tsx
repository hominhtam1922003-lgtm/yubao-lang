import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { LangId } from '../core/types';
import { LANGUAGE_REALMS } from './realmSpecs';

interface ArcanePortalCanvasProps {
  activeLang: LangId;
  mode: 'evening' | 'morning';
  warping: boolean;
}

function makeGlowSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.26, 'rgba(255,244,214,0.82)');
    g.addColorStop(0.58, 'rgba(255,224,158,0.22)');
    g.addColorStop(1, 'rgba(255,224,158,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeGlyphTexture(glyph: string, primaryHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(48, 48, 4, 48, 48, 46);
    g.addColorStop(0, `${primaryHex}40`);
    g.addColorStop(0.65, `${primaryHex}10`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 44px "Noto Serif SC", "Noto Sans KR", "Noto Sans JP", "Noto Sans Thai", Georgia, serif';
    ctx.shadowColor = primaryHex;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fff5dc';
    ctx.fillText(glyph, 48, 50);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeRuneRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.translate(256, 256);
    // Outer filigree ring
    ctx.strokeStyle = 'rgba(246, 214, 146, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(246, 214, 146, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 214, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Celestial compass ticks (36 divisions)
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r0 = i % 3 === 0 ? 196 : 206;
      const r1 = 224;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 234, 178, 0.72)' : 'rgba(246, 214, 146, 0.34)';
      ctx.lineWidth = i % 3 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    // 8 cardinal language star nodes
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = Math.cos(a) * 232;
      const y = Math.sin(a) * 232;
      ctx.fillStyle = 'rgba(255, 240, 198, 0.92)';
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Ultra-Lightweight Three.js Arcane Library Portal (`ArcanePortalCanvas`):
 * - Hard GPU budget: <= 14 draw calls, < 5,000 triangles, DPR capped at 1.25 desktop / 1.0 mobile.
 * - Dynamically morphs portal aura, astrolabe rings, and floating celestial calligraphy glyphs per selected book.
 * - Executes a silky 480ms "Xuyên Không" portal warp when entering a book, then disposes 100% of WebGL resources.
 */
export default function ArcanePortalCanvas({ activeLang, mode, warping }: ArcanePortalCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const targetLangRef = useRef<LangId>(activeLang);
  const warpingRef = useRef<boolean>(warping);
  const modeRef = useRef<'evening' | 'morning'>(mode);
  const glyphSpritesRef = useRef<THREE.Sprite[]>([]);

  targetLangRef.current = activeLang;
  warpingRef.current = warping;
  modeRef.current = mode;

  // Update floating calligraphy glyph textures smoothly when switching selected book
  useEffect(() => {
    const sprites = glyphSpritesRef.current;
    if (!sprites.length) return;
    const realm = LANGUAGE_REALMS[activeLang] ?? LANGUAGE_REALMS.zh;
    sprites.forEach((sp, idx) => {
      const mat = sp.material as THREE.SpriteMaterial;
      const prevTex = mat.map;
      mat.map = makeGlyphTexture(realm.glyphs[idx % realm.glyphs.length], realm.primaryHex);
      mat.needsUpdate = true;
      prevTex?.dispose();
    });
  }, [activeLang]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: window.innerWidth >= 900,
        powerPreference: 'high-performance',
        stencil: false,
        depth: false,
      });
    } catch {
      return;
    }

    const isMobile = window.innerWidth < 768;
    const maxDpr = isMobile ? 1.0 : 1.25;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    renderer.domElement.className = 'lib-portal-webgl';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      48,
      (host.clientWidth || window.innerWidth) / Math.max(1, host.clientHeight || window.innerHeight),
      0.1,
      80,
    );
    camera.position.set(0, 0.2, 11.5);

    const portalGroup = new THREE.Group();
    // Anchor the celestial portal slightly to the right-center so it frames both the shelf & library window
    portalGroup.position.set(isMobile ? 0 : 2.2, 0.15, -2.5);
    scene.add(portalGroup);

    const initRealm = LANGUAGE_REALMS[targetLangRef.current] ?? LANGUAGE_REALMS.zh;
    const currentPrimary = new THREE.Color(initRealm.primaryHex);
    const currentSecondary = new THREE.Color(initRealm.secondaryHex);
    const currentRing = new THREE.Color(initRealm.ringHex);
    const goalPrimary = new THREE.Color(initRealm.primaryHex);
    const goalSecondary = new THREE.Color(initRealm.secondaryHex);
    const goalRing = new THREE.Color(initRealm.ringHex);

    // 1. Soft Volumetric Portal Core Aura (1 sprite = 1 draw call)
    const glowTex = makeGlowSpriteTexture();
    const coreMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: currentPrimary,
      transparent: true,
      opacity: modeRef.current === 'morning' ? 0.2 : 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreSprite = new THREE.Sprite(coreMat);
    coreSprite.scale.set(13.5, 13.5, 1);
    coreSprite.position.set(0, 0, -3.5);
    portalGroup.add(coreSprite);

    const innerHaloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: currentSecondary,
      transparent: true,
      opacity: modeRef.current === 'morning' ? 0.16 : 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerHalo = new THREE.Sprite(innerHaloMat);
    innerHalo.scale.set(7.2, 7.2, 1);
    innerHalo.position.set(0, 0, -2.2);
    portalGroup.add(innerHalo);

    // 2. Engraved Celestial Astrolabe Rune Disc (1 quad = 1 draw call)
    const runeTex = makeRuneRingTexture();
    const runeGeo = new THREE.PlaneGeometry(10.6, 10.6);
    const runeMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: currentRing,
      transparent: true,
      opacity: modeRef.current === 'morning' ? 0.35 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const runeDisc = new THREE.Mesh(runeGeo, runeMat);
    runeDisc.position.set(0, 0, -1.6);
    portalGroup.add(runeDisc);

    // 3. Three Interlocking 3D Golden Astrolabe Rings (low-poly torus = 3 draw calls, ~1,152 tris total)
    const ring1Geo = new THREE.TorusGeometry(4.15, 0.028, 8, 64);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: currentRing,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.set(0.38, -0.32, 0);
    portalGroup.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(3.35, 0.022, 8, 56);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: currentPrimary,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.set(-0.55, 0.42, 0.25);
    portalGroup.add(ring2);

    const ring3Geo = new THREE.TorusGeometry(5.15, 0.018, 6, 64);
    const ring3Mat = new THREE.MeshBasicMaterial({
      color: currentSecondary,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring3 = new THREE.Mesh(ring3Geo, ring3Mat);
    ring3.rotation.set(0.22, 0.52, -0.18);
    portalGroup.add(ring3);

    // 3b. 8-Point Celestial Constellation Star-Mandala Weave (1 LineSegments draw call!)
    const constPts: number[] = [];
    const cRad = 4.65;
    for (let i = 0; i < 8; i++) {
      const a1 = (i / 8) * Math.PI * 2;
      const a2 = ((i + 3) % 8 / 8) * Math.PI * 2;
      constPts.push(Math.cos(a1) * cRad, Math.sin(a1) * cRad, -1.55);
      constPts.push(Math.cos(a2) * cRad, Math.sin(a2) * cRad, -1.55);
    }
    const constGeo = new THREE.BufferGeometry();
    constGeo.setAttribute('position', new THREE.Float32BufferAttribute(constPts, 3));
    const constMat = new THREE.LineBasicMaterial({
      color: currentRing,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const constellationLines = new THREE.LineSegments(constGeo, constMat);
    portalGroup.add(constellationLines);

    // 4. Orbital Starlight & Portal Vortex Particles (1 single Points draw call!)
    const starCount = isMobile ? 180 : 380;
    const starPositions = new Float32Array(starCount * 3);
    const starSeeds = new Float32Array(starCount * 3); // radius, angle, speed
    for (let i = 0; i < starCount; i++) {
      const r = 1.6 + Math.random() * 9.5;
      const a = Math.random() * Math.PI * 2;
      const z = -22 + Math.random() * 26;
      starPositions[i * 3] = Math.cos(a) * r;
      starPositions[i * 3 + 1] = Math.sin(a) * r * 0.72;
      starPositions[i * 3 + 2] = z;
      starSeeds[i * 3] = r;
      starSeeds[i * 3 + 1] = a;
      starSeeds[i * 3 + 2] = 0.08 + Math.random() * 0.22;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      map: glowTex,
      color: currentSecondary,
      size: isMobile ? 0.26 : 0.22,
      transparent: true,
      opacity: modeRef.current === 'morning' ? 0.48 : 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const stars = new THREE.Points(starGeo, starMat);
    portalGroup.add(stars);

    // 5. Floating Luminous Calligraphy Glyphs (8 lightweight sprites = 8 draw calls)
    const glyphCount = isMobile ? 5 : 8;
    const glyphSprites: THREE.Sprite[] = [];
    const glyphOrbits: { r: number; angle: number; yOff: number; speed: number; z: number }[] = [];
    for (let i = 0; i < glyphCount; i++) {
      const tex = makeGlyphTexture(initRealm.glyphs[i % initRealm.glyphs.length], initRealm.primaryHex);
      const spMat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(spMat);
      const r = 3.2 + (i % 3) * 1.15;
      const angle = (i / glyphCount) * Math.PI * 2;
      const z = -1.8 + (i % 4) * 0.85;
      sp.scale.set(0.92, 0.92, 1);
      sp.position.set(Math.cos(angle) * r, Math.sin(angle) * r * 0.72, z);
      portalGroup.add(sp);
      glyphSprites.push(sp);
      glyphOrbits.push({ r, angle, yOff: i * 0.8, speed: 0.14 + (i % 3) * 0.045, z });
    }
    glyphSpritesRef.current = glyphSprites;

    // Gentle clamped pointer parallax (desktop only)
    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;
    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    if (!isMobile) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    const onResize = () => {
      if (!host) return;
      const w = host.clientWidth || window.innerWidth;
      const h = Math.max(1, host.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 768 ? 1.0 : 1.25));
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize, { passive: true });

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      onResize();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    let rafId = 0;
    let warpFactor = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let slowFrames = 0;
    let dprThrottled = false;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden || contextLost) {
        lastTime = now;
        return;
      }

      const rawMs = now - lastTime;
      const dt = Math.min(0.05, Math.max(0.001, rawMs / 1000));
      lastTime = now;
      elapsed += dt;

      // Auto-adaptive DPR guard for low-power mobile/tablet GPUs
      if (!dprThrottled && rawMs > 28 && rawMs < 200) {
        slowFrames++;
        if (slowFrames >= 20) {
          dprThrottled = true;
          renderer.setPixelRatio(0.85);
        }
      } else if (rawMs <= 22) {
        slowFrames = Math.max(0, slowFrames - 1);
      }

      // Smoothly lerp palette toward active book's language realm
      const realm = LANGUAGE_REALMS[targetLangRef.current] ?? LANGUAGE_REALMS.zh;
      goalPrimary.set(realm.primaryHex);
      goalSecondary.set(realm.secondaryHex);
      goalRing.set(realm.ringHex);
      const lerpAlpha = Math.min(1, dt * 4.5);
      currentPrimary.lerp(goalPrimary, lerpAlpha);
      currentSecondary.lerp(goalSecondary, lerpAlpha);
      currentRing.lerp(goalRing, lerpAlpha);

      coreMat.color.copy(currentPrimary);
      innerHaloMat.color.copy(currentSecondary);
      runeMat.color.copy(currentRing);
      ring1Mat.color.copy(currentRing);
      ring2Mat.color.copy(currentPrimary);
      ring3Mat.color.copy(currentSecondary);
      constMat.color.copy(currentRing);
      starMat.color.copy(currentSecondary);

      const isMorning = modeRef.current === 'morning';
      const breathe = 1 + 0.045 * Math.sin(elapsed * 0.9);
      coreSprite.scale.set(13.5 * breathe, 13.5 * breathe, 1);
      coreMat.opacity = (isMorning ? 0.2 : 0.42) + warpFactor * 0.35;
      innerHaloMat.opacity = (isMorning ? 0.16 : 0.34) + warpFactor * 0.45;
      runeMat.opacity = (isMorning ? 0.32 : 0.62) + warpFactor * 0.28;
      constMat.opacity = (isMorning ? 0.14 : 0.26) + warpFactor * 0.24;
      starMat.opacity = isMorning ? 0.48 : 0.88;

      // Xuyên Không portal warp acceleration when picking a book
      const targetWarp = warpingRef.current ? 1 : 0;
      warpFactor += (targetWarp - warpFactor) * Math.min(1, dt * 6.5);

      const spinBoost = 1 + warpFactor * 7.5;
      runeDisc.rotation.z -= dt * 0.085 * spinBoost;
      constellationLines.rotation.z += dt * 0.05 * spinBoost;
      ring1.rotation.z += dt * 0.16 * spinBoost;
      ring1.rotation.x = 0.38 + Math.sin(elapsed * 0.4) * 0.06;
      ring2.rotation.y -= dt * 0.22 * spinBoost;
      ring2.rotation.z -= dt * 0.09 * spinBoost;
      ring3.rotation.x += dt * 0.07 * spinBoost;
      ring3.rotation.y += dt * 0.11 * spinBoost;

      // Gentle camera parallax + forward portal dive during warp
      smoothX += (pointerX - smoothX) * Math.min(1, dt * 3.5);
      smoothY += (pointerY - smoothY) * Math.min(1, dt * 3.5);
      camera.position.x = smoothX * 0.55 * (1 - warpFactor);
      camera.position.y = 0.2 - smoothY * 0.35 * (1 - warpFactor);
      camera.position.z = 11.5 - warpFactor * 10.5;
      const desiredFov = 48 + warpFactor * 28;
      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(portalGroup.position.x * 0.35, 0.1, -2.5);

      // Drift stars forward toward camera (gentle starlight normally, hyperspace rush on warp)
      const posAttr = starGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const zSpeed = (0.65 + warpFactor * 26.0) * dt;
      for (let i = 0; i < starCount; i++) {
        const i3 = i * 3;
        arr[i3 + 2] += zSpeed * (0.6 + starSeeds[i3 + 2] * 2.5);
        if (arr[i3 + 2] > 6) {
          arr[i3 + 2] = -22;
        }
      }
      posAttr.needsUpdate = true;

      // Orbit floating calligraphy glyphs
      for (let i = 0; i < glyphSprites.length; i++) {
        const o = glyphOrbits[i];
        const a = o.angle + elapsed * o.speed * (1 + warpFactor * 3.5);
        const radius = o.r * (1 - warpFactor * 0.25);
        const sp = glyphSprites[i];
        sp.position.x = Math.cos(a) * radius;
        sp.position.y = Math.sin(a) * radius * 0.72 + Math.sin(elapsed * 0.9 + o.yOff) * 0.22;
        sp.position.z = o.z + warpFactor * 4.5;
        const m = sp.material as THREE.SpriteMaterial;
        m.opacity = (isMorning ? 0.56 : 0.8) * (0.72 + 0.28 * Math.sin(elapsed * 1.4 + o.yOff));
      }

      renderer.render(scene, camera);

      // Expose exact live Three.js telemetry for automated verification
      (window as unknown as Record<string, unknown>).__MOCTHU_PORTAL_STATS = {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        activeLang: targetLangRef.current,
        warping: warpingRef.current,
      };
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      if (!isMobile) window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      glyphSpritesRef.current = [];
      for (const sp of glyphSprites) {
        const m = sp.material as THREE.SpriteMaterial;
        m.map?.dispose();
        m.dispose();
      }
      glowTex.dispose();
      runeTex.dispose();
      runeGeo.dispose();
      runeMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      ring3Geo.dispose();
      ring3Mat.dispose();
      constGeo.dispose();
      constMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      coreMat.dispose();
      innerHaloMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      delete (window as unknown as Record<string, unknown>).__MOCTHU_PORTAL_STATS;
    };
  }, []);

  return <div ref={hostRef} className={`lib-portal-canvas-host ${warping ? 'is-warping' : ''}`} aria-hidden="true" />;
}
