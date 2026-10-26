import {
  ArrowUpRight,
  Check,
  UtensilsCrossed,
  ArrowRight,
} from "lucide-react";
import {
  TexzoraLogo,
  ButtonLink,
  SectionHeading,
} from "@texzora/ui/components";
import { Header, Pricing, DemoForm } from "./interactive";
import { Preview } from "./previews";
const features = [
  [
    "01 / SERVICE",
    "POS & Billing",
    "Keep every order moving.",
    "A connected workspace for orders, modifiers and a clearer checkout.",
    [
      "Dine-in, takeaway & delivery orders",
      "Split bills and payment workflows",
      "Receipts, discounts and taxes",
    ],
    "billing",
  ],
  [
    "02 / YOUR MENU",
    "Menu & Ingredient Management",
    "Every dish. Every detail.",
    "Bring dishes, recipes and ingredients together in one organised menu.",
    [
      "Menu categories and modifiers",
      "Ingredient recipes and portion costs",
      "Availability across your menu",
    ],
    "menu",
  ],
  [
    "03 / THE FLOOR",
    "Table & Floor Management",
    "A place for every guest.",
    "See your floor clearly, from the first seating to the final bill.",
    [
      "Visual floor and table layouts",
      "Table status and order assignment",
      "Move or combine tables",
    ],
    "tables",
  ],
  [
    "04 / THE KITCHEN",
    "Kitchen Order Management",
    "From order to service.",
    "Keep your front of house and kitchen working from the same information.",
    [
      "Kitchen order tickets",
      "Preparation status and priorities",
      "Course and station routing",
    ],
    "kitchen",
  ],
  [
    "05 / STOCK & SUPPLY",
    "Inventory & Purchasing",
    "Know what’s in stock.",
    "Give ingredient stock, purchasing and low-stock alerts a shared home.",
    [
      "Ingredient stock and movements",
      "Supplier and purchase records",
      "Low-stock thresholds",
    ],
    "inventory",
  ],
  [
    "06 / YOUR PEOPLE",
    "Staff Roles & Permissions",
    "The right tools for every role.",
    "Give owners, managers and staff access that matches their responsibilities.",
    [
      "Role-based workspace access",
      "Staff identities and permissions",
      "Administrative activity records",
    ],
    "staff",
  ],
  [
    "07 / THE BIGGER PICTURE",
    "Reports & Analytics",
    "Turn information into direction.",
    "Understand performance with reports designed around restaurant operations.",
    [
      "Sales and payment summaries",
      "Menu and ingredient performance",
      "Exportable operational reports",
    ],
    "reports",
  ],
  [
    "08 / ROOM TO GROW",
    "Multi-Branch Management",
    "One view. Every location.",
    "Bring multiple branches into a connected restaurant workspace.",
    [
      "Centralised branch overview",
      "Branch-specific teams and menus",
      "Consolidated reporting",
    ],
    "branches",
  ],
];
const faqs = [
  [
    "Can I use the Restaurant POS today?",
    "The client POS application is planned for Phase 3. You can request a demo and discuss onboarding now. Product previews show the intended experience and illustrative data, rather than a live cashier application.",
  ],
  [
    "Will my restaurant get its own address?",
    "Your restaurant can be assigned a unique address such as restaurantpos.texzora.cloud/yourname. Open your restaurant URL to activate your account and sign in.",
  ],
  [
    "Are the prices final?",
    "Only explicitly published plans and prices appear here. While plans remain in draft, we will discuss your requirements directly.",
  ],
  [
    "Can I manage more than one branch?",
    "Multi-branch management is part of the planned product scope. Branch, user and terminal allowances will depend on your published plan.",
  ],
  [
    "What happens after I request a demo?",
    "Your request is securely saved for the Texzora team to review. We use the details you provide to follow up about your restaurant and the planned product.",
  ],
  [
    "Does onboarding give my team immediate access?",
    "Onboarding prepares your tenant, owner identity, primary branch and subscription. Operational POS access, orders and sales remain unavailable until Phase 3.",
  ],
];
export default function Page() {
  return (
    <>
      <Header />
      <main id="main-content">
        <section className="hero container" id="home">
          <div className="hero-layout">
            <div className="hero-copy">
              <span className="eyebrow hero-label">
                <UtensilsCrossed size={14} /> TEXZORA RESTAURANT POS
              </span>
              <h1>
                Less juggling.<br />
                <span>More serving.</span>
              </h1>
              <p className="hero-description">
                Bring your floor, kitchen, and back office together.
                One connected cloud workspace, designed around the way
                your restaurant works.
              </p>
              <div className="hero-actions">
                <ButtonLink href="#contact">Request a Demo</ButtonLink>
                <ButtonLink href="#features" secondary>
                  Explore Features
                </ButtonLink>
              </div>
              <div className="hero-capabilities" aria-label="Planned capabilities">
                <span><Check size={14} /> Orders & billing</span>
                <span><Check size={14} /> Kitchen workflows</span>
                <span><Check size={14} /> Inventory & insights</span>
              </div>
              <div className="hero-status">
                <span className="blue-square" />
                In development <span aria-hidden="true">·</span> Preparing for Phase 3
              </div>
            </div>
            <div className="hero-preview">
              <div className="pos-stage">
                <div className="pos-terminal">
                  <div className="pos-terminal-camera" aria-hidden="true" />
                  <div className="hero-screen"><Preview hero /></div>
                  <div className="pos-terminal-chin" aria-hidden="true">
                    <span>TEXZORA <b>POS</b></span><i />
                  </div>
                </div>
                <div className="pos-stand" aria-hidden="true" />
                <div className="pos-base" aria-hidden="true" />
              </div>
              <p className="pos-concept-note">Product concept · Illustrative data · Planned functionality</p>
            </div>
          </div>
          <div className="hero-bottom">
            <span>LESS SWITCHING. MORE SERVING.</span>
            <a href="#features">
              Explore the connected experience <ArrowRight size={14} />
            </a>
          </div>
        </section>
        <section className="section features-section" id="features">
          <div className="container">
            <SectionHeading
              label="01 / PLANNED CAPABILITIES"
              title="Everything connected."
              muted="Nothing complicated."
            >
              From your first order to the bigger business picture. A
              thoughtfully connected toolkit, designed for everyday restaurant
              work.
            </SectionHeading>
            <div className="feature-grid">
              {features.map(
                ([label, category, title, description, capabilities, kind]) => (
                  <article className="feature-card" key={String(label)}>
                    <div className="feature-copy">
                      <span className="eyebrow">{label}</span>
                      <h3>{title}</h3>
                      <p>{description}</p>
                      <ul>
                        {(capabilities as string[]).map((c) => (
                          <li key={c}>
                            <Check size={12} />
                            {c}
                          </li>
                        ))}
                      </ul>
                      <span className="feature-category">
                        {category} <ArrowUpRight size={14} />
                      </span>
                    </div>
                    <div className="feature-preview">
                      <Preview kind={String(kind)} />
                    </div>
                  </article>
                ),
              )}
            </div>
            <p className="scope-note">
              Product concepts show planned functionality. Restaurant orders,
              billing and operational data become available in Phase 3.
            </p>
          </div>
        </section>
        <section className="section" id="how-it-works">
          <div className="container">
            <SectionHeading
              label="02 / GETTING STARTED"
              title="Simple setup."
              muted="Smarter operations."
            >
              A clear path from your first conversation to a workspace prepared
              for your restaurant.
            </SectionHeading>
            <div className="steps">
              {[
                [
                  "Choose your plan",
                  "Discuss your needs and find the right allowances.",
                ],
                [
                  "Register your restaurant",
                  "Share your details and reserve a unique restaurant address.",
                ],
                [
                  "Configure your workspace",
                  "Prepare your owner identity, branch and subscription.",
                ],
                [
                  "Manage your operations",
                  "Planned for Phase 3, when the client POS application launches.",
                ],
              ].map(([title, text], i) => (
                <article key={title}>
                  <span className="step-number">0{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  {i === 3 && <span className="badge">Planned · Phase 3</span>}
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="section pricing-section" id="pricing">
          <div className="container">
            <SectionHeading
              label="03 / PLANS & PRICING"
              title="Simple pricing."
              muted="Built for your business."
            >
              From one counter to multiple locations. Start a conversation about
              the plan that fits your operation.
            </SectionHeading>
            <Pricing />
          </div>
        </section>
        <section className="section" id="faq">
          <div className="container faq-layout">
            <div>
              <span className="eyebrow">04 / A LITTLE MORE CLARITY</span>
              <h2>
                Your questions.
                <br />
                <span>Clear answers.</span>
              </h2>
              <p>Everything you need to know before getting started.</p>
              <a className="text-link" href="#contact">
                Let’s talk about your restaurant <ArrowUpRight size={14} />
              </a>
            </div>
            <div className="faq-list">
              {faqs.map(([q, a], i) => (
                <details key={q}>
                  <summary>
                    <span className="meta">0{i + 1}</span>
                    {q}
                    <span className="faq-plus">+</span>
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="section contact-section" id="contact">
          <div className="container contact-layout">
            <div className="contact-copy">
              <span className="eyebrow">05 / LET’S BUILD YOUR WORKSPACE</span>
              <h2>
                Your restaurant.
                <br />
                <span>One connected future.</span>
              </h2>
              <p>
                Tell us a little about your business. We’ll help you explore
                what Texzora Restaurant POS could look like for your team.
              </p>
              <div className="contact-detail">
                <UtensilsCrossed size={25} strokeWidth={1.2} />
                <div>
                  <strong>A conversation around your needs.</strong>
                  <p>
                    No invented promises. A clear look at the product, its
                    plans, and what comes next.
                  </p>
                </div>
              </div>
            </div>
            <DemoForm />
          </div>
        </section>
      </main>
      <footer>
        <div className="container footer-top">
          <div>
            <TexzoraLogo src="/_marketing/brand/texzora-cloud-wordmark.png" />
            <p>
              Connected software.
              <br />
              Built around everyday business.
            </p>
          </div>
          <div>
            <span className="eyebrow">EXPLORE</span>
            <a href="#features">Product features</a>
            <a href="#pricing">Plans & pricing</a>
            <a href="#contact">Request a demo</a>
          </div>
          <div>
            <span className="eyebrow">THE ECOSYSTEM</span>
            <a href="https://texzora.cloud">
              Texzora Cloud <ArrowUpRight size={12} />
            </a>
            <a href="https://texzora.cloud/privacy">Privacy policy</a>
            <a href="https://texzora.cloud/terms">Terms of service</a>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} Texzora Cloud</span>
          <span>RESTAURANT POS / IN DEVELOPMENT</span>
        </div>
      </footer>
    </>
  );
}
