import { useState, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { QRCodeCanvas } from "qrcode.react";
import {
  ANIMAL_TYPES,
  ANIMAL_EMOJIS,
  VACCINE_NAMES,
  generateAnimalId,
  calculateNextVaccinations,
} from "@/lib/vaccine-utils";
import { format } from "date-fns";
import Navbar from "@/components/Navbar";

export default function RegisterAnimal() {
  const { user, profile } = useAuth();
  const [form, setForm] = useState({
    type: "Cow",
    name: "",
    breed: "",
    ageMonths: "",
    gender: "Male",
    colorMarking: "",
    village: profile?.village || "",
    ownerName: profile?.name || "",
    ownerPhone: "",
    lastVaccination: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    animalId: string;
    qrUrl: string;
    vaccines: { fmd: Date | null; hs: Date | null; bq: Date | null; ppr: Date | null; rabies: Date | null };
  } | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);

  const set = (key: string, value: string) => setForm((p) => ({ ...p, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);

    try {
      const animalId = generateAnimalId();
      const lastVacDate = new Date(form.lastVaccination);
      const vaccines = calculateNextVaccinations(lastVacDate, form.type);
      const qrUrl = `${window.location.origin}/animal/${animalId}`;

      const { error } = await supabase.from("animals").insert({
        animal_id: animalId,
        name: form.name,
        type: form.type,
        breed: form.breed,
        age_months: parseInt(form.ageMonths) || 0,
        gender: form.gender,
        color_marking: form.colorMarking,
        village: form.village,
        owner_name: form.ownerName,
        owner_phone: form.ownerPhone,
        last_vaccination: lastVacDate.toISOString(),
        next_vaccination_fmd: vaccines.fmd?.toISOString() || null,
        next_vaccination_hs: vaccines.hs?.toISOString() || null,
        next_vaccination_bq: vaccines.bq?.toISOString() || null,
        next_vaccination_ppr: vaccines.ppr?.toISOString() || null,
        next_vaccination_rabies: vaccines.rabies?.toISOString() || null,
        health_status: "healthy",
        registered_by: user.id,
      });

      if (error) throw error;

      setResult({ animalId, qrUrl, vaccines });
      toast.success("Animal registered successfully! / पशु पंजीकरण सफल!");
    } catch (err: any) {
      toast.error(err.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  const downloadQR = () => {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `PashuLink-${result?.animalId}.png`;
    link.href = url;
    link.click();
  };

  if (result) {
    const vaccineEntries = Object.entries(result.vaccines).filter(([, v]) => v !== null) as [string, Date][];
    return (
      <>
        <Navbar />
        <div className="container max-w-lg animate-fade-in py-10 text-center">
          <div className="rounded-xl border bg-card p-8 shadow-sm">
            <div className="text-5xl">{ANIMAL_EMOJIS[form.type] || "🐾"}</div>
            <h2 className="mt-3 font-heading text-xl font-bold text-primary">Registration Successful!</h2>
            <p className="text-sm text-muted-foreground">पशु पंजीकरण सफल!</p>

            <div className="mt-4 rounded-lg bg-accent p-3 text-center">
              <div className="text-xs text-muted-foreground">Animal ID / पशु आईडी</div>
              <div className="font-mono text-lg font-bold text-primary">{result.animalId}</div>
            </div>

            <div ref={qrRef} className="my-6 flex justify-center">
              <QRCodeCanvas value={result.qrUrl} size={200} level="H" includeMargin />
            </div>

            <Button onClick={downloadQR} className="h-12 w-full">
              Download QR Code / QR कोड डाउनलोड करें
            </Button>

            {/* Vaccine schedule table */}
            <div className="mt-6 text-left">
              <h3 className="mb-2 font-heading text-sm font-semibold">Upcoming Vaccinations / आगामी टीकाकरण</h3>
              <div className="overflow-hidden rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Vaccine</th>
                      <th className="px-3 py-2 text-left font-medium">Due Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vaccineEntries.map(([key, date]) => (
                      <tr key={key} className="border-t">
                        <td className="px-3 py-2">{VACCINE_NAMES[key] || key}</td>
                        <td className="px-3 py-2">{format(date!, "dd MMM yyyy")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <Button variant="outline" className="mt-4 h-12 w-full" onClick={() => setResult(null)}>
              Register Another / एक और पशु पंजीकृत करें
            </Button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container max-w-lg py-8">
        <h1 className="mb-1 font-heading text-2xl font-bold">Register Animal</h1>
        <p className="mb-6 text-sm text-muted-foreground">पशु पंजीकरण फॉर्म</p>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border bg-card p-6 shadow-sm">
          {/* Animal Type */}
          <div>
            <Label>Animal Type / पशु प्रकार</Label>
            <select
              value={form.type}
              onChange={(e) => set("type", e.target.value)}
              className="mt-1 flex h-12 w-full rounded-md border border-input bg-background px-3 text-base"
            >
              {ANIMAL_TYPES.map((t) => (
                <option key={t} value={t}>{ANIMAL_EMOJIS[t]} {t}</option>
              ))}
            </select>
          </div>

          <div>
            <Label>Animal Name / पशु का नाम</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Lakshmi / लक्ष्मी" required className="mt-1 h-12" />
          </div>

          <div>
            <Label>Breed / नस्ल</Label>
            <Input value={form.breed} onChange={(e) => set("breed", e.target.value)} placeholder="e.g. Gir, Sahiwal / गिर, साहीवाल" className="mt-1 h-12" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Age (months) / उम्र (महीने)</Label>
              <Input type="number" min="0" value={form.ageMonths} onChange={(e) => set("ageMonths", e.target.value)} placeholder="24" required className="mt-1 h-12" />
            </div>
            <div>
              <Label>Gender / लिंग</Label>
              <div className="mt-1 flex gap-4 pt-2">
                {["Male", "Female"].map((g) => (
                  <label key={g} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="gender" value={g} checked={form.gender === g} onChange={(e) => set("gender", e.target.value)} />
                    {g} / {g === "Male" ? "नर" : "मादा"}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div>
            <Label>Color/Marking / रंग/चिन्ह</Label>
            <Input value={form.colorMarking} onChange={(e) => set("colorMarking", e.target.value)} placeholder="e.g. White with brown spots / सफ़ेद भूरे धब्बे" className="mt-1 h-12" />
          </div>

          <div>
            <Label>Village / गाँव</Label>
            <Input value={form.village} onChange={(e) => set("village", e.target.value)} placeholder="Village name / गाँव का नाम" required className="mt-1 h-12" />
          </div>

          <div>
            <Label>Owner Name / मालिक का नाम</Label>
            <Input value={form.ownerName} onChange={(e) => set("ownerName", e.target.value)} placeholder="Owner name / मालिक का नाम" required className="mt-1 h-12" />
          </div>

          <div>
            <Label>Owner Phone / फ़ोन नंबर</Label>
            <Input type="tel" value={form.ownerPhone} onChange={(e) => set("ownerPhone", e.target.value)} placeholder="9876543210" required className="mt-1 h-12" />
          </div>

          <div>
            <Label>Last Vaccination Date / अंतिम टीकाकरण तिथि</Label>
            <Input type="date" value={form.lastVaccination} onChange={(e) => set("lastVaccination", e.target.value)} required className="mt-1 h-12" />
          </div>

          <Button type="submit" className="h-12 w-full text-base" disabled={submitting}>
            {submitting ? "Registering..." : "Register Animal / पशु पंजीकृत करें"}
          </Button>
        </form>
      </div>
    </>
  );
}
