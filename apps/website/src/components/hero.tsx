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
              THE TEXZORA CLOUD PLATFORM
            </p>
            <h1 id="hero-heading">
              POS, HR &amp; more.
              <span className="hero-heading-accent">Built for business.</span>
            </h1>
          </div>
          <div className="cloud-hero-summary">
            <p>
              We create cloud software for the way businesses work—from point-of-sale
              and HR systems to tools for everyday operations.
            </p>
            <div className="cloud-hero-actions">
              <a className="button" href="#products">
                Explore Our Products <ArrowRight size={17} />
              </a>
              <a className="button cloud-hero-secondary" href="#contact">
                Talk to Our Team <ArrowRight size={17} />
              </a>
            </div>
            <p className="hero-product-note"><span aria-hidden="true" /> Starting with Restaurant POS · In development</p>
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
