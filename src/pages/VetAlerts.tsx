import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { calculateHealthStatus, ANIMAL_EMOJIS, VACCINE_NAMES } from "@/lib/vaccine-utils";
import { differenceInDays, addDays } from "date-fns";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";

interface Animal {
  id: string;
  animal_id: string;
  name: string;
  type: string;
  owner_name: string;
  owner_phone: string;
  village: string;
  last_vaccination: string;
  next_vaccination_fmd: string | null;
  next_vaccination_hs: string | null;
  next_vaccination_bq: string | null;
  next_vaccination_ppr: string | null;
  next_vaccination_rabies: string | null;
}

interface DueVaccine {
  animal: Animal;
  vaccine: string;
  vaccineKey: string;
  dueDate: Date;
  daysUntil: number;
}

export default function VetAlerts() {
  const { user } = useAuth();
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAnimals = async () => {
    const { data } = await supabase.from("animals").select("*");
    setAnimals((data as Animal[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchAnimals(); }, []);

  // Find all vaccines due within 7 days or overdue
  const dueVaccines: DueVaccine[] = [];
  const now = new Date();
  const nextWeek = addDays(now, 7);

  animals.forEach((a) => {
    const checks: [string, string, string | null][] = [
      ["fmd", "FMD (Foot & Mouth)", a.next_vaccination_fmd],
      ["hs", "HS (Hemorrhagic Septicemia)", a.next_vaccination_hs],
      ["bq", "BQ (Black Quarter)", a.next_vaccination_bq],
      ["ppr", "PPR", a.next_vaccination_ppr],
      ["rabies", "Rabies", a.next_vaccination_rabies],
    ];
    checks.forEach(([key, name, date]) => {
      if (!date) return;
      const d = new Date(date);
      const days = differenceInDays(d, now);
      if (days <= 7) {
        dueVaccines.push({ animal: a, vaccine: name, vaccineKey: key, dueDate: d, daysUntil: days });
      }
    });
  });

  // Group by village
  const byVillage = dueVaccines.reduce<Record<string, DueVaccine[]>>((acc, dv) => {
    (acc[dv.animal.village] = acc[dv.animal.village] || []).push(dv);
    return acc;
  }, {});

  const villages = Object.keys(byVillage);

  const markVaccinated = async (dv: DueVaccine) => {
    const today = new Date();
    const colMap: Record<string, string> = {
      fmd: "next_vaccination_fmd",
      hs: "next_vaccination_hs",
      bq: "next_vaccination_bq",
      ppr: "next_vaccination_ppr",
      rabies: "next_vaccination_rabies",
    };
    const monthsMap: Record<string, number> = { fmd: 6, hs: 12, bq: 12, rabies: 12, ppr: 36 };
    const nextDate = addDays(today, (monthsMap[dv.vaccineKey] || 12) * 30);

    const { error } = await supabase
      .from("animals")
      .update({
        [colMap[dv.vaccineKey]]: nextDate.toISOString(),
        last_vaccination: today.toISOString(),
      })
      .eq("id", dv.animal.id);

    if (error) {
      toast.error("Failed to update: " + error.message);
    } else {
      toast.success(`${dv.vaccine} marked as done for ${dv.animal.name}!`);
      fetchAnimals();
    }
  };

  return (
    <>
      <Navbar />
      <div className="container py-6">
        <h1 className="mb-1 font-heading text-2xl font-bold">Vet Alerts / पशु चिकित्सा अलर्ट</h1>
        <p className="mb-6 text-sm text-muted-foreground">Animals due for vaccination this week</p>

        {loading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : (
          <>
            {/* Summary */}
            <div className="mb-6 rounded-xl border bg-secondary/10 p-4">
              <p className="text-base font-medium">
                You have <span className="font-bold text-secondary">{dueVaccines.length}</span> vaccinations to perform across <span className="font-bold text-secondary">{villages.length}</span> village(s) this week.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                आपको इस सप्ताह {villages.length} गाँव(ओं) में {dueVaccines.length} टीकाकरण करने हैं।
              </p>
            </div>

            {villages.length === 0 && (
              <div className="rounded-xl border bg-card p-8 text-center">
                <div className="text-4xl">✅</div>
                <p className="mt-2 font-medium">No vaccinations due this week!</p>
                <p className="text-sm text-muted-foreground">इस सप्ताह कोई टीकाकरण नहीं है!</p>
              </div>
            )}

            {villages.map((v) => (
              <div key={v} className="mb-6">
                <h2 className="mb-3 font-heading text-base font-semibold">
                  📍 {v}
                </h2>
                <div className="space-y-3">
                  {byVillage[v].map((dv, i) => (
                    <div key={i} className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3">
                        <span className="text-3xl">{ANIMAL_EMOJIS[dv.animal.type] || "🐾"}</span>
                        <div>
                          <div className="font-medium">{dv.animal.name} <span className="text-xs text-muted-foreground">({dv.animal.type})</span></div>
                          <div className="text-sm text-muted-foreground">
                            {dv.animal.owner_name} — <a href={`tel:${dv.animal.owner_phone}`} className="text-primary">{dv.animal.owner_phone}</a>
                          </div>
                          <div className="mt-1 text-sm">
                            <span className="font-medium">{dv.vaccine}</span>
                            {" — "}
                            <span className={dv.daysUntil < 0 ? "font-bold text-destructive" : "text-warning"}>
                              {dv.daysUntil < 0 ? `${Math.abs(dv.daysUntil)} days overdue` : dv.daysUntil === 0 ? "Due today" : `${dv.daysUntil} days remaining`}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button size="sm" className="h-10 shrink-0" onClick={() => markVaccinated(dv)}>
                        ✅ Mark Vaccinated
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}
