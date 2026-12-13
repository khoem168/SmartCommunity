import { useEffect, useRef } from "react";

const VARIANT_CONFIG = {
  hero: {
    gridGapDesktop: 34,
    gridGapMobile: 30,
    nodeDesktop: 46,
    nodeMobile: 20,
    linkDistDesktop: 155,
    linkDistMobile: 115,
    centerClear: 0.78,
    centerY: 0.36,
    interactionRadius: 210,
    showPulses: true,
    gridOpacity: 1,
  },
  auth: {
    gridGapDesktop: 36,
    gridGapMobile: 32,
    nodeDesktop: 40,
    nodeMobile: 18,
    linkDistDesktop: 150,
    linkDistMobile: 110,
    centerClear: 0.58,
    centerY: 0.5,
    interactionRadius: 205,
    showPulses: true,
    gridOpacity: 0.95,
  },
  subtle: {
    gridGapDesktop: 36,
    gridGapMobile: 32,
    nodeDesktop: 26,
    nodeMobile: 12,
    linkDistDesktop: 135,
    linkDistMobile: 95,
    centerClear: 0.72,
    centerY: 0.46,
    interactionRadius: 175,
    showPulses: false,
    gridOpacity: 0.8,
  },
};

function isDarkThemeActive() {
  if (typeof document === "undefined") return false;
  const root = document.documentElement;
  return (
    root.getAttribute("data-theme") === "dark" ||
    root.classList.contains("dark")
  );
}

export default function AntigravityField({
  variant = "hero",
  className = "",
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return undefined;

    const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.hero;
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let dark = isDarkThemeActive();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes = [];
    let ripples = [];
    let rafId = 0;
    let isVisible = true;
    let time = 0;

    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
      lastMove: 0,
    };

    const seedNodes = () => {
      const isMobile = width < 720;
      const count = isMobile ? cfg.nodeMobile : cfg.nodeDesktop;
      const next = [];

      for (let i = 0; i < count; i += 1) {
        // Bias nodes gently toward left & right margins on wide screens to frame the content
        let x;
        if (!isMobile && i < count * 0.72) {
          const onLeft = i % 2 === 0;
          x = onLeft
            ? Math.random() * width * 0.34
            : width - Math.random() * width * 0.34;
        } else {
          x = Math.random() * width;
        }
        const y = Math.random() * height;
        const isHub = i % 6 === 0; // Highlighted "mentor/hub" node with subtle halo ring
        const tone = i % 3; // 0 = Royal Blue, 1 = Sky Blue, 2 = Soft Indigo

        next.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 0.28,
          vy: (Math.random() - 0.5) * 0.24,
          ox: 0,
          oy: 0,
          r: isHub ? 3.2 : 1.7 + Math.random() * 1.1,
          isHub,
          tone,
          phase: Math.random() * Math.PI * 2,
        });
      }
      nodes = next;
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));
      if (nextW === width && nextH === height) return;

      width = nextW;
      height = nextH;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedNodes();
    };

    const computeCenterMask = (x, y) => {
      if (!cfg.centerClear) return 1;
      const isMobile = width < 720;
      const cx = width * 0.5;
      const cy = height * (isMobile && variant === "hero" ? 0.22 : cfg.centerY);
      const rx = Math.max(160, width * (isMobile ? 0.44 : 0.3));
      const ry = Math.max(
        115,
        height *
          (isMobile && variant === "hero"
            ? 0.17
            : variant === "auth"
              ? 0.35
              : 0.28)
      );
      const clearStrength = isMobile && variant === "hero" ? 0.88 : cfg.centerClear;
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = Math.hypot(nx, ny);
      if (d >= 1.25) return 1;
      if (d <= 0.45) return 1 - clearStrength;
      const t = (d - 0.45) / 0.8;
      const smooth = t * t * (3 - 2 * t);
      return 1 - clearStrength * (1 - smooth);
    };

    const getToneRgb = (tone) => {
      if (dark) {
        if (tone === 1) return "56, 189, 248"; // Sky 400
        if (tone === 2) return "129, 140, 248"; // Indigo 400
        return "96, 165, 250"; // Blue 400
      }
      if (tone === 1) return "14, 165, 233"; // Sky 500
      if (tone === 2) return "79, 70, 229"; // Indigo 600
      return "37, 99, 235"; // Royal Blue 600
    };

    const renderFrame = (dt) => {
      time += dt;
      ctx.clearRect(0, 0, width, height);

      const isMobile = width < 720;
      const now = performance.now();
      const pointerFresh = pointer.active && now - pointer.lastMove < 5000;

      // Smooth autonomous scanning glow wave (keeps idle desktop & mobile gently alive)
      const autoX = width * (0.5 + 0.36 * Math.cos(time * 0.34));
      const autoY = height * (0.45 + 0.26 * Math.sin(time * 0.48));
      const focusX = pointerFresh ? pointer.x : autoX;
      const focusY = pointerFresh ? pointer.y : autoY;

      // 1. Subtle Top-Edge Ambient Tech Spotlight under cursor
      if (pointerFresh) {
        const spot = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          4,
          pointer.x,
          pointer.y,
          cfg.interactionRadius * 1.15
        );
        if (dark) {
          spot.addColorStop(0, "rgba(59, 130, 246, 0.14)");
          spot.addColorStop(0.5, "rgba(99, 102, 241, 0.05)");
          spot.addColorStop(1, "rgba(59, 130, 246, 0)");
        } else {
          spot.addColorStop(0, "rgba(37, 99, 235, 0.085)");
          spot.addColorStop(0.5, "rgba(14, 165, 233, 0.03)");
          spot.addColorStop(1, "rgba(37, 99, 235, 0)");
        }
        ctx.fillStyle = spot;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, cfg.interactionRadius * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Precision Architectural Dot Matrix with Magnetic Ripple Wave
      const gap = isMobile ? cfg.gridGapMobile : cfg.gridGapDesktop;
      const cols = Math.ceil(width / gap) + 1;
      const rows = Math.ceil(height / gap) + 1;
      const offsetX = (width - (cols - 1) * gap) * 0.5;
      const offsetY = (height - (rows - 1) * gap) * 0.5;
      const gridRad = cfg.interactionRadius * 0.95;
      const gridRadSq = gridRad * gridRad;
      const baseGridRgb = dark ? "148, 163, 184" : "100, 116, 139";
      const activeGridRgb = dark ? "96, 165, 250" : "37, 99, 235";

      for (let r = 0; r < rows; r += 1) {
        const gy = offsetY + r * gap;
        // Soft vertical edge fade
        const vFade = Math.min(1, gy / 70, (height - gy) / 90);
        if (vFade <= 0.05) continue;

        for (let c = 0; c < cols; c += 1) {
          const gx = offsetX + c * gap;
          const hFade = Math.min(1, gx / 60, (width - gx) / 60);
          const edgeFade = Math.max(0, Math.min(vFade, hFade));
          if (edgeFade <= 0.05) continue;

          const dx = gx - focusX;
          const dy = gy - focusY;
          const d2 = dx * dx + dy * dy;

          let boost = 0;
          let shiftX = 0;
          let shiftY = 0;
          if (d2 < gridRadSq) {
            const dist = Math.sqrt(d2);
            const f = 1 - dist / gridRad;
            boost = pointerFresh ? f : f * 0.42;
            if (pointerFresh && dist > 1) {
              const swell = f * f * 5.5;
              shiftX = (dx / dist) * swell;
              shiftY = (dy / dist) * swell;
            }
          }

          // Click shockwave impulse on dot matrix
          for (let ri = 0; ri < ripples.length; ri += 1) {
            const rp = ripples[ri];
            const rd = Math.hypot(gx - rp.x, gy - rp.y);
            const band = Math.abs(rd - rp.r);
            if (band < 48) {
              boost = Math.max(boost, (1 - band / 48) * rp.alpha * 0.95);
            }
          }

          const centerFade = computeCenterMask(gx, gy);
          const baseAlpha =
            (dark ? 0.15 : 0.21) * cfg.gridOpacity * edgeFade * (0.42 + 0.58 * centerFade);
          const finalAlpha = Math.min(0.68, baseAlpha + boost * (dark ? 0.46 : 0.42));
          const dotRadius = 1.1 + boost * 1.2;

          ctx.fillStyle =
            boost > 0.14
              ? `rgba(${activeGridRgb}, ${finalAlpha.toFixed(3)})`
              : `rgba(${baseGridRgb}, ${finalAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(gx + shiftX, gy + shiftY, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Update & Draw Click/Tap Concentric Tech Ripples
      if (ripples.length > 0) {
        const nextRipples = [];
        for (let i = 0; i < ripples.length; i += 1) {
          const rp = ripples[i];
          rp.r += dt * 420;
          rp.alpha -= dt * 0.95;
          if (rp.alpha > 0.02 && rp.r < rp.maxR) {
            nextRipples.push(rp);
            ctx.save();
            ctx.strokeStyle = dark
              ? `rgba(96, 165, 250, ${(rp.alpha * 0.24).toFixed(3)})`
              : `rgba(37, 99, 235, ${(rp.alpha * 0.18).toFixed(3)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        ripples = nextRipples;
      }

      // 4. Living Peer-to-Peer Skill Network Nodes & Knowledge Flow Links
      const linkDist = isMobile ? cfg.linkDistMobile : cfg.linkDistDesktop;
      const linkDistSq = linkDist * linkDist;
      const pointerRadSq = cfg.interactionRadius * cfg.interactionRadius;
      const drawPositions = [];

      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        if (!reducedMotion) {
          n.x += n.vx + Math.sin(time * 0.55 + n.phase) * 0.1;
          n.y += n.vy + Math.cos(time * 0.48 + n.phase) * 0.08;

          if (n.x < 12) {
            n.x = 12;
            n.vx = Math.abs(n.vx);
          } else if (n.x > width - 12) {
            n.x = width - 12;
            n.vx = -Math.abs(n.vx);
          }
          if (n.y < 12) {
            n.y = 12;
            n.vy = Math.abs(n.vy);
          } else if (n.y > height - 12) {
            n.y = height - 12;
            n.vy = -Math.abs(n.vy);
          }
        }

        let targetOx = 0;
        let targetOy = 0;
        let boost = 0;

        if (pointerFresh) {
          const dx = n.x - pointer.x;
          const dy = n.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < pointerRadSq && d2 > 1) {
            const dist = Math.sqrt(d2);
            const f = 1 - dist / cfg.interactionRadius;
            boost = f;
            // Subtle magnetic attraction toward cursor (like connecting peers!)
            const pull = f * 14;
            targetOx = -(dx / dist) * pull * 0.35;
            targetOy = -(dy / dist) * pull * 0.35;
          }
        }

        n.ox += (targetOx - n.ox) * 0.1;
        n.oy += (targetOy - n.oy) * 0.1;
        const drawX = n.x + n.ox;
        const drawY = n.y + n.oy;
        const mask = computeCenterMask(drawX, drawY);
        drawPositions.push({ x: drawX, y: drawY, boost, mask, node: n });
      }

      // Draw crisp hairline network connections + traveling knowledge pulses
      const lineRgb = dark ? "96, 165, 250" : "37, 99, 235";
      ctx.save();
      ctx.lineWidth = 1;

      for (let i = 0; i < drawPositions.length; i += 1) {
        const a = drawPositions[i];
        for (let j = i + 1; j < drawPositions.length; j += 1) {
          const b = drawPositions[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < linkDistSq) {
            const fade = 1 - Math.sqrt(d2) / linkDist;
            const pairMask = Math.min(a.mask, b.mask);
            const pairBoost = Math.max(a.boost, b.boost);
            const alpha =
              fade *
              ((dark ? 0.19 : 0.19) + pairBoost * (dark ? 0.28 : 0.25)) *
              pairMask;

            if (alpha > 0.015) {
              ctx.strokeStyle = `rgba(${lineRgb}, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();

              // Delicate traveling data-pulse along select hub edges
              if (
                cfg.showPulses &&
                !reducedMotion &&
                (a.node.isHub || pairBoost > 0.35) &&
                (i + j) % 4 === 0 &&
                fade > 0.32
              ) {
                const progress = (time * 0.38 + (i * 0.17 + j * 0.11)) % 1;
                const px = a.x + (b.x - a.x) * progress;
                const py = a.y + (b.y - a.y) * progress;
                ctx.fillStyle = `rgba(${lineRgb}, ${Math.min(0.75, alpha * 3.1).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(px, py, 1.65, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }

        // Delicate cursor connection lines to nearest nodes
        if (pointerFresh && a.boost > 0.25 && a.mask > 0.25) {
          const alpha = a.boost * (dark ? 0.28 : 0.2) * a.mask;
          ctx.strokeStyle = `rgba(${lineRgb}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Draw luminous Skill-Network Nodes
      for (let i = 0; i < drawPositions.length; i += 1) {
        const { x, y, boost, mask, node } = drawPositions[i];
        const rgb = getToneRgb(node.tone);
        const pulse = 0.82 + 0.18 * Math.sin(time * 1.6 + node.phase);
        const alpha = Math.min(
          0.94,
          ((dark ? 0.58 : 0.6) * pulse + boost * 0.42) * mask
        );
        if (alpha <= 0.03) continue;

        const rad = node.r * (1 + boost * 0.45);

        // Outer translucent halo ring on hub nodes or hovered nodes
        if (node.isHub || boost > 0.35) {
          ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.32).toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(x, y, rad + 4 + Math.sin(time * 2 + node.phase) * 1.1, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const handlePointerMove = (e) => {
      if (!isVisible) return;
      const rect = canvas.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const inside =
        localX >= -80 &&
        localX <= rect.width + 80 &&
        localY >= -80 &&
        localY <= rect.height + 80;
      if (inside) {
        pointer.x = localX;
        pointer.y = localY;
        pointer.active = true;
        pointer.lastMove = performance.now();
      } else {
        pointer.active = false;
      }
    };

    const handlePointerDown = (e) => {
      if (!isVisible || reducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      if (
        localX >= 0 &&
        localX <= rect.width &&
        localY >= 0 &&
        localY <= rect.height
      ) {
        ripples.push({
          x: localX,
          y: localY,
          r: 10,
          maxR: Math.max(width, height) * 0.45,
          alpha: 0.85,
        });
        if (ripples.length > 3) ripples.shift();
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    resize();

    let lastTs = performance.now();
    const tick = (now) => {
      if (!isVisible || document.visibilityState === "hidden") {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      renderFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reducedMotion) {
        renderFrame(0);
        return;
      }
      if (!rafId && isVisible && document.visibilityState !== "hidden") {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") stopLoop();
      else startLoop();
    };

    const themeObserver = new MutationObserver(() => {
      const nextDark = isDarkThemeActive();
      if (nextDark !== dark) {
        dark = nextDark;
        if (reducedMotion) renderFrame(0);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
      resizeObserver = new ResizeObserver(() => {
        resize();
        if (reducedMotion) renderFrame(0);
      });
      resizeObserver.observe(canvas.parentElement);
    }

    let intersectionObserver = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isVisible = Boolean(entry && entry.isIntersecting);
          if (isVisible) startLoop();
          else stopLoop();
        },
        { threshold: 0.01 }
      );
      intersectionObserver.observe(canvas);
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    startLoop();

    return () => {
      stopLoop();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      themeObserver.disconnect();
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      className={`antigravity-field-canvas antigravity-field--${variant} ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
