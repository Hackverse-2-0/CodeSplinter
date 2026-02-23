import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { LogOut, Menu, X } from "lucide-react";
import { useState } from "react";

export default function Navbar() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const roleLinks = {
    farmer: [
      { to: "/register-animal", label: "Register Animal / पशु पंजीकरण" },
    ],
    panchayat: [
      { to: "/dashboard", label: "Dashboard / डैशबोर्ड" },
    ],
    vet: [
      { to: "/vet-alerts", label: "Alerts / अलर्ट" },
    ],
  };

  const links = profile ? roleLinks[profile.role] || [] : [];

  return (
    <nav className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="container flex h-14 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-heading text-lg font-bold text-primary">
          🐄 PashuLink
        </Link>

        {/* Desktop */}
        <div className="hidden items-center gap-4 md:flex">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              {l.label}
            </Link>
          ))}
          {user && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground">
                {profile?.name || user.email} ({profile?.role})
              </span>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                <LogOut className="mr-1 h-4 w-4" /> Logout
              </Button>
            </div>
          )}
        </div>

        {/* Mobile toggle */}
        <button className="md:hidden" onClick={() => setOpen(!open)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t bg-card px-4 pb-4 pt-2 md:hidden">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="block py-2 text-sm font-medium text-muted-foreground" onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          {user && (
            <Button variant="ghost" size="sm" className="mt-2 w-full justify-start" onClick={handleSignOut}>
              <LogOut className="mr-1 h-4 w-4" /> Logout
            </Button>
          )}
        </div>
      )}
    </nav>
  );
}
