import { ArrowRight } from "lucide-react";
import { HeroNetwork } from "./hero-network";

export function Hero() {
  return (
    <section className="cloud-hero" id="home" aria-labelledby="hero-heading">
      <div className="cloud-hero-glow" aria-hidden="true" />
      <div className="cloud-hero-intro">
        <h1 id="hero-heading">
          <span>Meet your next chapter.</span>Cloud Software That
          <br className="hero-line-break" /> Moves Business Forward.
        </h1>
        <div className="cloud-hero-summary">
          <p>
            Smarter business operations begin with better-connected software.
            Powerful, intuitive cloud solutions for the businesses shaping
            tomorrow.
          </p>
          <div className="cloud-hero-actions">
            <a className="button" href="#contact">
              Request a Demo
            </a>
            <a className="button cloud-hero-secondary" href="#products">
              Explore Our Solutions <ArrowRight size={18} />
            </a>
          </div>
        </div>
      </div>
      <HeroNetwork />
    </section>
  );
}
