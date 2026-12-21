import { FeatureGrid } from "@/components/FeatureGrid";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { StudyLoop } from "@/components/StudyLoop";

export default function HomePage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="flex-1">
        <Hero />
        <StudyLoop />
        <FeatureGrid />
      </main>
      <Footer />
    </div>
  );
}
