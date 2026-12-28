import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { StudyLoop } from "@/components/StudyLoop";

export default function HomePage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-paper">
      <main id="main-content" className="flex-1 focus:outline-none" tabIndex={-1}>
        <Hero />
        <StudyLoop />
      </main>
      <Footer />
    </div>
  );
}
