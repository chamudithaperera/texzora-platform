"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { BrandMark } from "./brand";

const modules = [
  {
    name: "POS & Billing",
    paths: ["M10 17H90V64H10ZM21 27H79V50H21ZM39 64V73M61 64V73M29 73H71"],
  },
  {
    name: "Menus & Recipes",
    paths: ["M10 13H90V71H10ZM23 26H39V42H23ZM51 27H77M51 39H77M23 55H77"],
  },
  {
    name: "Inventory",
    paths: [
      "M12 25L50 8L88 25V62L50 78L12 62ZM12 25L50 43L88 25M50 43V78M31 16L69 34",
    ],
  },
  {
    name: "Purchasing",
    paths: [
      "M9 13H21L32 55H76L88 24H25M38 36H75M41 46H71",
      "M44 68A5 5 0 1 1 34 68A5 5 0 1 1 44 68M74 68A5 5 0 1 1 64 68A5 5 0 1 1 74 68",
    ],
  },
  {
    name: "Kitchen & Tables",
    paths: ["M12 57H88M21 52A29 29 0 0 1 79 52M49 17V24M14 68H86M34 77H66"],
  },
  {
    name: "Staff & Access",
    paths: [
      "M50 27A13 13 0 1 1 24 27A13 13 0 1 1 50 27M11 69V61A26 26 0 0 1 58 46M63 16L87 25V44C87 58 73 66 63 71M60 41L68 49L80 33",
    ],
  },
  {
    name: "Reports & Insights",
    paths: ["M12 12V71H90M27 58V43H38V58M48 58V31H59V58M69 58V18H80V58"],
  },
];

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

    // Sample each module on the same grid used by the moving particles.
    // These masks only set brightness; the pixels themselves keep travelling right.
    const masks = modules.map(({ paths }) => {
      const mask = document.createElement("canvas");
      mask.width = 100;
      mask.height = 84;
      const pen = mask.getContext("2d")!;
      pen.strokeStyle = "white";
      pen.lineWidth = 5.8;
      pen.lineJoin = "round";
      pen.lineCap = "round";
      paths.forEach((path) => pen.stroke(new Path2D(path)));
      return pen.getImageData(0, 0, 100, 84).data;
    });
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
      const tileWidth = (endX - stageX) / modules.length;
      const step = Math.max(5, Math.min(7, tileWidth / 17));
      const laneStep = Math.max(4.7, Math.min(6.3, tileWidth * 0.058));
      const drift = time * 0.028;
      const pulseX = gateX + ((time * 0.085) % (width - gateX + 150)) - 70;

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

      // The same direction continues through the entire product chain. A moving
      // lattice lights up wherever it intersects a module's shape mask.
      const columns = Math.ceil((width - gateX + 110) / step);
      for (let row = -6; row <= 6; row++) {
        for (let column = 0; column < columns; column++) {
          const x =
            gateX - 4 + ((column * step + drift) % (width - gateX + 90));
          if (x > width + 8) continue;
          const y = centerY + row * laneStep;
          const moduleIndex = Math.floor((x - stageX) / tileWidth);
          let shape = false;
          if (moduleIndex >= 0 && moduleIndex < modules.length) {
            const localX = ((x - stageX) % tileWidth) / tileWidth;
            const glyphWidth = tileWidth * 0.88;
            const glyphHeight = laneStep * 12.8;
            const sampleX = Math.floor(((localX - 0.06) / 0.88) * 100);
            const sampleY = Math.floor(
              ((y - centerY + glyphHeight / 2) / glyphHeight) * 84,
            );
            if (
              glyphWidth > 0 &&
              sampleX >= 0 &&
              sampleX < 100 &&
              sampleY >= 0 &&
              sampleY < 84
            ) {
              shape =
                masks[moduleIndex][(sampleY * 100 + sampleX) * 4 + 3] > 80;
            }
          }
          const pulse = Math.exp(-Math.pow((x - pulseX) / 125, 2));
          const gather = Math.exp(-Math.pow((x - gateX) / 45, 2));
          context.globalAlpha = shape
            ? 0.64 + pulse * 0.34
            : 0.12 + pulse * 0.22 + gather * 0.2;
          context.fillStyle = shape
            ? "#e8f2ff"
            : row % 3 === 0
              ? "#75adff"
              : "#3b82f6";
          const size = shape ? 2.5 : 1.7;
          context.fillRect(x, y, size, size);
        }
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
            role="img"
            aria-label="Scattered blue pixels arrive from the left and gather at TexZora before continuing in ordered rows through seven product modules. Business labels rotate between Restaurant POS in development and planned Retail, Hotel and Gym solutions."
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
            <div className="network-modules" aria-hidden="true">
              {modules.map(({ name }) => (
                <div className="network-module" key={name}>
                  <span>{name}</span>
                </div>
              ))}
            </div>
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
