import { useAuth } from "@/lib/auth-context";
import { useGetPatientDashboard, useGetDoctorDashboard, useAdminGetStats } from "@workspace/api-client-react";
import { Calendar, CheckCircle, Clock, XCircle, Users, UserCheck, Activity, TrendingUp } from "lucide-react";
import { Link } from "wouter";

function StatCard({ icon, label, value, color = "teal" }: { icon: React.ReactNode; label: string; value: number | string; color?: string }) {
  const colors: Record<string, string> = {
    teal: "bg-teal-50 text-teal-600",
    blue: "bg-blue-50 text-blue-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600",
    green: "bg-green-50 text-green-600",
    slate: "bg-slate-100 text-slate-600",
  };
  return (
    <div className="bg-card rounded-xl border border-card-border p-5 shadow-sm">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${colors[color]}`}>
          {icon}
        </div>
        <p className="text-sm text-muted-foreground font-medium">{label}</p>
      </div>
      <p className="text-3xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function AppointmentRow({ appt }: { appt: { id: number; status: string; symptoms: string; slot?: { date: string; startTime: string } | null; doctor?: { name: string; specialization: string } | null; patient?: { name: string } | null } }) {
  const statusColors: Record<string, string> = {
    confirmed: "bg-teal-50 text-teal-700 border-teal-200",
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    completed: "bg-green-50 text-green-700 border-green-200",
    cancelled: "bg-red-50 text-red-700 border-red-200",
  };

  return (
    <Link href={`/appointments/${appt.id}`}>
      <div className="flex items-center justify-between p-4 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer border border-transparent hover:border-border" data-testid={`row-appointment-${appt.id}`}>
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Calendar size={18} className="text-primary" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">
              {appt.doctor?.name ?? appt.patient?.name ?? "Unknown"}
            </p>
            <p className="text-xs text-muted-foreground">
              {appt.doctor?.specialization ?? ""} &middot; {appt.slot?.date} {appt.slot?.startTime}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{appt.symptoms}</p>
          </div>
        </div>
        <span className={`text-xs font-medium px-2.5 py-1 rounded-full border capitalize ${statusColors[appt.status] ?? ""}`}>
          {appt.status}
        </span>
      </div>
    </Link>
  );
}

function PatientDashboard() {
  const { data, isLoading } = useGetPatientDashboard();

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
        ))}
      </div>
    );
  }

  const upcoming = data?.upcomingAppointments ?? [];
  const past = data?.pastAppointments ?? [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={<Calendar size={20} />} label="Total Appointments" value={data?.totalAppointments ?? 0} />
        <StatCard icon={<Clock size={20} />} label="Upcoming" value={upcoming.length} color="blue" />
        <StatCard icon={<CheckCircle size={20} />} label="Completed" value={past.filter((a) => a.status === "completed").length} color="green" />
      </div>

      {data?.nextAppointment && (
        <div className="bg-gradient-to-r from-teal-600 to-teal-700 rounded-xl p-5 text-white">
          <p className="text-teal-100 text-sm font-medium mb-1">Next appointment</p>
          <h3 className="text-xl font-bold">{data.nextAppointment.doctor?.name}</h3>
          <p className="text-teal-100 text-sm">{data.nextAppointment.doctor?.specialization}</p>
          <p className="text-teal-200 text-sm mt-2">{data.nextAppointment.slot?.date} at {data.nextAppointment.slot?.startTime}</p>
          <Link href={`/appointments/${data.nextAppointment.id}`}>
            <button className="mt-3 text-xs bg-white/20 hover:bg-white/30 text-white px-3 py-1.5 rounded-lg font-medium transition-colors">
              View details
            </button>
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card rounded-xl border border-card-border shadow-sm">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Upcoming Appointments</h3>
          </div>
          <div className="p-2">
            {upcoming.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground text-sm">
                <Calendar size={32} className="mx-auto mb-2 opacity-30" />
                No upcoming appointments
                <div className="mt-3">
                  <Link href="/doctors">
                    <button className="text-primary text-sm font-medium hover:underline">Book one now</button>
                  </Link>
                </div>
              </div>
            ) : (
              upcoming.slice(0, 5).map((appt) => <AppointmentRow key={appt.id} appt={appt as Parameters<typeof AppointmentRow>[0]["appt"]} />)
            )}
          </div>
        </div>

        <div className="bg-card rounded-xl border border-card-border shadow-sm">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Recent History</h3>
          </div>
          <div className="p-2">
            {past.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground text-sm">
                <Clock size={32} className="mx-auto mb-2 opacity-30" />
                No past appointments
              </div>
            ) : (
              past.slice(0, 5).map((appt) => <AppointmentRow key={appt.id} appt={appt as Parameters<typeof AppointmentRow>[0]["appt"]} />)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DoctorDashboard() {
  const { data, isLoading } = useGetDoctorDashboard();

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
        ))}
      </div>
    );
  }

  const today = data?.todayAppointments ?? [];
  const upcoming = data?.upcomingAppointments ?? [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatCard icon={<Calendar size={20} />} label="Today" value={today.length} />
        <StatCard icon={<Clock size={20} />} label="Upcoming" value={upcoming.length} color="blue" />
        <StatCard icon={<CheckCircle size={20} />} label="Completed" value={data?.totalCompleted ?? 0} color="green" />
        <StatCard icon={<Activity size={20} />} label="Pending" value={data?.pendingCount ?? 0} color="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card rounded-xl border border-card-border shadow-sm">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Today's Schedule</h3>
          </div>
          <div className="p-2">
            {today.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground text-sm">
                <Calendar size={32} className="mx-auto mb-2 opacity-30" />
                No appointments today
              </div>
            ) : (
              today.map((appt) => <AppointmentRow key={appt.id} appt={appt as Parameters<typeof AppointmentRow>[0]["appt"]} />)
            )}
          </div>
        </div>

        <div className="bg-card rounded-xl border border-card-border shadow-sm">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Upcoming Appointments</h3>
          </div>
          <div className="p-2">
            {upcoming.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground text-sm">
                <Clock size={32} className="mx-auto mb-2 opacity-30" />
                No upcoming appointments
              </div>
            ) : (
              upcoming.slice(0, 6).map((appt) => <AppointmentRow key={appt.id} appt={appt as Parameters<typeof AppointmentRow>[0]["appt"]} />)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminDashboard() {
  const { data, isLoading } = useAdminGetStats();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} className="h-28 rounded-xl bg-muted animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<UserCheck size={20} />} label="Doctors" value={data?.totalDoctors ?? 0} color="teal" />
        <StatCard icon={<Users size={20} />} label="Patients" value={data?.totalPatients ?? 0} color="blue" />
        <StatCard icon={<Calendar size={20} />} label="Total Appointments" value={data?.totalAppointments ?? 0} color="slate" />
        <StatCard icon={<Activity size={20} />} label="Today" value={data?.todayAppointments ?? 0} color="amber" />
        <StatCard icon={<Clock size={20} />} label="Pending" value={data?.pendingAppointments ?? 0} color="amber" />
        <StatCard icon={<CheckCircle size={20} />} label="Completed" value={data?.completedAppointments ?? 0} color="green" />
        <StatCard icon={<XCircle size={20} />} label="Cancelled" value={data?.cancelledAppointments ?? 0} color="red" />
      </div>

      {(data?.appointmentsBySpecialization?.length ?? 0) > 0 && (
        <div className="bg-card rounded-xl border border-card-border shadow-sm">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <TrendingUp size={16} className="text-primary" />
              Appointments by Specialization
            </h3>
          </div>
          <div className="p-5">
            <div className="space-y-3">
              {data?.appointmentsBySpecialization?.map((item) => (
                <div key={item.specialization} className="flex items-center gap-3" data-testid={`stat-specialization-${item.specialization}`}>
                  <span className="text-sm text-foreground w-40 truncate font-medium">{item.specialization}</span>
                  <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all"
                      style={{ width: `${Math.min(100, (item.count / (data.totalAppointments || 1)) * 100)}%` }}
                    />
                  </div>
                  <span className="text-sm font-semibold text-muted-foreground w-8 text-right">{item.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <Link href="/admin">
          <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
            Go to Admin Portal
          </button>
        </Link>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();

  const roleGreeting: Record<string, string> = {
    patient: "Welcome back",
    doctor: "Good to see you, Dr.",
    admin: "Admin Overview",
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">
          {roleGreeting[user?.role ?? "patient"]}{user?.role !== "admin" ? ` ${user?.name?.split(" ")[0]}` : ""}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </p>
      </div>

      {user?.role === "patient" && <PatientDashboard />}
      {user?.role === "doctor" && <DoctorDashboard />}
      {user?.role === "admin" && <AdminDashboard />}
    </div>
  );
}
