import { XmlConverter } from "@/components/XmlConverter";
import { ThemeToggle } from "@/components/ThemeToggle";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <header className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold mb-2">XML Converter</h1>
            <p className="text-muted-foreground">
              Convert Android Component Info to App Adaptation Format
            </p>
          </div>
          <ThemeToggle />
        </header>

        <XmlConverter />
      </div>
    </div>
  );
};

export default Index;
