import { useState } from "react";
import { useLocation } from "wouter";
import {
  useGetDoctor, useGetDoctorSlots, useCreateAppointment,
  getGetDoctorQueryKey, getGetDoctorSlotsQueryKey, getListAppointmentsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Calendar, Clock, Stethoscope, Star, AlertCircle } from "lucide-react";
import { Link } from "wouter";

export default function DoctorDetailPage({ id }: { id: number }) {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [symptoms, setSymptoms] = useState("");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: doctor, isLoading: loadingDoctor } = useGetDoctor(id, {
    query: { queryKey: getGetDoctorQueryKey(id), enabled: !!id },
  });
  const { data: slots, isLoading: loadingSlots } = useGetDoctorSlots(id, {
    query: { queryKey: getGetDoctorSlotsQueryKey(id), enabled: !!id },
  });

  const bookMutation = useCreateAppointment({
    mutation: {
      onSuccess: (appt) => {
        queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
        toast({ title: "Appointment booked!", description: "Your appointment has been confirmed." });
        setLocation(`/appointments/${appt.id}`);
      },
      onError: (err) => {
        const msg = (err as { data?: { error?: string } }).data?.error ?? "Booking failed. Please try again.";
        toast({ title: "Booking failed", description: msg, variant: "destructive" });
      },
    },
  });

  function handleBook() {
    if (!selectedSlot || !symptoms.trim()) {
      toast({ title: "Missing information", description: "Please select a time slot and describe your symptoms.", variant: "destructive" });
      return;
    }
    bookMutation.mutate({ data: { slotId: selectedSlot, symptoms } });
  }

  // Group slots by date
  const slotsByDate: Record<string, typeof slots> = {};
  slots?.forEach((slot) => {
    if (!slotsByDate[slot.date]) slotsByDate[slot.date] = [];
    slotsByDate[slot.date]!.push(slot);
  });

  const dateLabels = Object.keys(slotsByDate).sort();

  if (loadingDoctor) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="h-64 rounded-xl bg-muted animate-pulse" />
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="p-6 max-w-4xl mx-auto text-center py-20">
        <Stethoscope size={48} className="mx-auto mb-3 opacity-20" />
        <p className="font-medium text-foreground">Doctor not found</p>
        <Link href="/doctors"><button className="mt-3 text-primary text-sm hover:underline">Back to doctors</button></Link>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Link href="/doctors">
        <button className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-5">
          <ArrowLeft size={16} />
          Back to doctors
        </button>
      </Link>

      {/* Doctor profile card */}
      <div className="bg-card rounded-xl border border-card-border shadow-sm p-6 mb-6">
        <div className="flex items-start gap-5">
          <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
            <span className="text-primary font-bold text-3xl">{doctor.name.charAt(0).toUpperCase()}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-foreground">{doctor.name}</h1>
                <p className="text-primary font-medium">{doctor.specialization}</p>
              </div>
              <div>
                {doctor.onLeave ? (
                  <Badge variant="destructive">On Leave</Badge>
                ) : doctor.available ? (
                  <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-green-200">Available</Badge>
                ) : (
                  <Badge variant="secondary">Unavailable</Badge>
                )}
              </div>
            </div>
            {doctor.yearsExperience != null && (
              <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1.5">
                <Clock size={13} />
                {doctor.yearsExperience} years of experience
              </p>
            )}
            {doctor.bio && (
              <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{doctor.bio}</p>
            )}
          </div>
        </div>
      </div>

      {doctor.onLeave && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-start gap-3">
          <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-700">This doctor is currently on leave. New appointments cannot be booked at this time.</p>
        </div>
      )}

      {!doctor.onLeave && doctor.available && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Slot selection */}
          <div className="lg:col-span-3 bg-card rounded-xl border border-card-border shadow-sm">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="font-semibold text-foreground flex items-center gap-2">
                <Calendar size={16} className="text-primary" />
                Available Time Slots
              </h2>
            </div>
            <div className="p-5">
              {loadingSlots ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => <div key={i} className="h-20 rounded-lg bg-muted animate-pulse" />)}
                </div>
              ) : dateLabels.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <Calendar size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No available slots</p>
                </div>
              ) : (
                <div className="space-y-5 max-h-96 overflow-y-auto pr-1">
                  {dateLabels.map((date) => (
                    <div key={date}>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                        {new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {slotsByDate[date]?.map((slot) => (
                          <button
                            key={slot.id}
                            onClick={() => setSelectedSlot(slot.id === selectedSlot ? null : slot.id)}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${
                              selectedSlot === slot.id
                                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                : "bg-background border-border text-foreground hover:border-primary/50 hover:bg-accent"
                            }`}
                            data-testid={`button-slot-${slot.id}`}
                          >
                            {slot.startTime}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Booking form */}
          <div className="lg:col-span-2 bg-card rounded-xl border border-card-border shadow-sm">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="font-semibold text-foreground">Book Appointment</h2>
            </div>
            <div className="p-5 space-y-4">
              {selectedSlot && (
                <div className="bg-primary/5 rounded-lg px-3 py-2 text-sm text-primary font-medium border border-primary/20">
                  Selected: {slots?.find((s) => s.id === selectedSlot)?.date} at {slots?.find((s) => s.id === selectedSlot)?.startTime}
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">
                  Describe your symptoms <span className="text-destructive">*</span>
                </label>
                <Textarea
                  placeholder="Please describe your symptoms, concerns, or reason for the visit in detail..."
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  rows={6}
                  data-testid="textarea-symptoms"
                  className="resize-none"
                />
                <p className="text-xs text-muted-foreground mt-1">{symptoms.length}/1000 characters</p>
              </div>

              <Button
                onClick={handleBook}
                className="w-full"
                disabled={!selectedSlot || !symptoms.trim() || bookMutation.isPending}
                data-testid="button-book"
              >
                {bookMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Booking...
                  </span>
                ) : (
                  "Confirm Booking"
                )}
              </Button>

              <p className="text-xs text-muted-foreground text-center">
                Your appointment will be confirmed immediately. You can cancel up to 24 hours in advance.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
