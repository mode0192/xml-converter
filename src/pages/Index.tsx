import { XmlConverter } from "@/components/XmlConverter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";

const Index = () => {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        
        <div className="flex-1 flex flex-col">
          <header className="h-16 border-b border-border flex items-center px-6 gap-4">
            <SidebarTrigger />
            <div className="flex-1">
              <h1 className="text-2xl font-bold">XML Converter</h1>
              <p className="text-sm text-muted-foreground">
                Convert Android Component Info to App Adaptation Format
              </p>
            </div>
            <ThemeToggle />
          </header>

          <main className="flex-1 overflow-auto">
            <div className="container mx-auto px-6 py-8 max-w-7xl">
              <XmlConverter />
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Index;
