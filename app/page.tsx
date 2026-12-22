import { CleanIntro } from "@/components/CleanIntro";
import { ExitIntent } from "@/components/ExitIntent";
import { FloatingActions } from "@/components/FloatingActions";
import { QuoteProvider } from "@/components/QuoteProvider";
import { Navbar } from "@/components/Navbar";
import { Hero } from "@/components/Hero";
import { About } from "@/components/About";
import { Services } from "@/components/Services";
import { Gallery } from "@/components/Gallery";
import { Pricing } from "@/components/Pricing";
import { ServiceArea } from "@/components/ServiceArea";
import { Testimonials } from "@/components/Testimonials";
import { FAQ } from "@/components/FAQ";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";
import { ScrollProgress } from "@/components/ScrollProgress";
import { Reveal } from "@/components/Reveal";
import { SectionDivider } from "@/components/SectionDivider";
import { testimonials } from "@/data/site";
import { getGoogleReviews, summarise } from "@/lib/googleReviews";

export default async function Home() {
  // Google reviews are cached and optional (null until the env vars are set).
  const google = await getGoogleReviews();
  const summary = summarise(testimonials.length, google);

  return (
    // QuoteProvider makes the questionnaire modal available to every CTA on the page.
    <QuoteProvider>
      <CleanIntro />
      <ScrollProgress />
      <Navbar />
      <main>
        <Hero reviewSummary={summary} />

        {/* Below-the-fold sections gently reveal as they enter the viewport,
            with animated emblem dividers punctuating the transitions. */}
        <Reveal>
          <About />
        </Reveal>

        <SectionDivider />

        <Reveal>
          <Services />
        </Reveal>

        <SectionDivider />

        <Reveal>
          <Gallery />
        </Reveal>

        <SectionDivider />

        <Reveal>
          <Pricing />
        </Reveal>

        <SectionDivider />

        <Reveal>
          <ServiceArea />
        </Reveal>

        <SectionDivider />

        <Reveal>
          <Testimonials extra={google?.reviews ?? []} summary={summary} />
        </Reveal>

        <SectionDivider />

        <Reveal>
          <FAQ />
        </Reveal>

        <Reveal>
          <Contact />
        </Reveal>
      </main>
      <Footer />
      <FloatingActions />
      <ExitIntent />
    </QuoteProvider>
  );
}
