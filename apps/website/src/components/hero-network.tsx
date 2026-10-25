"use client";

import { useEffect, useRef } from "react";

/** Original point-cloud sphere. Motion pauses off-screen and respects reduced motion. */
export function HeroNetwork() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = true;
    let previous = 0;
    let width = 0;
    let height = 0;
    const points: { x: number; y: number; z: number; accent: boolean }[] = [];
    for (let row = 1; row < 42; row++) {
      const latitude = (row / 42) * Math.PI;
      const columns = Math.round(82 * Math.sin(latitude));
      for (let col = 0; col < columns; col++) {
        const longitude = (col / columns) * Math.PI * 2;
        points.push({
          x: Math.sin(latitude) * Math.cos(longitude),
          y: Math.cos(latitude),
          z: Math.sin(latitude) * Math.sin(longitude),
          accent: Math.sin(longitude * 3 + latitude * 5) > 0.18,
        });
      }
    }
    const draw = (time: number) => {
      context.clearRect(0, 0, width, height);
      const radius = Math.min(height * 0.64, width * 0.69);
      const rotation = reducedMotion.matches ? 0.3 : time * 0.000055;
      const sine = Math.sin(rotation),
        cosine = Math.cos(rotation);
      const centerX = width * 0.33,
        centerY = height * 0.53;
      for (const point of points) {
        const x = point.x * cosine + point.z * sine;
        const z = point.z * cosine - point.x * sine;
        const y = point.y * 0.96 + x * 0.15;
        const perspective = 2.9 / (2.9 - z * 0.35);
        const opacity = 0.12 + ((z + 1) / 2) * 0.68;
        context.fillStyle = point.accent
          ? `rgba(68,143,255,${opacity})`
          : `rgba(226,237,255,${opacity * 0.8})`;
        context.beginPath();
        context.arc(
          centerX + x * radius * perspective,
          centerY + y * radius * perspective,
          (1.1 + (z + 1) * 0.7) * Math.min(width / 540, 1),
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    };
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      width = box.width;
      height = box.height;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      draw(previous);
    };
    const animate = (time: number) => {
      if (
        visible &&
        !document.hidden &&
        time - previous >= 32 &&
        !reducedMotion.matches
      ) {
        previous = time;
        draw(time);
      }
      frame = requestAnimationFrame(animate);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    intersection.observe(canvas);
    const onMotionChange = () => draw(previous);
    reducedMotion.addEventListener("change", onMotionChange);
    resize();
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div
      className="cloud-network"
      role="img"
      aria-label="A rotating blue point-cloud globe connects restaurant operations to seven planned modules: POS and billing, menus, inventory, purchasing, kitchen and tables, staff access, and reporting."
    >
      <div className="network-grid" aria-hidden="true" />
      <canvas className="network-globe" ref={canvasRef} aria-hidden="true" />
      <div className="network-industry" aria-hidden="true">
        <span>BUILT AROUND YOUR BUSINESS</span>
        <strong>
          Restaurants &amp;
          <br />
          Cafés
        </strong>
        <small>Our first chapter.</small>
      </div>
      <div className="network-backbone" aria-hidden="true">
        <strong>One connected vision</strong>
        <span>People · processes · possibilities</span>
      </div>
      <div className="network-beam" aria-hidden="true" />
      <div className="network-modules" aria-hidden="true">
        {[
          { name: "POS & Billing", type: "pos" },
          { name: "Menus & Recipes", type: "menu" },
          { name: "Inventory", type: "stock" },
          { name: "Purchasing", type: "purchase" },
          { name: "Kitchen & Tables", type: "kitchen" },
          { name: "Staff & Access", type: "staff" },
          { name: "Reports & Insights", type: "reports" },
        ].map((module, index) => (
          <div className={`network-module module-${index}`} key={module.type}>
            <span>{module.name}</span>
            <svg
              viewBox="0 0 100 80"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="0.1 6"
            >
              {module.type === "pos" && (
                <>
                  <rect x="9" y="14" width="82" height="50" rx="3" />
                  <path d="M20 25h60v25H20zM40 64v9m20-9v9M29 73h42" />
                </>
              )}
              {module.type === "menu" && (
                <>
                  <rect x="9" y="14" width="82" height="57" rx="4" />
                  <path d="M22 28h17v15H22zm28 0h26M50 40h26M22 55h54" />
                </>
              )}
              {module.type === "stock" && (
                <>
                  <path d="m12 26 38-17 38 17v37L50 78 12 63zM12 26l38 18 38-18M50 44v34M31 17l38 18" />
                </>
              )}
              {module.type === "purchase" && (
                <>
                  <path d="M9 13h12l11 42h44l12-32H25M39 67h1m27 0h1M38 36h36M41 46h28" />
                  <circle cx="39" cy="67" r="5" />
                  <circle cx="69" cy="67" r="5" />
                </>
              )}
              {module.type === "kitchen" && (
                <>
                  <path d="M12 56h76M21 53a29 29 0 0 1 58 0M49 18v6M14 67h72M33 76h34" />
                </>
              )}
              {module.type === "staff" && (
                <>
                  <circle cx="37" cy="27" r="13" />
                  <path d="M11 69v-8a26 26 0 0 1 47-15M63 16l24 9v19c0 14-14 22-24 27-6-3-11-7-14-11M61 41l8 8 11-16" />
                </>
              )}
              {module.type === "reports" && (
                <>
                  <path d="M13 13v58h76M28 58V43h10v15M49 58V31h10v27M70 58V18h10v40" />
                </>
              )}
            </svg>
          </div>
        ))}
      </div>
      <span className="network-disclaimer">
        PRODUCT VISION · CAPABILITIES IN DEVELOPMENT
      </span>
    </div>
  );
}
