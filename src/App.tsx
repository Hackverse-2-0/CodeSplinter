import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/lib/auth-context";
import Index from "./pages/Index";
import RegisterAnimal from "./pages/RegisterAnimal";
import AnimalProfile from "./pages/AnimalProfile";
import Dashboard from "./pages/Dashboard";
import VetAlerts from "./pages/VetAlerts";
import FarmerDashboard from "./pages/FarmerDashboard";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/register-animal" element={<RegisterAnimal />} />
            <Route path="/farmer" element={<FarmerDashboard />} />
            <Route path="/animal/:animalId" element={<AnimalProfile />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/vet-alerts" element={<VetAlerts />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
