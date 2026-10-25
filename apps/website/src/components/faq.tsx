const faqs = [
  [
    "What is TexZora Cloud?",
    "TexZora is a technology brand developing cloud-based software to simplify business operations. This is our corporate home, where you can explore our vision and the solutions we’re building.",
  ],
  [
    "What types of businesses can use TexZora?",
    "Our first focus is restaurants, cafés and food service businesses. Retail, hospitality and fitness solutions are on our future roadmap; their scope and availability are still to be determined.",
  ],
  [
    "What is TexZora Restaurant POS?",
    "Restaurant POS is our flagship product in development. Its planned scope brings billing, menus, kitchen workflows, inventory and reporting into a connected workspace. The interfaces on this page are concept previews with sample data.",
  ],
  [
    "Can TexZora support multiple restaurant branches?",
    "Multi-branch management is part of the Restaurant POS product vision. We’ll discuss your locations and requirements during discovery and confirm which capabilities are available before any implementation.",
  ],
  [
    "Can I request a product demonstration?",
    "Yes, use the contact form below to share your interests once demo booking is connected. Our team can then discuss the current development stage and suitable demonstration options. The form clearly states when sending is unavailable.",
  ],
  [
    "Will TexZora offer other business solutions?",
    "That’s the vision. Retail POS, Hotel Management and Gym Management are planned areas of exploration. They are not currently released, and we haven’t announced launch dates.",
  ],
];
export function Faq() {
  return (
    <section className="section faq-section" id="faq">
      <div className="container faq-layout">
        <div data-reveal>
          <span className="eyebrow">A LITTLE MORE CLARITY</span>
          <h2>
            Good questions.
            <br />
            <span className="text-soft">Thoughtful answers.</span>
          </h2>
          <p>
            Getting to know TexZora?
            <br />
            Here’s a good place to start.
          </p>
          <a className="text-link" href="#contact">
            Let’s talk <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="faq-list" data-reveal>
          {faqs.map(([q, a], i) => (
            <details className="faq-item" key={q} name="faq">
              <summary>
                <span className="faq-number">0{i + 1}</span>
                {q}
                <span className="faq-plus" aria-hidden="true" />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
