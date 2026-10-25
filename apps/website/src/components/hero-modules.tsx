"use client";

import { useState, type CSSProperties } from "react";

// Original 17 × 13 pixel drawings. Each lit square remains a separate particle.
const modules = [
  {
    name: "POS & Billing", href: "#fast-billing",
    detail: "From the first tap to a smoother checkout.",
    pixels: [
      "00111111111111100", "00100000000000100", "00101111111010100",
      "00100000000000100", "00101111111010100", "00100000000000100",
      "00111111111111100", "00000001110000000", "00000001110000000",
      "00011111111111000", "00100000000000100", "01111111111111110",
      "00000000000000000",
    ],
  },
  {
    name: "Menus & Recipes", href: "#menu-management",
    detail: "Every recipe, variation and extra in one place.",
    pixels: [
      "00000000000000000", "01111110011111110", "01000001110000010",
      "01011000100110010", "01000100100001010", "01011000100110010",
      "01000100100001010", "01011000100110010", "01000000100000010",
      "01000000100000010", "01111100100111110", "00000011111000000",
      "00000000100000000",
    ],
  },
  {
    name: "Inventory", href: "#ingredient-inventory",
    detail: "A clearer picture of the ingredients behind every plate.",
    pixels: [
      "00000001110000000", "00000110001100000", "00011000000011000",
      "01100000000000110", "01011000000011010", "01000110001100010",
      "01000001110000010", "01000000100000010", "01000000100000010",
      "01100000100000110", "00011000100011000", "00000110101100000",
      "00000001110000000",
    ],
  },
  {
    name: "Purchasing", href: "#ingredient-inventory",
    detail: "A connected vision for purchases and ingredient stock.",
    pixels: [
      "11000000000000000", "00100000000000000", "00111111111111110",
      "00010010010010010", "00010010010010010", "00001001001001010",
      "00001001001001010", "00000111111111100", "00000100000000000",
      "00000111111111000", "00000000000000000", "00000011000011000",
      "00000011000011000",
    ],
  },
  {
    name: "Kitchen & Tables", href: "#kitchen-operations",
    detail: "From the table to the kitchen, a shared rhythm for service.",
    pixels: [
      "00000001110000000", "00000110001100000", "00111000000011100",
      "01000000000000010", "01000000000000010", "01000000000000010",
      "00111000000011100", "00001000000010000", "00001000000010000",
      "00001111111110000", "00001000000010000", "00001111111110000",
      "00000000000000000",
    ],
  },
  {
    name: "Staff & Access", href: "#staff-access",
    detail: "The right workspace view for each responsibility.",
    pixels: [
      "00000001110000000", "00001110001110000", "00110000000001100",
      "00100000000000100", "00100000000100100", "00100000001000100",
      "00100100010000100", "00100010100000100", "00010001000001000",
      "00010000000001000", "00001000000010000", "00000110001100000",
      "00000001110000000",
    ],
  },
  {
    name: "Reports & Insights", href: "#business-insights",
    detail: "Turn everyday activity into a more useful perspective.",
    pixels: [
      "00000000000000110", "01000000000111010", "01000000111000010",
      "01000011000000000", "01001100000000000", "01110000000001100",
      "01000000000001100", "01000000011001100", "01000000011001100",
      "01000011011001100", "01000011011001100", "01000011011001100",
      "01111111111111110",
    ],
  },
];
export const HERO_MODULE_COUNT = modules.length;

function PixelGlyph({ pixels }: { pixels: string[] }) {
  return (
    <svg className="module-pixel-art" viewBox="0 0 125 85" aria-hidden="true">
      <g className="pixel-glyph">
        {pixels.flatMap((row, y) => [...row].map((cell, x) => cell === "1" ? (
          <rect
            className={`pixel-dot ${(x + y * 3) % 7 === 0 ? "pixel-drifter" : ""}`}
            key={`${x}-${y}`}
            x={(x + 4) * 5 + 1}
            y={(y + 2) * 5 + 1}
            width="3.1" height="3.1"
            style={{ "--pixel-delay": `${-((x * 3 + y * 7) % 23) * 0.16}s`, "--pixel-shift": `${y % 2 ? 10 : -10}px` } as CSSProperties}
          />
        ) : null))}
      </g>
    </svg>
  );
}

export function HeroModules({ activeIndex, paused }: { activeIndex: number; paused: boolean }) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const selected = focusIndex ?? hoverIndex ?? activeIndex;
  const active = modules[selected];
  return (
    <div className="network-modules module-system" data-paused={paused}>
      <h2 className="sr-only">Restaurant POS capabilities</h2>
      <ol className="module-rail" aria-label="Explore the seven planned Restaurant POS capabilities" onPointerLeave={() => setHoverIndex(null)}>
        {modules.map(({ name, href, pixels }, index) => (
          <li className={`module-node ${selected === index ? "is-active" : ""}`} key={name} style={{ "--module-order": index } as CSSProperties}>
            <a className="module-pixel-link" href={href} onPointerEnter={() => setHoverIndex(index)} onFocus={() => setFocusIndex(index)} onBlur={() => setFocusIndex(null)} aria-label={`Explore ${name}`}>
              <h3>{name}</h3>
              <PixelGlyph pixels={pixels} />
              <span className="pixel-corner pixel-corner-start" aria-hidden="true" />
              <span className="pixel-corner pixel-corner-end" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ol>
      <div className="module-focus-caption" aria-live="off">
        <span className="module-caption-index">0{selected + 1}<span> / 07</span></span>
        <div className="module-caption-copy" key={selected}>
          <strong>{active.name}</strong>
          <p>{active.detail}</p>
        </div>
      </div>
    </div>
  );
}
