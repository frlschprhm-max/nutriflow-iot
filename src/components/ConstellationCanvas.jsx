import { useEffect, useRef } from 'react';

/**
 * Interactive Neon-White & Bio-Mint Constellation Canvas
 * Includes twinkling dots, 4-point sparkle stars, soft blurry nebulae,
 * and smooth mouse-proximity reaction.
 */
export default function ConstellationCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let mouseX = -9999;
    let mouseY = -9999;
    let stars = [];

    const buildStars = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(210, Math.max(90, Math.floor((width * height) / 9200)));
      stars = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.24,
        vy: (Math.random() - 0.5) * 0.24,
        ox: 0,
        oy: 0,
        r: Math.random() * 1.7 + 0.45,
        phase: Math.random() * Math.PI * 2,
        isCrossStar: i % 11 === 0,
        tint: i % 5 === 0 ? 'mint' : i % 7 === 0 ? 'cyan' : 'white',
      }));
    };

    const handleMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };

    const handleLeave = () => {
      mouseX = -9999;
      mouseY = -9999;
    };

    buildStars();
    window.addEventListener('resize', buildStars);
    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('mouseleave', handleLeave);

    const drawFourPointStar = (x, y, radius, color, blurColor, alpha) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.shadowColor = blurColor;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      const outer = radius * 3.4;
      const inner = radius * 0.75;
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const dist = i % 2 === 0 ? outer : inner;
        const px = Math.cos(angle) * dist;
        const py = Math.sin(angle) * dist;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const render = (time) => {
      ctx.clearRect(0, 0, width, height);

      // Luminous cursor halo
      if (mouseX > -1000) {
        const grad = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, 290);
        grad.addColorStop(0, 'rgba(124, 245, 200, 0.13)');
        grad.addColorStop(0.45, 'rgba(76, 125, 255, 0.06)');
        grad.addColorStop(1, 'rgba(3, 6, 18, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(mouseX - 290, mouseY - 290, 580, 580);
      }

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.x += s.vx;
        s.y += s.vy;

        if (s.x < -12) s.x = width + 12;
        if (s.x > width + 12) s.x = -12;
        if (s.y < -12) s.y = height + 12;
        if (s.y > height + 12) s.y = -12;

        const currX = s.x + s.ox;
        const currY = s.y + s.oy;
        const dx = currX - mouseX;
        const dy = currY - mouseY;
        const dist = Math.hypot(dx, dy) || 1;
        const interactRadius = 165;

        if (dist < interactRadius) {
          const force = (1 - dist / interactRadius) * 2.7;
          s.ox += (dx / dist) * force;
          s.oy += (dy / dist) * force;
        }

        s.ox *= 0.935;
        s.oy *= 0.935;

        const px = s.x + s.ox;
        const py = s.y + s.oy;
        const twinkle = 0.58 + 0.42 * Math.sin(time * 0.0022 + s.phase);
        const nearCursor = dist < interactRadius;

        const fill =
          s.tint === 'mint'
            ? `rgba(175, 255, 228, ${0.9 * twinkle})`
            : s.tint === 'cyan'
            ? `rgba(165, 205, 255, ${0.85 * twinkle})`
            : `rgba(255, 255, 255, ${0.95 * twinkle})`;
        const shadow =
          s.tint === 'cyan' ? '#7aa2ff' : nearCursor ? '#7cf5c8' : '#d6fff2';

        if (s.isCrossStar) {
          drawFourPointStar(px, py, nearCursor ? s.r * 1.35 : s.r, fill, shadow, twinkle);
        } else {
          ctx.save();
          ctx.beginPath();
          ctx.arc(px, py, nearCursor ? s.r * 1.55 : s.r, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.shadowColor = shadow;
          ctx.shadowBlur = nearCursor ? 16 : 8;
          ctx.fill();
          ctx.restore();
        }
      }

      // Constellation links
      ctx.lineWidth = 0.75;
      for (let i = 0; i < stars.length; i++) {
        const a = stars[i];
        const ax = a.x + a.ox;
        const ay = a.y + a.oy;

        const cd = Math.hypot(ax - mouseX, ay - mouseY);
        if (cd < 145) {
          ctx.strokeStyle = `rgba(124, 245, 200, ${(1 - cd / 145) * 0.38})`;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(mouseX, mouseY);
          ctx.stroke();
        }

        for (let j = i + 1; j < stars.length; j++) {
          const b = stars[j];
          const bx = b.x + b.ox;
          const by = b.y + b.oy;
          const d = Math.hypot(ax - bx, ay - by);
          if (d < 105) {
            ctx.strokeStyle = `rgba(195, 248, 235, ${(1 - d / 105) * 0.16})`;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', buildStars);
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Persistent glowing blurred bio-tech orbs */}
      <div className="absolute -left-32 -top-32 h-[540px] w-[540px] rounded-full bg-[#2fd9a0]/16 blur-[140px]" />
      <div className="absolute -right-32 top-1/4 h-[520px] w-[520px] rounded-full bg-[#4c7dff]/18 blur-[140px]" />
      <div className="absolute bottom-[-140px] left-1/3 h-[460px] w-[460px] rounded-full bg-purple-500/14 blur-[145px]" />
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
}
