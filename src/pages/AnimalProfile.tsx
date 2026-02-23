import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ANIMAL_EMOJIS, VACCINE_NAMES, calculateHealthStatus } from "@/lib/vaccine-utils";
import { format, differenceInDays } from "date-fns";

interface Animal {
  animal_id: string;
  name: string;
  type: string;
  breed: string;
  age_months: number;
  gender: string;
  color_marking: string;
  village: string;
  owner_name: string;
  owner_phone: string;
  last_vaccination: string;
  next_vaccination_fmd: string | null;
  next_vaccination_hs: string | null;
  next_vaccination_bq: string | null;
  next_vaccination_ppr: string | null;
  next_vaccination_rabies: string | null;
  created_at: string;
  updated_at: string;
}

export default function AnimalProfile() {
  const { animalId } = useParams();
  const [animal, setAnimal] = useState<Animal | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("animals")
        .select("*")
        .eq("animal_id", animalId)
        .single();
      setAnimal(data as Animal | null);
      setLoading(false);
    };
    fetch();
  }, [animalId]);

  if (loading) return <div className="flex min-h-screen items-center justify-center"><p className="text-muted-foreground">Loading...</p></div>;
  if (!animal) return <div className="flex min-h-screen items-center justify-center"><p className="text-destructive">Animal not found / पशु नहीं मिला</p></div>;

  const healthStatus = calculateHealthStatus({
    fmd: animal.next_vaccination_fmd,
    hs: animal.next_vaccination_hs,
    bq: animal.next_vaccination_bq,
    ppr: animal.next_vaccination_ppr,
    rabies: animal.next_vaccination_rabies,
  });

  const statusConfig = {
    healthy: { label: "Healthy / स्वस्थ", className: "status-healthy" },
    due_soon: { label: "Vaccine Due Soon / टीका शीघ्र देय", className: "status-due" },
    overdue: { label: "Overdue / अतिदेय", className: "status-overdue" },
  };
  const status = statusConfig[healthStatus];

  const vaccines = [
    { key: "fmd", date: animal.next_vaccination_fmd },
    { key: "hs", date: animal.next_vaccination_hs },
    { key: "bq", date: animal.next_vaccination_bq },
    { key: "ppr", date: animal.next_vaccination_ppr },
    { key: "rabies", date: animal.next_vaccination_rabies },
  ].filter((v) => v.date);

  const shareUrl = window.location.href;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`PashuLink Animal Profile: ${animal.name} (${animal.animal_id})\n${shareUrl}`)}`;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-primary px-4 py-3 text-center text-primary-foreground">
        <span className="font-heading text-sm font-bold">🐄 PashuLink — Digital Animal Health Certificate</span>
      </div>

      <div className="container max-w-lg py-6">
        <div className="animate-fade-in rounded-xl border-2 border-primary/20 bg-card p-6 shadow-sm">
          {/* Emoji + Name */}
          <div className="text-center">
            <div className="text-6xl">{ANIMAL_EMOJIS[animal.type] || "🐾"}</div>
            <h1 className="mt-2 font-heading text-2xl font-bold">{animal.name}</h1>
            <div className="font-mono text-sm text-muted-foreground">{animal.animal_id}</div>
            <div className={`gov-badge mx-auto mt-3 ${status.className}`}>{status.label}</div>
          </div>

          {/* Owner details */}
          <div className="mt-6 grid grid-cols-3 gap-3 rounded-lg bg-muted/50 p-4 text-center text-sm">
            <div>
              <div className="text-xs text-muted-foreground">Owner / मालिक</div>
              <div className="font-medium">{animal.owner_name}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Village / गाँव</div>
              <div className="font-medium">{animal.village}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Phone / फ़ोन</div>
              <a href={`tel:${animal.owner_phone}`} className="font-medium text-primary">{animal.owner_phone}</a>
            </div>
          </div>

          {/* Animal details */}
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between border-b py-2">
              <span className="text-muted-foreground">Breed / नस्ल</span>
              <span className="font-medium">{animal.breed || "—"}</span>
            </div>
            <div className="flex justify-between border-b py-2">
              <span className="text-muted-foreground">Age / उम्र</span>
              <span className="font-medium">{animal.age_months} months</span>
            </div>
            <div className="flex justify-between border-b py-2">
              <span className="text-muted-foreground">Gender / लिंग</span>
              <span className="font-medium">{animal.gender}</span>
            </div>
            <div className="flex justify-between border-b py-2">
              <span className="text-muted-foreground">Color / रंग</span>
              <span className="font-medium">{animal.color_marking || "—"}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Last Vaccination</span>
              <span className="font-medium">{animal.last_vaccination ? format(new Date(animal.last_vaccination), "dd MMM yyyy") : "—"}</span>
            </div>
          </div>

          {/* Vaccine schedule */}
          <div className="mt-5">
            <h3 className="mb-2 font-heading text-sm font-semibold">Upcoming Vaccinations / आगामी टीकाकरण</h3>
            <div className="overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Vaccine</th>
                    <th className="px-3 py-2 text-left font-medium">Due Date</th>
                    <th className="px-3 py-2 text-left font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {vaccines.map(({ key, date }) => {
                    const d = new Date(date!);
                    const days = differenceInDays(d, new Date());
                    const isOverdue = days < 0;
                    const isDueSoon = days >= 0 && days <= 7;
                    return (
                      <tr key={key} className="border-t">
                        <td className="px-3 py-2">{VACCINE_NAMES[key]}</td>
                        <td className="px-3 py-2">{format(d, "dd MMM yyyy")}</td>
                        <td className={`px-3 py-2 font-medium ${isOverdue ? "text-destructive" : isDueSoon ? "text-warning" : "text-success"}`}>
                          {isOverdue ? `${Math.abs(days)}d overdue` : isDueSoon ? `${days}d remaining` : `${days}d remaining`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 text-center text-xs text-muted-foreground">
            Last Updated: {format(new Date(animal.updated_at), "dd MMM yyyy, hh:mm a")}
          </div>
        </div>
      </div>

      {/* WhatsApp floating button */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[hsl(142,70%,45%)] text-2xl shadow-lg transition-transform hover:scale-110"
        title="Share on WhatsApp"
      >
        💬
      </a>
    </div>
  );
}
