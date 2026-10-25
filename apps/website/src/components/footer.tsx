import { ArrowUpRight } from "lucide-react";
import { Brand } from "./brand";
import { siteConfig } from "@/lib/config";
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand">
            <Brand />
            <p>
              Thoughtfully built software.
              <br />
              For what your business becomes next.
            </p>
            <span className="footer-signoff">
              <span className="status-dot" />A connected future starts here.
            </span>
          </div>
          <div>
            <h3>Explore</h3>
            <a href="#products">Our products</a>
            <a href="#solutions">Our solutions</a>
            <a href="#why-texzora">Why TexZora</a>
            <a href="#how-it-works">How it works</a>
          </div>
          <div>
            <h3>Our first chapter</h3>
            <a
              href={siteConfig.restaurantUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Restaurant POS <ArrowUpRight size={13} />
            </a>
            <span className="footer-status">In development</span>
            <a href="#contact">Request a demo</a>
          </div>
          <div>
            <h3>Let’s connect</h3>
            <a href="#contact">
              Talk to our team <ArrowUpRight size={13} />
            </a>
            <a href="#faq">Frequently asked questions</a>
            <a href="#home">Back to the top ↑</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} TexZora. All rights reserved.
          </span>
          <div>
            <a href="/privacy">
              Privacy <span>(draft)</span>
            </a>
            <a href="/terms">
              Terms <span>(draft)</span>
            </a>
            <span>Built with tomorrow in mind.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
