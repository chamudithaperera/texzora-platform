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
    name: "Retail & Shops", href: "#products",
    detail: "A future solution for shops and everyday retail. Planned.",
    pixels: [
      "00011111111111000", "00100000000000100", "01011111111111010",
      "01010101010101010", "01111111111111110", "00100000000000100",
      "00101111011110100", "00101001010010100", "00101001010010100",
      "00101111010010100", "00100000010010100", "00111111111111100",
      "00000000000000000",
    ],
  },
  {
    name: "Staff Management", href: "#staff-access",
    detail: "Bring people, roles and workspace access together.",
    pixels: [
      "00000001110000000", "00000010001000000", "00110010001001100",
      "01001010001010010", "01001001110010010", "00110000000001100",
      "00000011111000000", "00110100000101100", "01000100000100010",
      "01000100000100010", "01000100000100010", "01110111111101110",
      "00000000000000000",
    ],
  },
  {
    name: "Inventory & Purchasing", href: "#ingredient-inventory",
    detail: "Connect ingredient stock, purchases and low-stock planning.",
    pixels: [
      "00000001110000000", "00000110001100000", "00011000000011000",
      "01100000000000110", "01011000000011010", "01000110001100010",
      "01000001110000010", "01000000100000010", "01000000100000010",
      "01100000100000110", "00011000100011000", "00000110101100000",
      "00000001110000000",
    ],
  },
  {
    name: "Reports & Analytics", href: "#business-insights",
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
  const selected = (hoverIndex ?? focusIndex ?? activeIndex) % modules.length;
  const active = modules[selected];
  return (
    <div className="network-modules module-system" data-paused={paused}>
      <h2 className="sr-only">TexZora software capabilities</h2>
      <ol className="module-rail" aria-label="Explore five planned TexZora software capabilities" onPointerLeave={() => setHoverIndex(null)}>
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
        <span className="module-caption-index">0{selected + 1}<span> / 0{modules.length}</span></span>
        <div className="module-caption-copy" key={selected}>
          <strong>{active.name}</strong>
          <p>{active.detail}</p>
        </div>
      </div>
    </div>
  );
}
