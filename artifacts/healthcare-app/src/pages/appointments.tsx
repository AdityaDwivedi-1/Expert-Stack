import { useState } from "react";
import { Link } from "wouter";
import { useListAppointments, getListAppointmentsQueryKey } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, ChevronRight, Stethoscope, User } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const STATUS_COLORS: Record<string, string> = {
  confirmed: "bg-teal-50 text-teal-700 border-teal-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  completed: "bg-green-50 text-green-700 border-green-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
};

export default function AppointmentsPage() {
  const [status, setStatus] = useState("all");
  const { user } = useAuth();

  const { data: appointments, isLoading } = useListAppointments(
    status !== "all" ? { status: status as "pending" | "confirmed" | "completed" | "cancelled" } : {},
    {
      query: {
        queryKey: getListAppointmentsQueryKey(
          status !== "all" ? { status: status as "pending" | "confirmed" | "completed" | "cancelled" } : {},
        ),
      },
    },
  );

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {user?.role === "doctor" ? "Patient Appointments" : "My Appointments"}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {appointments?.length ?? 0} appointment{(appointments?.length ?? 0) !== 1 ? "s" : ""} found
          </p>
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-44" data-testid="select-status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : (appointments?.length ?? 0) === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Calendar size={48} className="mx-auto mb-3 opacity-20" />
          <p className="font-medium text-foreground">No appointments found</p>
          <p className="text-sm mt-1">
            {user?.role === "patient" ? (
              <>
                You haven't booked any appointments yet.{" "}
                <Link href="/doctors" className="text-primary hover:underline font-medium">Find a doctor</Link>
              </>
            ) : (
              "No appointments match your filter."
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {appointments?.map((appt) => (
            <Link key={appt.id} href={`/appointments/${appt.id}`}>
              <div
                className="bg-card rounded-xl border border-card-border p-5 hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer flex items-center gap-4"
                data-testid={`card-appointment-${appt.id}`}
              >
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <Calendar size={20} className="text-primary" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-semibold text-foreground">
                      {user?.role === "doctor"
                        ? appt.patient?.name ?? "Unknown Patient"
                        : appt.doctor?.name ?? "Unknown Doctor"}
                    </p>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full border capitalize ${STATUS_COLORS[appt.status] ?? ""}`}
                    >
                      {appt.status}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {user?.role === "doctor"
                      ? <span className="flex items-center gap-1"><User size={12} /> Patient</span>
                      : <span className="flex items-center gap-1"><Stethoscope size={12} /> {appt.doctor?.specialization}</span>
                    }
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {appt.slot?.date
                      ? new Date(appt.slot.date + "T12:00:00").toLocaleDateString("en-US", {
                          weekday: "short",
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })
                      : "Date TBD"}{" "}
                    &middot; {appt.slot?.startTime}
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-1 mt-1 italic">
                    "{appt.symptoms}"
                  </p>
                </div>

                <ChevronRight size={18} className="text-muted-foreground shrink-0" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
