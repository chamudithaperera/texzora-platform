import { ArrowRight } from "lucide-react";
import { HeroNetwork } from "./hero-network";

export function Hero() {
  return (
    <section className="cloud-hero" id="home" aria-labelledby="hero-heading">
      <div className="cloud-hero-glow" aria-hidden="true" />
      <div className="container">
        <div className="cloud-hero-intro">
          <div className="hero-heading-block">
            <p className="hero-eyebrow">
              <span className="hero-pixel-mark" aria-hidden="true"><i /><i /><i /></span>
              CLOUD SOFTWARE, MADE SIMPLE
            </p>
            <h1 id="hero-heading">
              Less busywork.
              <span className="hero-heading-accent">More possibility.</span>
            </h1>
          </div>
          <div className="cloud-hero-summary">
            <p>
              Simpler tools for your everyday business. We’re building connected
              cloud software that brings your people and operations into one clear flow.
            </p>
            <div className="cloud-hero-actions">
              <a className="button" href="#contact">
                Request a Demo <ArrowRight size={17} />
              </a>
              <a className="button cloud-hero-secondary" href="#products">
                Explore Solutions <ArrowRight size={17} />
              </a>
            </div>
            <p className="hero-product-note"><span aria-hidden="true" /> Restaurant POS · In development</p>
          </div>
        </div>
      </div>
      <HeroNetwork />
      <a className="hero-scroll-cue" href="#vision" aria-label="Scroll to our vision">
        <span className="hero-scroll-mouse" aria-hidden="true"><span className="hero-scroll-wheel" /></span>
        <span aria-hidden="true">SCROLL</span>
      </a>
    </section>
  );
}
