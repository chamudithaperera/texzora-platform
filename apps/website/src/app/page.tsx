import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Check,
  CheckCheck,
  Cloud,
  Combine,
  CookingPot,
  Layers3,
  LayoutGrid,
  LockKeyhole,
  Network,
  Package,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Workflow,
} from "lucide-react";
import { Header } from "@/components/header";
import {
  Dashboard,
  InsightsPreview,
  KitchenPreview,
  PhonePreview,
  PosPreview,
} from "@/components/product-ui";
import { ContactForm } from "@/components/contact-form";
import { contactConfigured } from "@/lib/contact-service";
import { siteConfig } from "@/lib/config";
import { Faq } from "@/components/faq";
import { Footer } from "@/components/footer";
import { RevealObserver } from "@/components/reveal";
const principles = [
  {
    icon: Combine,
    title: "Simplify operations.",
    text: "Bring everyday tasks into a more intuitive flow. Less friction. More time for the work that matters.",
  },
  {
    icon: Users,
    title: "Connect your teams.",
    text: "Give people a shared picture of the business, with the right tools for each responsibility.",
  },
  {
    icon: TrendingUp,
    title: "Grow with confidence.",
    text: "Start with what you need. Build on a foundation designed to evolve alongside your ambitions.",
  },
];
const reasons = [
  {
    icon: Cloud,
    title: "Your business, within reach.",
    text: "Cloud-based access is central to our vision, so your workspace can go where your work takes you.",
  },
  {
    icon: Blocks,
    title: "Connected by design.",
    text: "A modular approach brings purpose-built tools together around the way a business operates.",
  },
  {
    icon: LockKeyhole,
    title: "The right access for each role.",
    text: "Role-based permissions are planned to give teams a focused view of their responsibilities.",
  },
  {
    icon: Sparkles,
    title: "Thoughtful in the details.",
    text: "Clear interfaces and practical workflows guide every product decision we make.",
  },
  {
    icon: Network,
    title: "Ready for what comes next.",
    text: "Architecture designed with room for future integrations as the product ecosystem develops.",
  },
  {
    icon: Layers3,
    title: "A workspace of your own.",
    text: "Multi-tenant SaaS foundations guide our approach to distinct business workspaces.",
  },
];
export default function Home() {
  return (
    <>
      <Header />
      <main id="main-content">
        <section className="hero" id="home">
          <div className="hero-atmosphere" aria-hidden="true" />
          <div className="hero-orbit orbit-one" aria-hidden="true" />
          <div className="hero-orbit orbit-two" aria-hidden="true" />
          <div className="container hero-content">
            <div className="hero-announcement">
              <span className="status-dot" />
              WELCOME TO TEXZORA CLOUD
              <span className="announcement-line" />
              <span>Built for what’s next</span>
              <ArrowUpRight size={13} />
            </div>
            <h1>
              Cloud Software That
              <br />
              Moves Business{" "}
              <span className="hero-blue">
                Forward<span className="headline-period">.</span>
                <svg
                  viewBox="0 0 400 15"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 11Q180-4 396 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>
            <p className="hero-description">
              Smarter business operations begin with better-connected software.
              <br className="desktop-break" /> TexZora brings powerful,
              intuitive cloud solutions to the businesses shaping tomorrow.
            </p>
            <div className="hero-actions">
              <a className="button" href="#solutions">
                Explore Our Solutions <ArrowUpRight size={18} />
              </a>
              <a className="button button-white" href="#contact">
                Request a Demo <ArrowRight size={17} />
              </a>
            </div>
            <div className="hero-notes">
              <span>
                <Check size={13} />
                Thoughtfully connected
              </span>
              <span>
                <Check size={13} />
                Built around your business
              </span>
            </div>
            <div className="hero-product">
              <div className="hero-product-frame">
                <Dashboard interactive />
              </div>
              <div className="floating-chip chip-kitchen">
                <span className="chip-icon">
                  <CookingPot size={22} />
                </span>
                <div>
                  <b>From counter to kitchen.</b>
                  <span>Everything in a better flow.</span>
                </div>
                <span className="chip-check">
                  <Check size={12} />
                </span>
              </div>
              <div className="floating-chip chip-insight">
                <span className="chip-icon green">
                  <TrendingUp size={22} />
                </span>
                <div>
                  <span>Clarity. In every decision.</span>
                  <b>Made for your next chapter.</b>
                </div>
              </div>
              <div className="product-caption">
                <span className="caption-line" />A glimpse of what we’re
                building{" "}
                <span className="muted">· Concept interface, sample data</span>
                <span className="caption-line" />
              </div>
            </div>
          </div>
          <a className="scroll-cue" href="#vision">
            <ArrowDown size={14} />
            <span>MEET YOUR NEXT CHAPTER</span>
          </a>
        </section>

        <section className="section vision-section" id="vision">
          <div className="container">
            <div className="section-topline" data-reveal>
              <span className="eyebrow">
                LESS COMPLEXITY. MORE POSSIBILITY.
              </span>
              <span className="section-index">01 / THE TEXZORA VISION</span>
            </div>
            <div className="vision-heading" data-reveal>
              <h2>
                One Vision.
                <br />
                <span className="text-soft">Smarter Business Operations.</span>
              </h2>
              <p>
                Good software should make your day feel simpler. We’re building
                a family of cloud solutions that brings people, processes and
                possibilities together. Starting with the everyday needs of real
                businesses.
              </p>
            </div>
            <div className="principles">
              {principles.map(({ icon: Icon, title, text }, i) => (
                <article key={title} data-reveal>
                  <div className="principle-top">
                    <Icon size={25} strokeWidth={1.5} />
                    <span>0{i + 1}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section solutions-section" id="products">
          <div className="container">
            <div className="section-topline" data-reveal>
              <span className="eyebrow">OUR SOLUTIONS</span>
              <span className="section-index">
                02 / PURPOSE IN EVERY PRODUCT
              </span>
            </div>
            <div className="section-title-row" data-reveal>
              <h2>
                Purpose-Built Software for
                <br />
                <span className="text-soft">Ambitious Businesses.</span>
              </h2>
              <p>
                Different businesses. Distinct challenges.
                <br />
                One belief in making work better.
              </p>
            </div>
            <article className="flagship-card" data-reveal>
              <div className="flagship-copy">
                <span className="product-label">
                  <UtensilsCrossed size={14} />
                  OUR FLAGSHIP · IN DEVELOPMENT
                </span>
                <h3>
                  A better rhythm
                  <br />
                  for your restaurant.
                </h3>
                <p>
                  Meet TexZora Restaurant POS. A connected product vision for
                  everything from the first order to the last table.
                </p>
                <div className="capability-tags">
                  {[
                    "POS & Billing",
                    "Menu & Ingredients",
                    "Kitchen & Tables",
                    "Inventory & Purchases",
                    "Staff & Permissions",
                    "Reports & Analytics",
                    "Multi-Branch",
                  ].map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <a
                  className="button"
                  href={siteConfig.restaurantUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Explore Restaurant POS <ArrowUpRight size={17} />
                </a>
                <small className="development-note">
                  Planned capabilities. Availability to be confirmed.
                </small>
              </div>
              <div className="flagship-visual">
                <div className="pos-visual-wrap">
                  <PosPreview compact />
                </div>
                <div className="visual-bottom-note">
                  <span className="status-dot" />
                  One workspace. Every part of service.
                </div>
              </div>
            </article>
            <div className="roadmap-heading">
              <span>THE NEXT POSSIBILITIES</span>
              <span>A glimpse of our future roadmap.</span>
            </div>
            <div className="roadmap-grid">
              {[
                [Store, "Retail POS", "For the places we discover."],
                [LayoutGrid, "Hotel Management", "For the places we stay."],
                [Workflow, "Gym Management", "For the places we grow."],
              ].map(([Icon, title, desc]) => {
                const RoadIcon = Icon as typeof Store;
                return (
                  <article key={String(title)} data-reveal>
                    <div>
                      <RoadIcon size={23} strokeWidth={1.5} />
                      <span className="planned-badge">PLANNED</span>
                    </div>
                    <h3>{String(title)}</h3>
                    <p>{String(desc)}</p>
                  </article>
                );
              })}
            </div>
            <p className="roadmap-note">
              Future concepts, thoughtfully considered. No release dates
              announced.
            </p>
          </div>
        </section>

        <section className="section feature-section" id="solutions">
          <div className="container">
            <div className="feature-heading" data-reveal>
              <span className="eyebrow">RESTAURANT POS, REIMAGINED</span>
              <h2>
                Everything Your Restaurant Needs.
                <br />
                <span className="text-soft">Beautifully Connected.</span>
              </h2>
              <p>
                From a busy lunch rush to the bigger business picture.
                <br />
                Explore the experience we’re designing.
              </p>
            </div>
            <div className="feature-story">
              <div className="story-copy" data-reveal>
                <span className="story-number">01 — THE FRONT OF HOUSE</span>
                <h3>
                  Keep the conversation flowing.
                  <br />
                  <span className="text-soft">And the orders moving.</span>
                </h3>
                <p>
                  Service feels different when your tools keep up. We’re
                  designing a calm, intuitive counter experience for your
                  busiest moments.
                </p>
                <div className="feature-detail">
                  <span>
                    <CreditIcon />
                  </span>
                  <div>
                    <h4>Fast Billing & Checkout</h4>
                    <p>
                      A touchscreen-first workflow for building orders and
                      moving through checkout with fewer steps.
                    </p>
                  </div>
                </div>
                <div className="feature-detail">
                  <span>
                    <UtensilsCrossed size={18} />
                  </span>
                  <div>
                    <h4>Menu, Recipes & Modifiers</h4>
                    <p>
                      Flexible menus, ingredient recipes and thoughtful add-on
                      controls, built around what you serve.
                    </p>
                  </div>
                </div>
                <a className="text-link" href="#contact">
                  Let’s talk about your service <ArrowUpRight size={16} />
                </a>
              </div>
              <div className="story-visual pos-story" data-reveal>
                <PosPreview />
                <div className="recipe-strip">
                  <UtensilsCrossed size={22} />
                  <div>
                    <b>Recipe & modifiers · Chicken bowl</b>
                    <p>Rice 150g · Chicken 120g · Greens 50g</p>
                  </div>
                  <span>+ Extra dressing</span>
                </div>
                <div className="visual-label">
                  <span>DESIGNED FOR THE EVERYDAY</span>
                  <span>Concept preview ↗</span>
                </div>
              </div>
            </div>
            <div className="feature-story story-reverse">
              <div className="story-copy" data-reveal>
                <span className="story-number">02 — BEHIND THE SCENES</span>
                <h3>
                  Great service starts
                  <br />
                  <span className="text-soft">with a connected team.</span>
                </h3>
                <p>
                  Bring a little more order to the rush. Our product vision
                  connects the floor, the kitchen and the stockroom in one
                  shared flow.
                </p>
                <div className="feature-detail">
                  <span>
                    <CookingPot size={18} />
                  </span>
                  <div>
                    <h4>Kitchen & Table Operations</h4>
                    <p>
                      Clear tickets, visible order stages and table workflows
                      that help every team stay on the same page.
                    </p>
                  </div>
                </div>
                <div className="feature-detail">
                  <span>
                    <Package size={18} />
                  </span>
                  <div>
                    <h4>Smart Ingredient Inventory</h4>
                    <p>
                      A planned view of stock, purchases and low-stock alerts to
                      help you prepare for the next service.
                    </p>
                  </div>
                </div>
              </div>
              <div className="story-visual kitchen-story" data-reveal>
                <KitchenPreview />
                <div className="visual-label">
                  <span>FROM THE FLOOR TO THE KITCHEN</span>
                  <span>Concept preview ↗</span>
                </div>
              </div>
            </div>
            <div className="feature-story">
              <div className="story-copy" data-reveal>
                <span className="story-number">03 — THE BIGGER PICTURE</span>
                <h3>
                  Know your business.
                  <br />
                  <span className="text-soft">Plan your next move.</span>
                </h3>
                <p>
                  Turn a day’s activity into a clearer perspective. We’re
                  bringing meaningful insights and thoughtful access into the
                  same workspace.
                </p>
                <div className="feature-detail">
                  <span>
                    <TrendingUp size={18} />
                  </span>
                  <div>
                    <h4>Business Insights</h4>
                    <p>
                      Readable revenue, sales and branch reporting to help you
                      ask better questions about your business.
                    </p>
                  </div>
                </div>
                <div className="feature-detail">
                  <span>
                    <ShieldCheck size={18} />
                  </span>
                  <div>
                    <h4>Staff & Access Control</h4>
                    <p>
                      Defined roles and permissions so each person can focus on
                      the work that’s theirs.
                    </p>
                  </div>
                </div>
                <span className="story-footnote">
                  All six feature groups describe the planned product scope.
                </span>
              </div>
              <div className="story-visual insight-story" data-reveal>
                <InsightsPreview />
                <div className="visual-label">
                  <span>CLARITY FOR YOUR NEXT CHAPTER</span>
                  <span>Concept preview ↗</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section why-section" id="why-texzora">
          <div className="container">
            <div className="section-topline" data-reveal>
              <span className="eyebrow">THE THINKING BEHIND TEXZORA</span>
              <span className="section-index">03 / A BETTER FOUNDATION</span>
            </div>
            <div className="why-heading" data-reveal>
              <h2>
                Built Around
                <br />
                the Way You <span>Work.</span>
              </h2>
              <div>
                <p>
                  Technology should fit into your world. Our foundations are
                  shaped by that simple idea.
                </p>
                <span className="architecture-note">
                  <span className="status-dot" />
                  Our design principles & architectural goals
                </span>
              </div>
            </div>
            <div className="reasons-grid">
              {reasons.map(({ icon: Icon, title, text }) => (
                <article data-reveal key={title}>
                  <Icon size={27} strokeWidth={1.4} />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
          <div className="why-orbit" aria-hidden="true" />
        </section>

        <section className="section journey-section" id="how-it-works">
          <div className="container">
            <div className="section-title-row" data-reveal>
              <div>
                <span className="eyebrow">A THOUGHTFUL WAY FORWARD</span>
                <h2>
                  From First Conversation
                  <br />
                  to <span className="text-soft">Smarter Operations.</span>
                </h2>
              </div>
              <p>
                Your business is unique.
                <br />
                Your journey should reflect that.
              </p>
            </div>
            <div className="journey-grid">
              {[
                [
                  "Discover",
                  "Start with your world.",
                  "We understand your business, your team and the challenges you want to solve.",
                ],
                [
                  "Configure",
                  "Make room for your workflow.",
                  "We plan your workspace, users and preferences around the available product capabilities.",
                ],
                [
                  "Launch",
                  "Bring your people together.",
                  "When the relevant product is ready, begin with a considered rollout for your team.",
                ],
                [
                  "Grow",
                  "Keep looking ahead.",
                  "Explore more possibilities as your needs evolve and new capabilities become available.",
                ],
              ].map(([title, sub, text], i) => (
                <article data-reveal key={title}>
                  <div className="journey-node">
                    <span>0{i + 1}</span>
                    <ArrowRight size={17} />
                  </div>
                  <h3>{title}</h3>
                  <h4>{sub}</h4>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="showcase-section" id="showcase">
          <div className="container">
            <div className="showcase-heading" data-reveal>
              <span className="eyebrow">ONE CONNECTED PERSPECTIVE</span>
              <h2>
                At the counter. On the move.
                <br />
                <span className="text-soft">Always a little closer.</span>
              </h2>
              <p>
                A vision for software that connects your business,
                <br />
                wherever the day takes you.
              </p>
            </div>
            <div className="device-composition" data-reveal>
              <div className="showcase-dashboard">
                <Dashboard />
              </div>
              <div className="showcase-pos">
                <div className="device-bezel">
                  <PosPreview compact />
                </div>
                <div className="device-stand" />
              </div>
              <div className="showcase-phone">
                <PhonePreview />
              </div>
              <div className="showcase-orbit" aria-hidden="true" />
            </div>
            <div className="showcase-caption">
              <span>
                <Cloud size={15} />
                One workspace. More possibilities.
              </span>
              <span>
                Original concept interfaces · Sample data · Not a release
                commitment
              </span>
            </div>
          </div>
        </section>

        <section className="section consultation-section">
          <div className="container consultation-inner" data-reveal>
            <div>
              <span className="eyebrow">LET’S FIND YOUR FIT</span>
              <h2>
                Solutions That Fit the Way
                <br />
                <span className="text-soft">You Do Business.</span>
              </h2>
            </div>
            <div>
              <p>
                A small café or a growing restaurant group. Let’s understand
                your needs first, then discuss a suitable package and
                implementation approach. Commercial options will be confirmed
                together.
              </p>
              <div className="consultation-actions">
                <a className="button" href="#contact">
                  Talk to Our Team <ArrowUpRight size={17} />
                </a>
                <a
                  className="text-link"
                  href={siteConfig.restaurantUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Explore Restaurant POS <ArrowUpRight size={16} />
                </a>
              </div>
            </div>
          </div>
        </section>
        <Faq />
        <section className="contact-section" id="contact">
          <div className="container contact-layout">
            <div className="contact-copy" data-reveal>
              <span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
              <h2>
                Let’s Build a<br />
                Smarter Way to
                <br />
                Run Your <span>Business.</span>
              </h2>
              <p>
                Have a question, a business challenge or a bigger idea? We’d
                love to hear what you’re working towards.
              </p>
              <div className="contact-points">
                <span>
                  <CheckCheck size={17} />A conversation shaped around your
                  needs
                </span>
                <span>
                  <CheckCheck size={17} />
                  An honest look at what we’re building
                </span>
                <span>
                  <CheckCheck size={17} />A thoughtful plan for what comes next
                </span>
              </div>
              <div className="contact-orbit" aria-hidden="true">
                <Cloud size={42} strokeWidth={1} />
                <span />
                <span />
              </div>
            </div>
            <div data-reveal>
              <ContactForm configured={contactConfigured(process.env)} />
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <RevealObserver />
    </>
  );
}
function CreditIcon() {
  return <LayoutGrid size={18} />;
}
