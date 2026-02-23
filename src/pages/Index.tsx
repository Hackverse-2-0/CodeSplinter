import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const ROLES = [
  { key: "farmer", emoji: "🌾", label: "Farmer", hindi: "किसान" },
  { key: "panchayat", emoji: "🏛️", label: "Panchayat", hindi: "पंचायत" },
  { key: "vet", emoji: "👨‍⚕️", label: "Vet", hindi: "पशु चिकित्सक" },
] as const;

export default function Index() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [village, setVillage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { signIn, signUp } = useAuth();

  // Redirect if already logged in
  if (user && profile) {
    const dest = profile.role === "farmer" ? "/register-animal" : profile.role === "panchayat" ? "/dashboard" : "/vet-alerts";
    navigate(dest, { replace: true });
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;
    setSubmitting(true);
    try {
      if (isSignUp) {
        await signUp(email, password, name, selectedRole, village);
        toast.success("Account created! / खाता बनाया गया!");
      } else {
        await signIn(email, password);
        toast.success("Logged in! / लॉगिन सफल!");
      }
    } catch (err: any) {
      toast.error(err.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden bg-primary px-4 py-16 text-primary-foreground md:py-24">
        <div className="container text-center">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-primary-foreground/10 px-4 py-1.5 text-sm font-medium backdrop-blur">
            🇮🇳 Digital India Initiative
          </div>
          <h1 className="font-heading text-3xl font-extrabold leading-tight md:text-5xl">
            हर पशु की एक डिजिटल पहचान
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base opacity-90 md:text-lg">
            Smart Livestock Management for Rural India
          </p>
        </div>
      </section>

      {/* Stats bar */}
      <div className="border-b bg-card">
        <div className="container grid grid-cols-3 divide-x text-center">
          {[
            { value: "535M", label: "Livestock / पशुधन" },
            { value: "100M", label: "Farmers / किसान" },
            { value: "0", label: "Digital Records / डिजिटल रिकॉर्ड" },
          ].map((s) => (
            <div key={s.label} className="px-2 py-4">
              <div className="text-xl font-bold text-secondary md:text-2xl">{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Role selection + Auth */}
      <section className="container flex-1 py-10">
        {!selectedRole ? (
          <>
            <h2 className="mb-6 text-center font-heading text-xl font-bold">
              Select Your Role / अपनी भूमिका चुनें
            </h2>
            <div className="mx-auto grid max-w-2xl gap-4 sm:grid-cols-3">
              {ROLES.map((r) => (
                <button
                  key={r.key}
                  onClick={() => setSelectedRole(r.key)}
                  className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-border bg-card p-6 shadow-sm transition-all hover:border-primary hover:shadow-md active:scale-[0.98]"
                >
                  <span className="text-4xl">{r.emoji}</span>
                  <span className="font-heading text-base font-semibold">{r.label}</span>
                  <span className="font-hindi text-sm text-muted-foreground">{r.hindi}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="mx-auto max-w-sm">
            <button
              onClick={() => setSelectedRole(null)}
              className="mb-4 text-sm text-muted-foreground hover:text-foreground"
            >
              ← Back to role selection
            </button>
            <div className="rounded-xl border bg-card p-6 shadow-sm">
              <h2 className="mb-1 font-heading text-lg font-bold">
                {isSignUp ? "Create Account" : "Login"} as {ROLES.find((r) => r.key === selectedRole)?.label}
              </h2>
              <p className="mb-5 text-sm text-muted-foreground">
                {isSignUp ? "नया खाता बनाएं" : "लॉगिन करें"}
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                {isSignUp && (
                  <>
                    <div>
                      <Label htmlFor="name">Name / नाम</Label>
                      <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your name / अपना नाम दर्ज करें" required className="mt-1 h-12" />
                    </div>
                    <div>
                      <Label htmlFor="village">Village / गाँव</Label>
                      <Input id="village" value={village} onChange={(e) => setVillage(e.target.value)} placeholder="Village name / गाँव का नाम" required className="mt-1 h-12" />
                    </div>
                  </>
                )}
                <div>
                  <Label htmlFor="email">Email / ईमेल</Label>
                  <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" required className="mt-1 h-12" />
                </div>
                <div>
                  <Label htmlFor="password">Password / पासवर्ड</Label>
                  <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} className="mt-1 h-12" />
                </div>
                <Button type="submit" className="h-12 w-full text-base" disabled={submitting}>
                  {submitting ? "Please wait..." : isSignUp ? "Create Account / खाता बनाएं" : "Login / लॉगिन"}
                </Button>
              </form>

              <p className="mt-4 text-center text-sm text-muted-foreground">
                {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
                <button onClick={() => setIsSignUp(!isSignUp)} className="font-medium text-primary hover:underline">
                  {isSignUp ? "Login" : "Sign Up"}
                </button>
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="border-t bg-card py-4 text-center text-xs text-muted-foreground">
        🐄 PashuLink — Smart Livestock Identity Network | Made for Digital India 🇮🇳
      </footer>
    </div>
  );
}
