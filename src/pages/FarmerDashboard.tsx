import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { calculateHealthStatus, ANIMAL_EMOJIS, VACCINE_NAMES, ANIMAL_TYPES, generateAnimalId, calculateNextVaccinations } from "@/lib/vaccine-utils";
import { differenceInDays, format, addDays } from "date-fns";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { QRCodeCanvas } from "qrcode.react";

// ─── Types ─────────────────────────────────────────────────────────────────
interface Animal {
    id: string;
    animal_id: string;
    name: string;
    type: string;
    breed: string;
    age_months: number;
    gender: string;
    village: string;
    owner_name: string;
    owner_phone: string;
    last_vaccination: string | null;
    next_vaccination_fmd: string | null;
    next_vaccination_hs: string | null;
    next_vaccination_bq: string | null;
    next_vaccination_ppr: string | null;
    next_vaccination_rabies: string | null;
    created_at: string;
    registered_by: string;
}

interface Reminder {
    id: string;
    title: string;
    description: string;
    reminder_date: string;
    animal_id: string | null;
    completed: boolean;
    created_at: string;
}

interface VetProfile {
    id: string;
    name: string;
    village: string;
}

interface Consultation {
    id: string;
    vet_id: string | null;
    animal_id: string | null;
    problem: string;
    status: string;
    scheduled_date: string | null;
    created_at: string;
}

// ─── Tab type ───────────────────────────────────────────────────────────────
type Tab = "dashboard" | "animals" | "vaccination" | "reminders" | "consultation";

const TABS: { key: Tab; icon: string; label: string }[] = [
    { key: "dashboard", icon: "🏠", label: "डेशबोर्ड" },
    { key: "animals", icon: "🐄", label: "मेरे पशु" },
    { key: "vaccination", icon: "💉", label: "टीकाकरण" },
    { key: "reminders", icon: "🔔", label: "अनुस्मारक" },
    { key: "consultation", icon: "👨‍⚕️", label: "परामर्श" },
];

// ══════════════════════════════════════════════════════════════════════════════
export default function FarmerDashboard() {
    const { user, profile, signOut } = useAuth();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<Tab>("dashboard");

    // Data
    const [animals, setAnimals] = useState<Animal[]>([]);
    const [reminders, setReminders] = useState<Reminder[]>([]);
    const [vets, setVets] = useState<VetProfile[]>([]);
    const [consultations, setConsultations] = useState<Consultation[]>([]);
    const [loading, setLoading] = useState(true);

    // Modal / form states
    const [showAddAnimal, setShowAddAnimal] = useState(false);
    const [showAddReminder, setShowAddReminder] = useState(false);

    useEffect(() => {
        if (!user) { navigate("/"); return; }
        fetchAll();
    }, [user]);

    const fetchAll = async () => {
        setLoading(true);
        const [animalsRes, remindersRes, vetsRes, consultRes] = await Promise.all([
            supabase.from("animals").select("*").eq("registered_by", user!.id),
            supabase.from("reminders").select("*").eq("user_id", user!.id).order("reminder_date"),
            supabase.from("profiles").select("id, name, village").eq("role", "vet"),
            supabase.from("consultations").select("*").eq("farmer_id", user!.id).order("created_at", { ascending: false }),
        ]);
        setAnimals((animalsRes.data as Animal[]) || []);
        setReminders((remindersRes.data as Reminder[]) || []);
        setVets((vetsRes.data as VetProfile[]) || []);
        setConsultations((consultRes.data as Consultation[]) || []);
        setLoading(false);
    };

    const handleSignOut = async () => { await signOut(); navigate("/"); };

    // ─── Derived stats ────────────────────────────────────────────────────────
    const now = new Date();
    const next7 = addDays(now, 7);

    const getVaccineDates = (a: Animal) => [
        a.next_vaccination_fmd, a.next_vaccination_hs, a.next_vaccination_bq,
        a.next_vaccination_ppr, a.next_vaccination_rabies,
    ].filter(Boolean) as string[];

    const pendingCount = animals.filter(a =>
        getVaccineDates(a).some(d => differenceInDays(new Date(d), now) <= 30)
    ).length;

    const dueSoon7 = animals.filter(a =>
        getVaccineDates(a).some(d => {
            const days = differenceInDays(new Date(d), now);
            return days >= 0 && days <= 7;
        })
    ).length;

    const completedVaccines = animals.filter(a =>
        calculateHealthStatus({ fmd: a.next_vaccination_fmd, hs: a.next_vaccination_hs, bq: a.next_vaccination_bq, ppr: a.next_vaccination_ppr, rabies: a.next_vaccination_rabies }) === "healthy"
    ).length;

    // ─── Recent activity ──────────────────────────────────────────────────────
    const recentActivity = [
        ...animals.slice(0, 3).map(a => ({
            icon: ANIMAL_EMOJIS[a.type] || "🐾",
            text: `${a.name} पंजीकृत किया`,
            time: format(new Date(a.created_at), "dd MMM"),
        })),
        ...consultations.slice(0, 2).map(c => ({
            icon: "👨‍⚕️",
            text: `परामर्श अनुरोध: ${c.problem.slice(0, 30)}`,
            time: format(new Date(c.created_at), "dd MMM"),
        })),
    ].sort(() => Math.random() - 0.5).slice(0, 5);

    return (
        <div className="min-h-screen bg-[#f0faf4]">
            {/* ── Top Navbar ──────────────────────────────────────────────────── */}
            <nav className="sticky top-0 z-50 bg-[#1a7a3c] text-white shadow-lg">
                <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-2">
                        <span className="text-2xl">🐄</span>
                        <div>
                            <div className="font-bold leading-tight text-base">पशुधन पंचायत प्रो</div>
                            <div className="text-xs text-green-200">गाँव: {profile?.village || "—"}</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="text-right">
                            <div className="font-semibold text-sm">{profile?.name?.toUpperCase() || user?.email}</div>
                            <div className="text-xs text-green-200">👨‍🌾 किसान</div>
                        </div>
                        <button
                            onClick={handleSignOut}
                            className="rounded-lg border border-white/30 px-3 py-1.5 text-sm font-medium hover:bg-white/10 transition-colors"
                        >
                            लॉगआउट
                        </button>
                    </div>
                </div>

                {/* Tab Bar */}
                <div className="mx-auto flex max-w-5xl overflow-x-auto border-t border-white/20">
                    {TABS.map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`flex shrink-0 items-center gap-1.5 px-4 py-3 text-sm font-medium transition-colors ${activeTab === tab.key
                                    ? "border-b-2 border-white bg-white/10 text-white"
                                    : "text-green-200 hover:text-white"
                                }`}
                        >
                            <span>{tab.icon}</span>
                            <span>{tab.label}</span>
                        </button>
                    ))}
                </div>
            </nav>

            {/* ── Content ─────────────────────────────────────────────────────── */}
            <div className="mx-auto max-w-5xl p-4">
                {loading ? (
                    <div className="flex h-64 items-center justify-center text-gray-500">लोड हो रहा है...</div>
                ) : (
                    <>
                        {activeTab === "dashboard" && <DashboardTab animals={animals} pendingCount={pendingCount} dueSoon7={dueSoon7} completedVaccines={completedVaccines} recentActivity={recentActivity} profile={profile} onRegister={() => setActiveTab("animals")} onConsult={() => setActiveTab("consultation")} />}
                        {activeTab === "animals" && <AnimalsTab animals={animals} onAddNew={() => setShowAddAnimal(true)} navigate={navigate} />}
                        {activeTab === "vaccination" && <VaccinationTab animals={animals} />}
                        {activeTab === "reminders" && <RemindersTab reminders={reminders} animals={animals} onAddNew={() => setShowAddReminder(true)} onToggle={async (r) => {
                            await supabase.from("reminders").update({ completed: !r.completed }).eq("id", r.id);
                            fetchAll();
                        }} onDelete={async (id) => {
                            await supabase.from("reminders").delete().eq("id", id);
                            fetchAll();
                            toast.success("अनुस्मारक हटाया गया");
                        }} />}
                        {activeTab === "consultation" && <ConsultationTab vets={vets} consultations={consultations} animals={animals} user={user} onBooked={fetchAll} />}
                    </>
                )}
            </div>

            {/* ── Modals ──────────────────────────────────────────────────────── */}
            {showAddAnimal && (
                <AddAnimalModal user={user} profile={profile} onClose={() => setShowAddAnimal(false)} onSaved={() => { setShowAddAnimal(false); fetchAll(); toast.success("पशु सफलतापूर्वक जोड़ा गया!"); }} />
            )}
            {showAddReminder && (
                <AddReminderModal user={user} animals={animals} onClose={() => setShowAddReminder(false)} onSaved={() => { setShowAddReminder(false); fetchAll(); toast.success("अनुस्मारक जोड़ा गया!"); }} />
            )}
        </div>
    );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Components ────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

function DashboardTab({ animals, pendingCount, dueSoon7, completedVaccines, recentActivity, profile, onRegister, onConsult }: any) {
    return (
        <div className="space-y-5">
            {/* Welcome */}
            <div className="rounded-2xl bg-gradient-to-r from-[#1a7a3c] to-[#2da55e] p-5 text-white shadow-md">
                <h2 className="text-xl font-bold">स्वागत है, {profile?.name?.toUpperCase() || "किसान"}!</h2>
                <p className="mt-1 text-sm text-green-100">आपके पशुओं की सेहत हमारी प्राथमिकता है</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                    { icon: "🐄", value: animals.length, label: "कुल पशु", color: "bg-white" },
                    { icon: "💉", value: pendingCount, label: "पेंडिंग टीके", color: "bg-blue-50" },
                    { icon: "⏰", value: dueSoon7, label: "7 दिन में", color: "bg-amber-50", urgent: dueSoon7 > 0 },
                    { icon: "✅", value: completedVaccines, label: "पूर्ण टीके", color: "bg-green-50" },
                ].map(s => (
                    <div key={s.label} className={`${s.color} rounded-2xl border border-gray-100 p-4 shadow-sm flex items-center gap-3`}>
                        <span className="text-2xl">{s.icon}</span>
                        <div>
                            <div className={`text-2xl font-bold ${s.urgent ? "text-amber-500" : "text-gray-800"}`}>{s.value}</div>
                            <div className="text-xs text-gray-500">{s.label}</div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-3">
                <button onClick={onRegister} className="flex items-center justify-center gap-2 rounded-2xl bg-[#1a7a3c] py-4 text-sm font-semibold text-white shadow-md hover:bg-[#15623000] transition-colors" style={{ backgroundColor: "#1a7a3c" }}>
                    <span className="text-lg">➕</span> पशु पंजीकृत करें
                </button>
                <button onClick={onConsult} className="flex items-center justify-center gap-2 rounded-2xl bg-[#2563eb] py-4 text-sm font-semibold text-white shadow-md hover:bg-blue-700 transition-colors">
                    <span className="text-lg">👨‍⚕️</span> डॉक्टर से पूछें
                </button>
            </div>

            {/* Recent Activity */}
            <div className="rounded-2xl bg-white p-4 shadow-sm border border-gray-100">
                <h3 className="mb-3 flex items-center gap-2 font-bold text-gray-700">
                    <span>📋</span> हाल की गतिविधियां
                </h3>
                {recentActivity.length === 0 ? (
                    <p className="text-center text-sm text-gray-400 py-4">कोई गतिविधि नहीं</p>
                ) : (
                    <div className="space-y-3">
                        {recentActivity.map((a: any, i: number) => (
                            <div key={i} className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                                <span className="text-xl">{a.icon}</span>
                                <div className="flex-1 text-sm text-gray-700">{a.text}</div>
                                <div className="text-xs text-gray-400">{a.time}</div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
function AnimalsTab({ animals, onAddNew, navigate }: any) {
    return (
        <div>
            <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2"><span>🐄</span> मेरे पशु</h2>
                <button onClick={onAddNew} className="flex items-center gap-2 rounded-xl bg-[#1a7a3c] px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-[#155e32] transition-colors">
                    ➕ नया पशु जोड़ें
                </button>
            </div>

            {animals.length === 0 ? (
                <div className="rounded-2xl bg-white p-10 text-center shadow-sm border border-gray-100">
                    <div className="text-5xl mb-3">🐾</div>
                    <p className="text-gray-500 text-sm">कोई पशु पंजीकृत नहीं। ऊपर दिए गए बटन से नया पशु जोड़ें।</p>
                </div>
            ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                    {animals.map((a: Animal) => {
                        const status = calculateHealthStatus({ fmd: a.next_vaccination_fmd, hs: a.next_vaccination_hs, bq: a.next_vaccination_bq, ppr: a.next_vaccination_ppr, rabies: a.next_vaccination_rabies });
                        const statusColor = status === "healthy" ? "bg-green-100 text-green-700" : status === "due_soon" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700";
                        const statusLabel = status === "healthy" ? "✅ स्वस्थ" : status === "due_soon" ? "⏰ शीघ्र देय" : "🚨 अतिदेय";
                        return (
                            <div key={a.id} className="rounded-2xl bg-white p-4 shadow-sm border border-gray-100 hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/animal/${a.animal_id}`)}>
                                <div className="flex items-start gap-3">
                                    <span className="text-4xl">{ANIMAL_EMOJIS[a.type] || "🐾"}</span>
                                    <div className="flex-1">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-gray-800">{a.name}</span>
                                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor}`}>{statusLabel}</span>
                                        </div>
                                        <div className="text-xs text-gray-500 mt-0.5">{a.type} • {a.breed || "नस्ल अज्ञात"}</div>
                                        <div className="text-xs text-gray-400 mt-1">ID: {a.animal_id}</div>
                                        {a.last_vaccination && (
                                            <div className="text-xs text-gray-400">अंतिम टीका: {format(new Date(a.last_vaccination), "dd MMM yyyy")}</div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
function VaccinationTab({ animals }: any) {
    const now = new Date();
    interface VaccEntry { animal: Animal; vaccine: string; dueDate: Date; days: number; }
    const entries: VaccEntry[] = [];

    animals.forEach((a: Animal) => {
        const checks: [string, string | null][] = [
            [VACCINE_NAMES.fmd, a.next_vaccination_fmd],
            [VACCINE_NAMES.hs, a.next_vaccination_hs],
            [VACCINE_NAMES.bq, a.next_vaccination_bq],
            [VACCINE_NAMES.ppr, a.next_vaccination_ppr],
            [VACCINE_NAMES.rabies, a.next_vaccination_rabies],
        ];
        checks.forEach(([name, date]) => {
            if (!date) return;
            const d = new Date(date);
            const days = differenceInDays(d, now);
            entries.push({ animal: a, vaccine: name, dueDate: d, days });
        });
    });

    entries.sort((a, b) => a.days - b.days);
    const overdue = entries.filter(e => e.days < 0);
    const upcoming = entries.filter(e => e.days >= 0);

    return (
        <div className="space-y-5">
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2"><span>💉</span> टीकाकरण</h2>

            {entries.length === 0 ? (
                <div className="rounded-2xl bg-white p-10 text-center shadow-sm border border-gray-100">
                    <div className="text-5xl mb-3">✅</div>
                    <p className="text-gray-500 text-sm">कोई टीकाकरण देय नहीं है। पहले पशु पंजीकृत करें।</p>
                </div>
            ) : (
                <>
                    {overdue.length > 0 && (
                        <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                            <h3 className="mb-3 font-bold text-red-700 flex items-center gap-2"><span>🚨</span> अतिदेय टीके ({overdue.length})</h3>
                            <div className="space-y-2">
                                {overdue.map((e, i) => (
                                    <VaccCard key={i} entry={e} />
                                ))}
                            </div>
                        </div>
                    )}
                    {upcoming.length > 0 && (
                        <div>
                            <h3 className="mb-3 font-bold text-gray-700 flex items-center gap-2"><span>📅</span> आगामी टीके ({upcoming.length})</h3>
                            <div className="space-y-2">
                                {upcoming.map((e, i) => (
                                    <VaccCard key={i} entry={e} />
                                ))}
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

interface VaccEntry2 { animal: Animal; vaccine: string; dueDate: Date; days: number; }
function VaccCard({ entry }: { entry: VaccEntry2 }) {
    const isOverdue = entry.days < 0;
    const isDueSoon = entry.days >= 0 && entry.days <= 7;
    return (
        <div className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm border border-gray-100">
            <span className="text-2xl">{ANIMAL_EMOJIS[entry.animal.type] || "🐾"}</span>
            <div className="flex-1">
                <div className="font-medium text-sm text-gray-800">{entry.animal.name}</div>
                <div className="text-xs text-gray-500">{entry.vaccine}</div>
            </div>
            <div className="text-right">
                <div className="text-xs text-gray-400">{format(entry.dueDate, "dd MMM")}</div>
                <div className={`text-xs font-semibold ${isOverdue ? "text-red-600" : isDueSoon ? "text-amber-600" : "text-green-600"}`}>
                    {isOverdue ? `${Math.abs(entry.days)} दिन बाद` : entry.days === 0 ? "आज" : `${entry.days} दिन शेष`}
                </div>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
function RemindersTab({ reminders, animals, onAddNew, onToggle, onDelete }: any) {
    const pending = reminders.filter((r: Reminder) => !r.completed);
    const done = reminders.filter((r: Reminder) => r.completed);
    return (
        <div>
            <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2"><span>🔔</span> अनुस्मारक</h2>
                <button onClick={onAddNew} className="flex items-center gap-2 rounded-xl bg-[#1a7a3c] px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-[#155e32] transition-colors">
                    ➕ नया अनुस्मारक
                </button>
            </div>

            {reminders.length === 0 ? (
                <div className="rounded-2xl bg-white p-10 text-center shadow-sm border border-gray-100">
                    <div className="text-5xl mb-3">🔔</div>
                    <p className="text-gray-500 text-sm">कोई अनुस्मारक नहीं</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {pending.length > 0 && (
                        <div className="space-y-2">
                            <h3 className="text-sm font-semibold text-gray-600">लंबित ({pending.length})</h3>
                            {pending.map((r: Reminder) => (
                                <ReminderCard key={r.id} r={r} animals={animals} onToggle={onToggle} onDelete={onDelete} />
                            ))}
                        </div>
                    )}
                    {done.length > 0 && (
                        <div className="space-y-2">
                            <h3 className="text-sm font-semibold text-gray-400">पूर्ण ({done.length})</h3>
                            {done.map((r: Reminder) => (
                                <ReminderCard key={r.id} r={r} animals={animals} onToggle={onToggle} onDelete={onDelete} done />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function ReminderCard({ r, animals, onToggle, onDelete, done = false }: any) {
    const animal = animals.find((a: Animal) => a.animal_id === r.animal_id);
    const isPast = new Date(r.reminder_date) < new Date();
    return (
        <div className={`flex items-start gap-3 rounded-2xl border p-4 shadow-sm ${done ? "border-gray-100 bg-gray-50 opacity-60" : isPast ? "border-amber-200 bg-amber-50" : "border-gray-100 bg-white"}`}>
            <button onClick={() => onToggle(r)} className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${done ? "border-green-500 bg-green-500" : "border-gray-300 hover:border-green-500"}`}>
                {done && <span className="text-white text-xs">✓</span>}
            </button>
            <div className="flex-1">
                <div className={`font-medium text-sm ${done ? "line-through text-gray-400" : "text-gray-800"}`}>{r.title}</div>
                {r.description && <div className="text-xs text-gray-500 mt-0.5">{r.description}</div>}
                <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-gray-400">📅 {format(new Date(r.reminder_date), "dd MMM yyyy")}</span>
                    {animal && <span className="text-xs text-gray-400">• {ANIMAL_EMOJIS[animal.type]} {animal.name}</span>}
                </div>
            </div>
            <button onClick={() => onDelete(r.id)} className="text-gray-300 hover:text-red-400 transition-colors text-lg leading-none">×</button>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
function ConsultationTab({ vets, consultations, animals, user, onBooked }: any) {
    const [form, setForm] = useState({ vetId: "", animalId: "", problem: "" });
    const [submitting, setSubmitting] = useState(false);

    const handleBook = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!form.problem.trim()) return;
        setSubmitting(true);
        const { error } = await supabase.from("consultations").insert({
            farmer_id: user.id,
            vet_id: form.vetId || null,
            animal_id: form.animalId || null,
            problem: form.problem,
            status: "pending",
        });
        setSubmitting(false);
        if (error) { toast.error("परामर्श बुक करने में त्रुटि: " + error.message); return; }
        toast.success("परामर्श अनुरोध भेजा गया!");
        setForm({ vetId: "", animalId: "", problem: "" });
        onBooked();
    };

    return (
        <div className="space-y-5">
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2"><span>👨‍⚕️</span> डॉक्टर से परामर्श</h2>

            {/* Available vets */}
            <div className="rounded-2xl bg-white p-4 shadow-sm border border-gray-100">
                <h3 className="mb-3 font-bold text-gray-700 flex items-center gap-2"><span>👨‍⚕️</span> उपलब्ध पशु चिकित्सक</h3>
                {vets.length === 0 ? (
                    <p className="text-sm text-gray-400 text-center py-4">कोई पशु चिकित्सक उपलब्ध नहीं</p>
                ) : (
                    <div className="divide-y">
                        {vets.map((v: VetProfile, i: number) => (
                            <div key={v.id} className="flex items-center justify-between py-3">
                                <div>
                                    <div className="font-medium text-sm text-gray-800">डॉ. {v.name}</div>
                                    <div className="text-xs text-gray-500 flex items-center gap-1">
                                        <span>📞</span> <span>गाँव: {v.village}</span>
                                    </div>
                                </div>
                                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700 flex items-center gap-1">
                                    ✅ उपलब्ध
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Booking form */}
            <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
                <h3 className="mb-4 font-bold text-gray-700 flex items-center gap-2"><span>📅</span> परामर्श बुक करें</h3>
                <form onSubmit={handleBook} className="space-y-4">
                    <div>
                        <Label className="text-sm text-gray-600">पशु चुनें</Label>
                        <select value={form.animalId} onChange={e => setForm(p => ({ ...p, animalId: e.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
                            <option value="">पशु चुनें</option>
                            {animals.map((a: Animal) => <option key={a.id} value={a.animal_id}>{ANIMAL_EMOJIS[a.type]} {a.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <Label className="text-sm text-gray-600">पशु चिकित्सक</Label>
                        <select value={form.vetId} onChange={e => setForm(p => ({ ...p, vetId: e.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
                            <option value="">चिकित्सक चुनें</option>
                            {vets.map((v: VetProfile) => <option key={v.id} value={v.id}>डॉ. {v.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <Label className="text-sm text-gray-600">समस्या का विवरण</Label>
                        <textarea required value={form.problem} onChange={e => setForm(p => ({ ...p, problem: e.target.value }))} placeholder="पशु की समस्या बताएं..." rows={3} className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none" />
                    </div>
                    <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#1a7a3c] py-3 text-sm font-semibold text-white hover:bg-[#155e32] disabled:opacity-50 transition-colors">
                        {submitting ? "भेज रहे हैं..." : "परामर्श बुक करें"}
                    </button>
                </form>
            </div>

            {/* Past consultations */}
            {consultations.length > 0 && (
                <div className="rounded-2xl bg-white p-4 shadow-sm border border-gray-100">
                    <h3 className="mb-3 font-bold text-gray-700 flex items-center gap-2"><span>📋</span> पिछले परामर्श</h3>
                    <div className="space-y-2">
                        {consultations.slice(0, 5).map((c: Consultation) => {
                            const animal = animals.find((a: Animal) => a.animal_id === c.animal_id);
                            return (
                                <div key={c.id} className="flex items-start gap-3 rounded-xl bg-gray-50 p-3">
                                    <span className="text-xl">{animal ? ANIMAL_EMOJIS[animal.type] : "🐾"}</span>
                                    <div className="flex-1">
                                        <div className="text-sm text-gray-700">{c.problem.slice(0, 60)}{c.problem.length > 60 ? "..." : ""}</div>
                                        <div className="text-xs text-gray-400 mt-0.5">{format(new Date(c.created_at), "dd MMM yyyy")}</div>
                                    </div>
                                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${c.status === "pending" ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"}`}>
                                        {c.status === "pending" ? "लंबित" : "पूर्ण"}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Modal: Add Animal ─────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function AddAnimalModal({ user, profile, onClose, onSaved }: any) {
    const [form, setForm] = useState({
        type: "Cow", name: "", breed: "", ageMonths: "", gender: "Male",
        colorMarking: "", village: profile?.village || "", ownerName: profile?.name || "",
        ownerPhone: "", lastVaccination: "",
    });
    const [submitting, setSubmitting] = useState(false);
    const [done, setDone] = useState<{ animalId: string; qrUrl: string } | null>(null);

    const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const animalId = generateAnimalId();
            const lastVacDate = new Date(form.lastVaccination);
            const vaccines = calculateNextVaccinations(lastVacDate, form.type);
            const qrUrl = `${window.location.origin}/animal/${animalId}`;
            const { error } = await supabase.from("animals").insert({
                animal_id: animalId, name: form.name, type: form.type, breed: form.breed,
                age_months: parseInt(form.ageMonths) || 0, gender: form.gender,
                color_marking: form.colorMarking, village: form.village,
                owner_name: form.ownerName, owner_phone: form.ownerPhone,
                last_vaccination: lastVacDate.toISOString(),
                next_vaccination_fmd: vaccines.fmd?.toISOString() || null,
                next_vaccination_hs: vaccines.hs?.toISOString() || null,
                next_vaccination_bq: vaccines.bq?.toISOString() || null,
                next_vaccination_ppr: vaccines.ppr?.toISOString() || null,
                next_vaccination_rabies: vaccines.rabies?.toISOString() || null,
                health_status: "healthy", registered_by: user.id,
            });
            if (error) throw error;
            setDone({ animalId, qrUrl });
        } catch (err: any) {
            toast.error(err.message || "त्रुटि हुई");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b p-5">
                    <h3 className="font-bold text-gray-800">➕ नया पशु जोड़ें</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
                </div>

                {done ? (
                    <div className="p-6 text-center">
                        <div className="text-5xl mb-2">{ANIMAL_EMOJIS[form.type] || "🐾"}</div>
                        <h4 className="font-bold text-green-700 text-lg">पशु पंजीकृत हो गया!</h4>
                        <div className="mt-3 rounded-xl bg-green-50 p-3">
                            <div className="text-xs text-gray-500">पशु आईडी</div>
                            <div className="font-mono font-bold text-green-700">{done.animalId}</div>
                        </div>
                        <div className="my-5 flex justify-center">
                            <QRCodeCanvas value={done.qrUrl} size={160} level="H" includeMargin />
                        </div>
                        <div className="flex gap-3">
                            <button onClick={onSaved} className="flex-1 rounded-xl bg-[#1a7a3c] py-3 text-sm font-semibold text-white hover:bg-[#155e32] transition-colors">
                                पूर्ण
                            </button>
                            <button onClick={() => setDone(null)} className="flex-1 rounded-xl border border-gray-200 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
                                एक और जोड़ें
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4 p-5">
                        <div>
                            <Label className="text-sm">पशु प्रकार</Label>
                            <select value={form.type} onChange={e => set("type", e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm">
                                {ANIMAL_TYPES.map(t => <option key={t} value={t}>{ANIMAL_EMOJIS[t]} {t}</option>)}
                            </select>
                        </div>
                        <div>
                            <Label className="text-sm">पशु का नाम</Label>
                            <Input value={form.name} onChange={e => set("name", e.target.value)} placeholder="जैसे: लक्ष्मी" required className="mt-1 h-11 rounded-xl" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="text-sm">नस्ल</Label>
                                <Input value={form.breed} onChange={e => set("breed", e.target.value)} placeholder="गिर, साहीवाल..." className="mt-1 h-11 rounded-xl" />
                            </div>
                            <div>
                                <Label className="text-sm">उम्र (महीने)</Label>
                                <Input type="number" min="0" value={form.ageMonths} onChange={e => set("ageMonths", e.target.value)} placeholder="24" required className="mt-1 h-11 rounded-xl" />
                            </div>
                        </div>
                        <div>
                            <Label className="text-sm">लिंग</Label>
                            <div className="mt-1 flex gap-4">
                                {["Male", "Female"].map(g => (
                                    <label key={g} className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input type="radio" name="gender" value={g} checked={form.gender === g} onChange={e => set("gender", e.target.value)} />
                                        {g === "Male" ? "नर" : "मादा"}
                                    </label>
                                ))}
                            </div>
                        </div>
                        <div>
                            <Label className="text-sm">रंग/चिन्ह</Label>
                            <Input value={form.colorMarking} onChange={e => set("colorMarking", e.target.value)} placeholder="सफ़ेद, भूरे धब्बे..." className="mt-1 h-11 rounded-xl" />
                        </div>
                        <div>
                            <Label className="text-sm">मालिक का नाम</Label>
                            <Input value={form.ownerName} onChange={e => set("ownerName", e.target.value)} required className="mt-1 h-11 rounded-xl" />
                        </div>
                        <div>
                            <Label className="text-sm">फ़ोन नंबर</Label>
                            <Input type="tel" value={form.ownerPhone} onChange={e => set("ownerPhone", e.target.value)} placeholder="9876543210" required className="mt-1 h-11 rounded-xl" />
                        </div>
                        <div>
                            <Label className="text-sm">अंतिम टीकाकरण तिथि</Label>
                            <Input type="date" value={form.lastVaccination} onChange={e => set("lastVaccination", e.target.value)} required className="mt-1 h-11 rounded-xl" />
                        </div>
                        <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#1a7a3c] py-3 text-sm font-semibold text-white hover:bg-[#155e32] disabled:opacity-50 transition-colors">
                            {submitting ? "सहेज रहे हैं..." : "पशु सहेजें"}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Modal: Add Reminder ───────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function AddReminderModal({ user, animals, onClose, onSaved }: any) {
    const [form, setForm] = useState({ title: "", description: "", reminderDate: "", animalId: "" });
    const [submitting, setSubmitting] = useState(false);
    const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSubmitting(true);
        const { error } = await supabase.from("reminders").insert({
            user_id: user.id,
            title: form.title,
            description: form.description,
            reminder_date: new Date(form.reminderDate).toISOString(),
            animal_id: form.animalId || null,
        });
        setSubmitting(false);
        if (error) { toast.error(error.message); return; }
        onSaved();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b p-5">
                    <h3 className="font-bold text-gray-800">🔔 नया अनुस्मारक</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4 p-5">
                    <div>
                        <Label className="text-sm">शीर्षक</Label>
                        <Input value={form.title} onChange={e => set("title", e.target.value)} placeholder="जैसे: FMD टीका लगवाना है" required className="mt-1 h-11 rounded-xl" />
                    </div>
                    <div>
                        <Label className="text-sm">विवरण (वैकल्पिक)</Label>
                        <Input value={form.description} onChange={e => set("description", e.target.value)} placeholder="अतिरिक्त जानकारी..." className="mt-1 h-11 rounded-xl" />
                    </div>
                    <div>
                        <Label className="text-sm">तिथि</Label>
                        <Input type="datetime-local" value={form.reminderDate} onChange={e => set("reminderDate", e.target.value)} required className="mt-1 h-11 rounded-xl" />
                    </div>
                    <div>
                        <Label className="text-sm">पशु चुनें (वैकल्पिक)</Label>
                        <select value={form.animalId} onChange={e => set("animalId", e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm">
                            <option value="">कोई पशु नहीं</option>
                            {animals.map((a: Animal) => <option key={a.id} value={a.animal_id}>{ANIMAL_EMOJIS[a.type]} {a.name}</option>)}
                        </select>
                    </div>
                    <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#1a7a3c] py-3 text-sm font-semibold text-white hover:bg-[#155e32] disabled:opacity-50 transition-colors">
                        {submitting ? "सहेज रहे हैं..." : "अनुस्मारक सहेजें"}
                    </button>
                </form>
            </div>
        </div>
    );
}
