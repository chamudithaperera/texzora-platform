"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { BrandMark } from "./brand";

import { HeroModules, HERO_MODULE_COUNT } from "./hero-modules";

const industries = [
  {
    eyebrow: "YOUR FIRST CHAPTER",
    first: "Restaurants &",
    second: "Cafés",
    detail: "From the first order to the last table.",
    status: "FLAGSHIP · IN DEVELOPMENT",
  },
  {
    eyebrow: "OUR FUTURE ROADMAP",
    first: "Retail &",
    second: "Stores",
    detail: "A clearer rhythm for the everyday rush.",
    status: "PLANNED SOLUTION",
  },
  {
    eyebrow: "OUR FUTURE ROADMAP",
    first: "Hotels &",
    second: "Hospitality",
    detail: "Thoughtful software for thoughtful stays.",
    status: "PLANNED SOLUTION",
  },
  {
    eyebrow: "OUR FUTURE ROADMAP",
    first: "Gyms &",
    second: "Studios",
    detail: "Room for your next stage of growth.",
    status: "PLANNED SOLUTION",
  },
];

/** Left-side arrivals gather at TexZora; ordered rows carry the flow onward. */
export function HeroNetwork() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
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
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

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
      size: 1.8 + noise(i + 36) * 1.1,
    }));

    let width = 0,
      height = 0,
      topPadding = 0,
      sceneHeight = 0;
    let animation = 0,
      previous = 0,
      elapsed = elapsedRef.current,
      visible = true;

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height);
      const centerY = topPadding + sceneHeight * 0.61;
      const gateX = width * 0.355;
      const stageX = width * 0.405;
      const endX = width - 36;
      const tileWidth = (endX - stageX) / HERO_MODULE_COUNT;
      const step = Math.max(5, Math.min(7, tileWidth / 17));
      const laneStep = Math.max(4.7, Math.min(6.3, tileWidth * 0.058));
      const drift = time * 0.028;
      const pulseX =
        gateX + ((time % 15400) / 15400) * (width - gateX + 120) - 60;

      // Left-side arrivals narrow into the company gateway.
      for (const point of arrivals) {
        const progress = (point.phase + time * 0.000045 * point.speed) % 1;
        const x = -90 + progress * (gateX + 104);
        const convergence = Math.pow(
          Math.max(0, 1 - (x + 90) / (gateX + 90)),
          1.3,
        );
        const wave =
          Math.sin(progress * 7.5 + time * 0.0006 + point.phase * 5) * 42 +
          Math.sin(progress * 15 - time * 0.00025 + point.spread * 4) * 14;
        const y =
          centerY +
          point.lane * laneStep +
          convergence * (point.spread * sceneHeight * 0.94 + wave);
        const fade = Math.min(1, Math.max(0, (gateX + 16 - x) / 32));
        context.globalAlpha = (0.38 + (1 - convergence) * 0.4) * fade;
        context.fillStyle = point.blue ? "#4c92ff" : "#d6e5ff";
        context.fillRect(x, y, point.size, point.size);
      }

      // Moving packets travel in ordered lanes behind the connected module cards.
      const columns = Math.ceil((width - gateX + 110) / step);
      for (let row = -4; row <= 4; row++) {
        for (let column = 0; column < columns; column++) {
          const x =
            gateX - 4 + ((column * step + drift) % (width - gateX + 90));
          if (x > width + 8) continue;
          const y = centerY + row * laneStep * 1.05;
          const pulse = Math.exp(-Math.pow((x - pulseX) / 85, 2));
          const gather = Math.exp(-Math.pow((x - gateX) / 45, 2));
          context.globalAlpha = 0.06 + pulse * 0.42 + gather * 0.2;
          context.fillStyle = pulse > 0.4 ? "#b8dcff" : "#3b82f6";
          const size = pulse > 0.4 ? 2.2 : 1.5;
          context.fillRect(x, y, size, size);
        }
      }
      // A narrow pulse and three fine rails keep the system visually connected.
      for (let lane = -1; lane <= 1; lane++) {
        context.globalAlpha = lane === 0 ? 0.22 : 0.08;
        context.strokeStyle = "#65a9ff";
        context.lineWidth = 0.7;
        context.beginPath();
        context.moveTo(gateX, centerY + lane * 10);
        context.lineTo(width, centerY + lane * 10);
        context.stroke();
      }
      context.globalAlpha = 1;
    };

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const sceneBounds = scene.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      sceneHeight = sceneBounds.height;
      topPadding = sceneBounds.top - bounds.top;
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
    };
  }, [paused]);

  return (
    <>
      <div className="cloud-network flow-network">
        <span className="network-swipe-hint" aria-hidden="true">
          FOLLOW THE PIXELS <span>SWIPE TO EXPLORE →</span>
        </span>
        <div
          className="network-viewport"
          tabIndex={0}
          role="region"
          aria-label="Animated product flow. On small screens, scroll horizontally to follow all seven modules."
        >
          <div
            className="network-stage"
            role="group"
            aria-label="Pixels from the left gather at TexZora and connect seven interactive product previews. Business labels rotate between Restaurant POS in development and planned Retail, Hotel and Gym solutions."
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
              <BrandMark />
              <span>ONE CONNECTED FLOW</span>
            </div>
            <div className="network-gateway" aria-hidden="true" />
            <div className="network-beam" aria-hidden="true" />
            <HeroModules activeIndex={activeModule} paused={paused} />
            <span className="network-disclaimer">
              PRODUCT VISION · CAPABILITIES IN DEVELOPMENT
            </span>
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
