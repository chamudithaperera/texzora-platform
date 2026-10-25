const faqs = [
  ["What does TexZora Cloud build?", "We create cloud business software, including POS systems, HR tools and systems for everyday operations. This website introduces our product family and the direction we’re building towards."],
  ["Which product is being developed first?", "Restaurant POS is our first product in development. Its planned scope includes billing, menus, kitchen workflows, inventory and reporting. Visit the Restaurant POS website from its product card to learn more."],
  ["Are all the products available now?", "No. Restaurant POS is in development. The HR, retail, hotel, gym and inventory systems shown here are placeholder concepts, with features and availability still to be defined."],
  ["How do I find a system for my business?", "Start with the product gallery, then share the type of business you run and the tasks you need help with. Product fit, available features and implementation options need to be confirmed with our team."],
  ["Can I see a product demonstration?", "Demo booking is not open yet. The product previews on this website are illustrative concepts. The enquiry form shows whether sending is available; once booking opens, we can discuss suitable preview options."],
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
