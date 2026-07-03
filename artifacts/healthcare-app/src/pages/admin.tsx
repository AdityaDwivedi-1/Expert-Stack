import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListDoctors, useAdminCreateDoctor, useAdminDeleteDoctor, useAdminSetLeave, useAdminGetLogs, useAdminGetStats,
  getListDoctorsQueryKey, getAdminGetLogsQueryKey, getAdminGetStatsQueryKey
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, Trash2, CalendarOff, Users, Activity, Clock, FileText, ShieldCheck } from "lucide-react";

function AddDoctorDialog({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", specialization: "", bio: "", yearsExperience: "" });
  const { toast } = useToast();

  const createMutation = useAdminCreateDoctor({
    mutation: {
      onSuccess: () => {
        toast({ title: "Doctor added", description: "Account and time slots created." });
        setOpen(false);
        setForm({ name: "", email: "", password: "", specialization: "", bio: "", yearsExperience: "" });
        onSuccess();
      },
      onError: (err) => {
        const msg = (err as { data?: { error?: string } }).data?.error ?? "Failed to create doctor";
        toast({ title: "Error", description: msg, variant: "destructive" });
      },
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      data: {
        name: form.name,
        email: form.email,
        password: form.password,
        specialization: form.specialization,
        bio: form.bio || undefined,
        yearsExperience: form.yearsExperience ? parseInt(form.yearsExperience) : undefined,
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="flex items-center gap-2" data-testid="button-add-doctor">
          <UserPlus size={16} />
          Add Doctor
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add New Doctor</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5 col-span-2">
              <Label className="text-sm font-medium">Full Name</Label>
              <Input
                placeholder="Dr. Jane Smith"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                data-testid="input-doctor-name"
                required
              />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label className="text-sm font-medium">Email</Label>
              <Input
                type="email"
                placeholder="doctor@hospital.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                data-testid="input-doctor-email"
                required
              />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label className="text-sm font-medium">Password</Label>
              <Input
                type="password"
                placeholder="Temporary password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                data-testid="input-doctor-password"
                required
                minLength={6}
              />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label className="text-sm font-medium">Specialization</Label>
              <Input
                placeholder="e.g. Cardiology, Neurology"
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                data-testid="input-doctor-specialization"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Years Experience</Label>
              <Input
                type="number"
                min="0"
                max="60"
                placeholder="10"
                value={form.yearsExperience}
                onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })}
                data-testid="input-doctor-experience"
              />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label className="text-sm font-medium">Bio <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Textarea
                placeholder="Brief professional bio..."
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                rows={2}
                className="resize-none"
                data-testid="textarea-doctor-bio"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending} data-testid="button-confirm-add-doctor">
              {createMutation.isPending ? "Adding..." : "Add Doctor"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SetLeaveDialog({ doctorId, doctorName }: { doctorId: number; doctorName: string }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const leaveMutation = useAdminSetLeave({
    mutation: {
      onSuccess: (data) => {
        toast({ title: "Leave set", description: data.message });
        setOpen(false);
        setDate("");
        setReason("");
        queryClient.invalidateQueries({ queryKey: getListDoctorsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getAdminGetLogsQueryKey() });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to set leave.", variant: "destructive" });
      },
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
          title="Set leave"
          data-testid={`button-leave-${doctorId}`}
        >
          <CalendarOff size={15} />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Set Leave — {doctorName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Leave Date</Label>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={new Date().toISOString().split("T")[0]}
              data-testid="input-leave-date"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Reason <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Input
              placeholder="e.g. Medical conference"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              data-testid="input-leave-reason"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={() => leaveMutation.mutate({ data: { doctorId, date, reason: reason || undefined } })}
              disabled={!date || leaveMutation.isPending}
              className="bg-amber-600 hover:bg-amber-700"
              data-testid="button-confirm-leave"
            >
              {leaveMutation.isPending ? "Setting..." : "Set Leave"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: doctors, isLoading: loadingDoctors } = useListDoctors();
  const { data: logs, isLoading: loadingLogs } = useAdminGetLogs({}, { query: { queryKey: getAdminGetLogsQueryKey({}) } });
  const { data: stats } = useAdminGetStats();

  const deleteMutation = useAdminDeleteDoctor({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDoctorsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getAdminGetStatsQueryKey() });
        toast({ title: "Doctor removed" });
      },
    },
  });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <ShieldCheck size={22} className="text-primary" />
          Admin Portal
        </h1>
        <p className="text-muted-foreground text-sm mt-1">Manage doctors, appointments, and system activity</p>
      </div>

      {/* Quick stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Doctors", value: stats.totalDoctors, icon: <Users size={16} />, color: "text-teal-600 bg-teal-50" },
            { label: "Patients", value: stats.totalPatients, icon: <Users size={16} />, color: "text-blue-600 bg-blue-50" },
            { label: "Today", value: stats.todayAppointments, icon: <Activity size={16} />, color: "text-amber-600 bg-amber-50" },
            { label: "Total Appts", value: stats.totalAppointments, icon: <Clock size={16} />, color: "text-slate-600 bg-slate-100" },
          ].map((s) => (
            <div key={s.label} className="bg-card rounded-xl border border-card-border p-4 shadow-sm">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${s.color}`}>{s.icon}</div>
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      <Tabs defaultValue="doctors">
        <TabsList className="mb-4">
          <TabsTrigger value="doctors" data-testid="tab-doctors">Doctors</TabsTrigger>
          <TabsTrigger value="logs" data-testid="tab-logs">Activity Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="doctors">
          <div className="bg-card rounded-xl border border-card-border shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h2 className="font-semibold text-foreground">Doctor Roster</h2>
              <AddDoctorDialog onSuccess={() => queryClient.invalidateQueries({ queryKey: getListDoctorsQueryKey() })} />
            </div>

            {loadingDoctors ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-lg bg-muted animate-pulse" />)}
              </div>
            ) : (doctors?.length ?? 0) === 0 ? (
              <div className="py-16 text-center text-muted-foreground">
                <Users size={40} className="mx-auto mb-2 opacity-20" />
                <p className="text-sm">No doctors registered yet</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {doctors?.map((doctor) => (
                  <div key={doctor.id} className="flex items-center gap-4 px-5 py-4" data-testid={`row-doctor-${doctor.id}`}>
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-primary font-semibold text-sm">{doctor.name.charAt(0)}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">{doctor.name}</p>
                      <p className="text-sm text-muted-foreground truncate">{doctor.specialization} · {doctor.email}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {doctor.onLeave && <Badge variant="destructive" className="text-xs">On Leave</Badge>}
                      {!doctor.onLeave && doctor.available && <Badge className="text-xs bg-green-100 text-green-700 hover:bg-green-100 border-green-200">Active</Badge>}
                      {!doctor.available && !doctor.onLeave && <Badge variant="secondary" className="text-xs">Inactive</Badge>}
                    </div>
                    <div className="flex items-center gap-1">
                      <SetLeaveDialog doctorId={doctor.id} doctorName={doctor.name} />
                      <button
                        onClick={() => {
                          if (confirm(`Remove Dr. ${doctor.name}? This will delete all their appointments.`)) {
                            deleteMutation.mutate({ doctorId: doctor.id });
                          }
                        }}
                        className="p-1.5 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                        title="Remove doctor"
                        data-testid={`button-delete-doctor-${doctor.id}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="logs">
          <div className="bg-card rounded-xl border border-card-border shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h2 className="font-semibold text-foreground flex items-center gap-2">
                <FileText size={16} className="text-muted-foreground" />
                Activity Log
              </h2>
              <button
                onClick={() => queryClient.invalidateQueries({ queryKey: getAdminGetLogsQueryKey({}) })}
                className="text-sm text-primary hover:underline"
                data-testid="button-refresh-logs"
              >
                Refresh
              </button>
            </div>

            {loadingLogs ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />)}
              </div>
            ) : (logs?.length ?? 0) === 0 ? (
              <div className="py-16 text-center text-muted-foreground">
                <FileText size={40} className="mx-auto mb-2 opacity-20" />
                <p className="text-sm">No activity logged yet</p>
              </div>
            ) : (
              <div className="divide-y divide-border max-h-96 overflow-y-auto">
                {logs?.map((log) => (
                  <div key={log.id} className="px-5 py-3.5" data-testid={`row-log-${log.id}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{log.action.replace(/_/g, " ")}</p>
                        {log.details && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{log.details}</p>}
                      </div>
                      <p className="text-xs text-muted-foreground shrink-0">
                        {new Date(log.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
