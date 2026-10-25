"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

import { HeroModules, HERO_MODULE_COUNT } from "./hero-modules";

type CursorParticle = {
  ox: number;
  oy: number;
  hot: number;
  ring: number;
  seed: number;
};

const industries = [
  {
    eyebrow: "OUR FIRST PRODUCT",
    first: "Restaurant",
    second: "POS",
    detail: "Orders, service and daily operations.",
    status: "IN DEVELOPMENT",
  },
  {
    eyebrow: "THE TEXZORA PRODUCT FAMILY",
    first: "HR",
    second: "Management",
    detail: "Software for people and workplaces.",
    status: "PLACEHOLDER CONCEPT",
  },
  {
    eyebrow: "THE TEXZORA PRODUCT FAMILY",
    first: "Retail",
    second: "POS",
    detail: "Software for shops and everyday sales.",
    status: "PLACEHOLDER CONCEPT",
  },
  {
    eyebrow: "THE TEXZORA PRODUCT FAMILY",
    first: "Hotel",
    second: "Management",
    detail: "A system for hospitality operations.",
    status: "PLACEHOLDER CONCEPT",
  },
  {
    eyebrow: "THE TEXZORA PRODUCT FAMILY",
    first: "Gym",
    second: "Management",
    detail: "A system for fitness businesses.",
    status: "PLACEHOLDER CONCEPT",
  },
  {
    eyebrow: "THE TEXZORA PRODUCT FAMILY",
    first: "Inventory",
    second: "Management",
    detail: "A system for stock and purchasing.",
    status: "PLACEHOLDER CONCEPT",
  },
];

/** Left-side arrivals gather at TexZora; ordered rows carry the flow onward. */
export function HeroNetwork() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorGlowRef = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);
  const [industryIndex, setIndustryIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [activeModule, setActiveModule] = useState(0);
  const moduleStepRef = useRef(0);
  const industry = industries[industryIndex];

  useEffect(() => {
    if (paused) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;
    const configure = () => {
      clearInterval(timer);
      if (!preference.matches)
        timer = setInterval(() => {
          if (!document.hidden)
            setIndustryIndex((index) => (index + 1) % industries.length);
        }, 4800);
    };
    configure();
    preference.addEventListener("change", configure);
    return () => {
      clearInterval(timer);
      preference.removeEventListener("change", configure);
    };
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const scene = canvas.parentElement;
    if (!scene) return;
    const hero = canvas.closest<HTMLElement>(".cloud-hero");
    const cursorGlow = cursorGlowRef.current;
    if (cursorGlow) cursorGlow.style.opacity = "0";
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mouse = { x: 0, y: 0, on: false };
    const pointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || paused || motion.matches) return;
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      mouse.on = true;
      if (hero && cursorGlow) {
        const bounds = hero.getBoundingClientRect();
        cursorGlow.style.setProperty("--cursor-x", `${event.clientX - bounds.left}px`);
        cursorGlow.style.setProperty("--cursor-y", `${event.clientY - bounds.top}px`);
        cursorGlow.style.opacity = "1";
      }
    };
    const pointerLeave = () => {
      mouse.on = false;
      if (cursorGlow) cursorGlow.style.opacity = "0";
    };
    hero?.addEventListener("pointermove", pointerMove, { passive: true });
    hero?.addEventListener("pointerleave", pointerLeave);

    const noise = (seed: number) => {
      const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return value - Math.floor(value);
    };
    const arrivals = Array.from({ length: 1450 }, (_, i) => ({
      phase: noise(i + 1),
      spread: noise(i + 71) * 2 - 1,
      lane: (i % 13) - 6,
      speed: 0.75 + noise(i + 109) * 0.5,
      blue: noise(i + 14) > 0.55,
      size: 2.6 + noise(i + 36) * 1.1,
      ox: 0,
      oy: 0,
      hot: 0,
      ring: 6 + noise(i + 203) * 40,
      seed: noise(i + 307) * Math.PI * 2,
    }));
    const streamParticles = new Map<string, CursorParticle & { frame: number }>();
    let frame = 0;
    let lastDrawTime = elapsedRef.current;
    let cursorX = 0, cursorY = 0, cursorOn = false;

    let width = 0,
      height = 0,
      topPadding = 0,
      sceneHeight = 0,
      sceneWidth = 0,
      sceneLeft = 0,
      compact = false;
    let streamRows: number[] = [];
    let animation = 0,
      previous = 0,
      elapsed = elapsedRef.current,
      visible = true;

    // Use the same angled square for loose arrivals and the ordered stream.
    const drawPixel = (x: number, y: number, size: number) => {
      const half = size / 2;
      const along = half * 0.94;
      const across = half * 0.342;
      context.beginPath();
      context.moveTo(x - along + across, y - along - across);
      context.lineTo(x + along + across, y - along + across);
      context.lineTo(x + along - across, y + along + across);
      context.lineTo(x - along - across, y + along - across);
      context.closePath();
      context.fill();
    };

    // The prototype's spring-to-ring interaction, shared by both pixel fields.
    const drawParticle = (
      x: number, y: number, size: number, blue: boolean, alpha: number,
      particle: CursorParticle, seconds: number, dt: number,
    ) => {
      let tx = 0, ty = 0, near = 0;
      if (cursorOn) {
        const dx = cursorX - x, dy = cursorY - y;
        const distance = Math.hypot(dx, dy);
        if (distance < 190) {
          near = 1 - distance / 190;
          const pull = 0.35 + 0.65 * near;
          tx = (dx + Math.cos(particle.seed * 3 + seconds * 0.6) * particle.ring) * pull;
          ty = (dy + Math.sin(particle.seed * 3 + seconds * 0.6) * particle.ring) * pull;
        }
      }
      const ease = 1 - Math.exp(-(near ? 7 : 3.2) * dt);
      particle.ox += (tx - particle.ox) * ease;
      particle.oy += (ty - particle.oy) * ease;
      particle.hot += (near - particle.hot) * ease;
      context.globalAlpha = Math.min(1, alpha + particle.hot * 0.5);
      context.fillStyle = particle.hot > 0.12 ? "#c5e3ff" : blue ? "#4c92ff" : "#d6e5ff";
      drawPixel(x + particle.ox, y + particle.oy, size);
    };

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height);
      const dt = Math.min(0.07, Math.max(0, (time - lastDrawTime) / 1000));
      lastDrawTime = time;
      const seconds = time / 1000;
      const flowTime = time * 2;
      frame++;
      cursorOn = mouse.on && !motion.matches && !paused;
      if (cursorOn) {
        const bounds = canvas.getBoundingClientRect();
        cursorX = mouse.x - bounds.left;
        cursorY = mouse.y - bounds.top;
      }
      const centerY = streamRows[0] ?? topPadding + sceneHeight * 0.61;
      const gateX = sceneLeft + (compact ? 0 : sceneWidth * 0.42);
      const stageX = sceneLeft + (compact ? 12 : sceneWidth * 0.46);
      const endX = sceneLeft + sceneWidth - (compact ? 0 : 36);
      const tileWidth = (endX - stageX) / (compact && sceneWidth < 560 ? 3 : HERO_MODULE_COUNT);
      const step = compact ? Math.max(4, Math.min(6, tileWidth / 21)) : Math.max(6.5, Math.min(8, tileWidth / 21));
      const pixelScale = compact ? 0.65 : 1;
      const laneStep = step;
      const drift = (flowTime * 0.022) % step;
      const passedColumns = Math.floor((flowTime * 0.022) / step);
      const cycleDuration = HERO_MODULE_COUNT * 2200;
      const pulseX =
        gateX + ((time % cycleDuration) / cycleDuration) * (width - gateX + 120) - 60;

      // Left-side arrivals narrow into the company gateway.
      for (const point of arrivals) {
        if (compact && point.phase > 0.5) continue;
        const progress = (point.phase + flowTime * 0.000045 * point.speed) % 1;
        const x = -90 + progress * (gateX + 104);
        const convergence = Math.pow(
          Math.max(0, 1 - (x + 90) / (gateX + 90)),
          1.3,
        );
        const wave =
          Math.sin(progress * 7.5 + flowTime * 0.0006 + point.phase * 5) * 42 +
          Math.sin(progress * 15 - flowTime * 0.00025 + point.spread * 4) * 14;
        const y =
          centerY +
          point.lane * laneStep +
          convergence * (point.spread * sceneHeight * 0.94 + wave);
        const fade = Math.min(1, Math.max(0, (gateX + 16 - x) / 32));
        drawParticle(x, y, point.size * pixelScale, point.blue, (0.38 + (1 - convergence) * 0.4) * fade, point, seconds, dt);
      }

      // One shared phase keeps every row aligned in a continuous moving grid.
      // Wrap the phase by one cell, rather than wrapping individual particles.
      const columns = Math.ceil((width - gateX) / step) + 2;
      for (const [rowIndex, rowCenter] of streamRows.entries()) {
        for (let row = -5; row <= 5; row++) {
          for (let column = 0; column < columns; column++) {
            const x = gateX - step + column * step + drift;
            if (x < gateX || x > width) continue;
            const y = rowCenter + row * laneStep;
            const pulse = Math.exp(-Math.pow((x - pulseX) / 85, 2));
            const edgeFade = 1 - Math.abs(row) * 0.045;
            const particleSeed = (column - passedColumns) * 31 + row * 53;
            const variation = noise(particleSeed);
            const key = `${rowIndex}:${row}:${column - passedColumns}`;
            let particle = streamParticles.get(key);
            if (!particle) {
              particle = { ox: 0, oy: 0, hot: 0, ring: 6 + noise(particleSeed + 203) * 40, seed: variation * Math.PI * 2, frame };
              streamParticles.set(key, particle);
            }
            particle.frame = frame;
            const size = (2.6 + noise(particleSeed + 36) * 1.1) * pixelScale;
            drawParticle(x, y, size, variation > 0.55, (0.12 + variation * 0.08 + pulse * 0.3) * edgeFade, particle, seconds, dt);
          }
        }
      }
      for (const [key, particle] of streamParticles) {
        if (particle.frame !== frame) streamParticles.delete(key);
      }
      context.globalAlpha = 1;
    };

    const resize = () => {
      const viewport = scene.closest<HTMLElement>(".network-viewport");
      const content = scene.parentElement;
      if (viewport && content) {
        const inset = (viewport.clientWidth - content.clientWidth) / 2;
        canvas.style.left = `${-inset}px`;
        canvas.style.width = `${Math.max(viewport.clientWidth, scene.clientWidth + inset * 2)}px`;
      }
      const bounds = canvas.getBoundingClientRect();
      const sceneBounds = scene.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      sceneHeight = sceneBounds.height;
      sceneWidth = sceneBounds.width;
      sceneLeft = sceneBounds.left - bounds.left;
      topPadding = sceneBounds.top - bounds.top;
      compact = window.matchMedia("(max-width: 1199px)").matches;
      streamRows = [];
      for (const glyph of scene.querySelectorAll<SVGElement>(".module-pixel-art")) {
        const glyphBounds = glyph.getBoundingClientRect();
        const y = glyphBounds.top + glyphBounds.height / 2 - bounds.top;
        if (!streamRows.some((rowY) => Math.abs(rowY - y) < 2)) streamRows.push(y);
      }
      if (!streamRows.length) streamRows = [topPadding + sceneHeight * 0.61];
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(motion.matches ? 3500 : elapsed);
    };
    const tick = (time: number) => {
      if (!visible || document.hidden || motion.matches || paused) {
        animation = 0;
        previous = 0;
        return;
      }
      if (!previous) previous = time;
      if (time - previous >= 1000 / 30) {
        elapsed += Math.min(time - previous, 70);
        previous = time;
        const step = Math.floor(elapsed / 2200) % HERO_MODULE_COUNT;
        if (step !== moduleStepRef.current) {
          moduleStepRef.current = step;
          setActiveModule(step);
        }
        draw(elapsed);
      }
      animation = requestAnimationFrame(tick);
    };
    const resume = () => {
      if (motion.matches) pointerLeave();
      if (
        visible &&
        !document.hidden &&
        !motion.matches &&
        !paused &&
        !animation
      )
        animation = requestAnimationFrame(tick);
      if (motion.matches) draw(3500);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(scene);
    if (scene.parentElement) resizeObserver.observe(scene.parentElement);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    });
    intersection.observe(scene);
    document.addEventListener("visibilitychange", resume);
    motion.addEventListener("change", resume);
    resize();
    resume();
    return () => {
      elapsedRef.current = elapsed;
      cancelAnimationFrame(animation);
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", resume);
      motion.removeEventListener("change", resume);
      hero?.removeEventListener("pointermove", pointerMove);
      hero?.removeEventListener("pointerleave", pointerLeave);
      if (cursorGlow) cursorGlow.style.opacity = "0";
    };
  }, [paused]);

  return (
    <>
      <div className="hero-cursor-glow" ref={cursorGlowRef} aria-hidden="true" />
      <div className="cloud-network flow-network">
        <div
          className="network-viewport"
          role="region"
          aria-label="Animated product flow connecting five software capabilities."
        >
          <div className="container network-content">
            <div
              className="network-stage"
              role="group"
              aria-label="Pixels from the left gather into an ordered flow through five interactive pixel icons. Product names rotate through Restaurant POS in development and placeholder concepts for HR, retail, hotel, gym and inventory systems."
            >
              <div className="network-grid" aria-hidden="true" />
              <canvas
                className="network-flow-canvas"
                ref={canvasRef}
                aria-hidden="true"
              />
              <div className="network-industry" aria-hidden="true">
                <div className="industry-cycle" key={industryIndex}>
                  <span>{industry.eyebrow}</span>
                  <strong>
                    {industry.first}
                    <br />
                    {industry.second}
                  </strong>
                  <small>{industry.detail}</small>
                  <em>{industry.status}</em>
                </div>
                <div className="industry-progress">
                  {industries.map((item, index) => (
                    <span
                      key={item.first}
                      className={index === industryIndex ? "is-active" : ""}
                    />
                  ))}
                </div>
              </div>
              <div className="network-company" aria-hidden="true">
                <span>Everything connected</span>
              </div>
              <div className="network-gateway" aria-hidden="true" />
              <div className="network-beam" aria-hidden="true" />
              <HeroModules activeIndex={activeModule} paused={paused} />
              <span className="network-disclaimer">
                PRODUCT VISION · CAPABILITIES IN DEVELOPMENT
              </span>
            </div>
          </div>
        </div>
        <button
          className="network-motion-control"
          type="button"
          aria-pressed={paused}
          aria-label={paused ? "Resume hero animation" : "Pause hero animation"}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <Play size={12} /> : <Pause size={12} />}
          <span>{paused ? "Resume motion" : "Pause motion"}</span>
        </button>
      </div>
    </>
  );
}
