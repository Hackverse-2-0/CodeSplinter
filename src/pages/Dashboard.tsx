import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { calculateHealthStatus, ANIMAL_EMOJIS } from "@/lib/vaccine-utils";
import { format, differenceInDays, subWeeks, isAfter } from "date-fns";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import Navbar from "@/components/Navbar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

interface Animal {
  id: string;
  animal_id: string;
  name: string;
  type: string;
  owner_name: string;
  village: string;
  owner_phone: string;
  next_vaccination_fmd: string | null;
  next_vaccination_hs: string | null;
  next_vaccination_bq: string | null;
  next_vaccination_ppr: string | null;
  next_vaccination_rabies: string | null;
  created_at: string;
}

const CHART_COLORS = ["hsl(142,72%,29%)", "hsl(21,90%,48%)", "hsl(38,92%,50%)", "hsl(200,70%,50%)", "hsl(280,60%,50%)", "hsl(0,70%,50%)", "hsl(160,60%,40%)", "hsl(60,70%,45%)"];

export default function Dashboard() {
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from("animals").select("*").then(({ data }) => {
      setAnimals((data as Animal[]) || []);
      setLoading(false);
    });
  }, []);

  const getStatus = (a: Animal) => calculateHealthStatus({
    fmd: a.next_vaccination_fmd, hs: a.next_vaccination_hs,
    bq: a.next_vaccination_bq, ppr: a.next_vaccination_ppr, rabies: a.next_vaccination_rabies,
  });

  const healthy = animals.filter((a) => getStatus(a) === "healthy").length;
  const dueSoon = animals.filter((a) => getStatus(a) === "due_soon").length;
  const overdue = animals.filter((a) => getStatus(a) === "overdue").length;

  // Type distribution for pie chart
  const typeMap = animals.reduce<Record<string, number>>((acc, a) => { acc[a.type] = (acc[a.type] || 0) + 1; return acc; }, {});
  const pieData = Object.entries(typeMap).map(([name, value]) => ({ name, value }));

  // Registrations per week (last 4 weeks)
  const now = new Date();
  const barData = [3, 2, 1, 0].map((w) => {
    const weekStart = subWeeks(now, w + 1);
    const weekEnd = subWeeks(now, w);
    const count = animals.filter((a) => {
      const d = new Date(a.created_at);
      return isAfter(d, weekStart) && !isAfter(d, weekEnd);
    }).length;
    return { week: `Week ${4 - w}`, count };
  });

  const filtered = animals.filter((a) =>
    a.village.toLowerCase().includes(search.toLowerCase()) ||
    a.type.toLowerCase().includes(search.toLowerCase()) ||
    a.animal_id.toLowerCase().includes(search.toLowerCase()) ||
    a.owner_name.toLowerCase().includes(search.toLowerCase())
  );

  // Overdue > 30 days
  const urgentAnimals = animals.filter((a) => {
    const dates = [a.next_vaccination_fmd, a.next_vaccination_hs, a.next_vaccination_bq, a.next_vaccination_ppr, a.next_vaccination_rabies].filter(Boolean);
    return dates.some((d) => differenceInDays(new Date(), new Date(d!)) > 30);
  });

  const exportCSV = () => {
    const header = "Animal ID,Name,Type,Owner,Village,Health Status\n";
    const rows = filtered.map((a) => `${a.animal_id},${a.name},${a.type},${a.owner_name},${a.village},${getStatus(a)}`).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "pashulink-animals.csv";
    link.click();
  };

  return (
    <>
      <Navbar />
      <div className="container py-6">
        <h1 className="mb-1 font-heading text-2xl font-bold">Panchayat Dashboard / पंचायत डैशबोर्ड</h1>
        <p className="mb-6 text-sm text-muted-foreground">Overview of all registered animals</p>

        {loading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : (
          <>
            {/* Stats */}
            <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                { label: "Total Animals / कुल पशु", value: animals.length, icon: "🐾" },
                { label: "Due This Week / इस सप्ताह देय", value: dueSoon, icon: "⏰" },
                { label: "Healthy / स्वस्थ", value: `${animals.length ? Math.round((healthy / animals.length) * 100) : 0}%`, icon: "✅" },
                { label: "Overdue / अतिदेय", value: overdue, icon: "🚨" },
              ].map((s) => (
                <div key={s.label} className="stat-card">
                  <div className="text-2xl">{s.icon}</div>
                  <div className="mt-1 text-2xl font-bold">{s.value}</div>
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Charts */}
            <div className="mb-6 grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border bg-card p-4">
                <h3 className="mb-3 font-heading text-sm font-semibold">Animal Type Distribution</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`}>
                      {pieData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <h3 className="mb-3 font-heading text-sm font-semibold">Registrations (Last 4 Weeks)</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={barData}>
                    <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(142,72%,29%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Urgent alerts */}
            {urgentAnimals.length > 0 && (
              <div className="mb-6 rounded-xl border-2 border-destructive/30 bg-destructive/5 p-4">
                <h3 className="mb-2 font-heading text-sm font-semibold text-destructive">
                  🚨 Animals Needing Immediate Attention ({urgentAnimals.length})
                </h3>
                <div className="space-y-2">
                  {urgentAnimals.slice(0, 5).map((a) => (
                    <div key={a.id} className="flex items-center justify-between rounded-lg bg-card p-3 text-sm">
                      <span>{ANIMAL_EMOJIS[a.type]} {a.name} ({a.animal_id})</span>
                      <span className="font-medium">{a.owner_name} — <a href={`tel:${a.owner_phone}`} className="text-primary">{a.owner_phone}</a></span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Table */}
            <div className="rounded-xl border bg-card">
              <div className="flex items-center justify-between border-b p-4">
                <Input placeholder="Search by village, type, ID..." value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
                <Button variant="outline" size="sm" onClick={exportCSV}>Export CSV</Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Animal ID</th>
                      <th className="px-4 py-3 text-left font-medium">Name</th>
                      <th className="px-4 py-3 text-left font-medium">Type</th>
                      <th className="px-4 py-3 text-left font-medium">Owner</th>
                      <th className="px-4 py-3 text-left font-medium">Village</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-left font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((a) => {
                      const s = getStatus(a);
                      return (
                        <tr key={a.id} className={`border-t ${s === "overdue" ? "bg-destructive/5" : s === "due_soon" ? "bg-warning/5" : ""}`}>
                          <td className="px-4 py-3 font-mono text-xs">{a.animal_id}</td>
                          <td className="px-4 py-3">{ANIMAL_EMOJIS[a.type]} {a.name}</td>
                          <td className="px-4 py-3">{a.type}</td>
                          <td className="px-4 py-3">{a.owner_name}</td>
                          <td className="px-4 py-3">{a.village}</td>
                          <td className="px-4 py-3">
                            <span className={`gov-badge ${s === "healthy" ? "status-healthy" : s === "due_soon" ? "status-due" : "status-overdue"}`}>
                              {s === "healthy" ? "Healthy" : s === "due_soon" ? "Due Soon" : "Overdue"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <Link to={`/animal/${a.animal_id}`} className="text-xs font-medium text-primary hover:underline">View</Link>
                          </td>
                        </tr>
                      );
                    })}
                    {filtered.length === 0 && (
                      <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No animals found</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
