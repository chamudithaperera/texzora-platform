import { connection } from "next/server";
import { ArrowRight, CheckCheck, Cloud, Combine, LockKeyhole, Sparkles, TrendingUp, Users } from "lucide-react";
import { SolutionsGallery } from "@/components/solutions-gallery";
import { Hero } from "@/components/hero";
import { Header } from "@/components/header";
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
    text: "Turn repeated tasks into clear workflows, from taking an order to keeping business records organised.",
  },
  {
    icon: Users,
    title: "Connect your teams.",
    text: "Design tools around the people using them—owners, managers and staff, each with different responsibilities.",
  },
  {
    icon: TrendingUp,
    title: "Build with purpose.",
    text: "Develop each product around a specific business need, with a clear scope and room to improve over time.",
  },
];
const reasons = [
  { icon: Cloud, title: "Cloud-first software.", text: "We’re designing systems you can access across your working day, with less dependence on a single device." },
  { icon: Sparkles, title: "Simple to use.", text: "Clear screens and practical workflows help teams focus on their work, rather than learning complicated software." },
  { icon: LockKeyhole, title: "Built for your team.", text: "Our product direction includes role-based access, so each person has tools suited to their responsibilities." },
];
export default async function Home() {
  // Evaluate contact availability using server runtime secrets, never Docker build secrets.
  await connection();
  return (
    <>
      <Header darkHero />
      <main id="main-content">
        <Hero />

        <section className="section vision-section" id="vision">
          <div className="container">
            <div className="section-topline" data-reveal>
              <span className="eyebrow">
                SOFTWARE FOR EVERYDAY BUSINESS
              </span>
              <span className="section-index">01 / ABOUT TEXZORA</span>
            </div>
            <div className="vision-heading" data-reveal>
              <h2>
                Different systems.
                <br />
                <span className="text-soft">One clear purpose.</span>
              </h2>
              <p>
                TexZora Cloud builds business software, from POS systems for sales
                and service to HR tools for managing people. We’re starting with
                Restaurant POS and shaping a wider family of products around
                the everyday work of running a business.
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

        <SolutionsGallery restaurantUrl={siteConfig.restaurantUrl} />

        <section className="section why-section" id="why-texzora">
          <div className="container">
            <div className="section-topline" data-reveal>
              <span className="eyebrow">WHY TEXZORA</span>
              <span className="section-index">03 / OUR APPROACH</span>
            </div>
            <div className="why-heading" data-reveal>
              <h2>
                Built Around
                <br />
                the Way You <span>Work.</span>
              </h2>
              <div>
                <p>
                  Every TexZora product starts with a practical question: how can
                  we make this part of running a business easier?
                </p>
                <span className="architecture-note">
                  <span className="status-dot" />
                  The principles guiding our products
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
                <span className="eyebrow">FROM INTEREST TO IMPLEMENTATION</span>
                <h2>
                  Find the Right Software
                  <br />
                  <span className="text-soft">for Your Business.</span>
                </h2>
              </div>
              <p>
                Start with what you need.
                <br />
                We’ll help clarify the next step.
              </p>
            </div>
            <div className="journey-grid">
              {[
                [
                  "Explore",
                  "Meet the product family.",
                  "Browse our systems and see which product matches the work you want to simplify.",
                ],
                [
                  "Discuss",
                  "Tell us what you need.",
                  "Share your business type, team size and the tasks your software needs to support.",
                ],
                [
                  "Review",
                  "Understand what’s available.",
                  "We’ll clarify the product’s development stage, scope and suitable preview options.",
                ],
                [
                  "Plan",
                  "Agree on the next step.",
                  "When a product is ready, discuss setup, rollout and support before making a commitment.",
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

        <Faq />
        <section className="contact-section" id="contact">
          <div className="container contact-layout">
            <div className="contact-copy" data-reveal>
              <span className="eyebrow">LET’S TALK SOFTWARE</span>
              <h2>
                Find the Right<br />
                Software for
                <br />
                Your <span>Business.</span>
              </h2>
              <p>
                Interested in Restaurant POS, HR software or another business
                system? Tell us what you need and what you want to improve.
              </p>
              <div className="contact-points">
                <span>
                  <CheckCheck size={17} />Your business needs and preferred product
                </span>
                <span>
                  <CheckCheck size={17} />
                  Current product scope and availability
                </span>
                <span>
                  <CheckCheck size={17} />Practical next steps for your team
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
