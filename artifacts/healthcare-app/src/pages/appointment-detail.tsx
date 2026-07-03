import { useState } from "react";
import { Link } from "wouter";
import {
  useGetAppointment, useCancelAppointment, useSubmitClinicalNotes,
  useGeneratePreVisitSummary, useGeneratePostVisitSummary,
  getGetAppointmentQueryKey, getListAppointmentsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import {
  ArrowLeft, Calendar, Clock, User, Stethoscope, Brain,
  AlertCircle, CheckCircle, Clipboard, FileText, ChevronDown, ChevronUp
} from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  confirmed: "bg-teal-50 text-teal-700 border-teal-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  completed: "bg-green-50 text-green-700 border-green-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
};

const URGENCY_COLORS: Record<string, string> = {
  Low: "bg-green-50 text-green-700 border-green-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  High: "bg-red-50 text-red-700 border-red-200",
};

export default function AppointmentDetailPage({ id }: { id: number }) {
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [preVisitData, setPreVisitData] = useState<{
    urgencyLevel: string | null;
    chiefComplaint: string | null;
    suggestedQuestions: string[];
    summary: string;
  } | null>(null);
  const [postVisitData, setPostVisitData] = useState<{
    summary: string;
    medicationSchedule: string | null;
    followUpSteps: string | null;
  } | null>(null);
  const [showNotesForm, setShowNotesForm] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: appt, isLoading } = useGetAppointment(id, {
    query: { queryKey: getGetAppointmentQueryKey(id), enabled: !!id },
  });

  const cancelMutation = useCancelAppointment({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAppointmentQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
        toast({ title: "Appointment cancelled" });
      },
    },
  });

  const notesMutation = useSubmitClinicalNotes({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAppointmentQueryKey(id) });
        toast({ title: "Notes submitted", description: "Clinical notes saved and appointment marked completed." });
        setShowNotesForm(false);
      },
    },
  });

  const preVisitMutation = useGeneratePreVisitSummary({
    mutation: {
      onSuccess: (data) => {
        setPreVisitData({
          urgencyLevel: data.urgencyLevel ?? null,
          chiefComplaint: data.chiefComplaint ?? null,
          suggestedQuestions: data.suggestedQuestions ?? [],
          summary: data.summary,
        });
        queryClient.invalidateQueries({ queryKey: getGetAppointmentQueryKey(id) });
        toast({ title: "Pre-visit summary generated" });
      },
    },
  });

  const postVisitMutation = useGeneratePostVisitSummary({
    mutation: {
      onSuccess: (data) => {
        setPostVisitData({
          summary: data.summary,
          medicationSchedule: data.medicationSchedule ?? null,
          followUpSteps: data.followUpSteps ?? null,
        });
        queryClient.invalidateQueries({ queryKey: getGetAppointmentQueryKey(id) });
        toast({ title: "Post-visit summary generated" });
      },
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-4">
        <div className="h-40 rounded-xl bg-muted animate-pulse" />
        <div className="h-40 rounded-xl bg-muted animate-pulse" />
      </div>
    );
  }

  if (!appt) {
    return (
      <div className="p-6 max-w-3xl mx-auto text-center py-20">
        <Calendar size={48} className="mx-auto mb-3 opacity-20" />
        <p className="font-medium text-foreground">Appointment not found</p>
        <Link href="/appointments"><button className="mt-3 text-primary text-sm hover:underline">Back to appointments</button></Link>
      </div>
    );
  }

  const isDoctor = user?.role === "doctor";
  const isPatient = user?.role === "patient";
  const canCancel = appt.status === "confirmed" || appt.status === "pending";

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Link href="/appointments">
        <button className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-5">
          <ArrowLeft size={16} />
          Back to appointments
        </button>
      </Link>

      {/* Header card */}
      <div className="bg-card rounded-xl border border-card-border shadow-sm p-6 mb-4">
        <div className="flex items-start justify-between gap-3 mb-4">
          <h1 className="text-xl font-bold text-foreground">Appointment #{appt.id}</h1>
          <span className={`text-sm font-medium px-3 py-1 rounded-full border capitalize ${STATUS_COLORS[appt.status] ?? ""}`}>
            {appt.status}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <Calendar size={16} className="text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Date</p>
              <p className="text-sm font-medium text-foreground">
                {appt.slot?.date
                  ? new Date(appt.slot.date + "T12:00:00").toLocaleDateString("en-US", {
                      weekday: "long", year: "numeric", month: "long", day: "numeric",
                    })
                  : "TBD"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
              <Clock size={16} className="text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Time</p>
              <p className="text-sm font-medium text-foreground">
                {appt.slot?.startTime} – {appt.slot?.endTime}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center">
              <Stethoscope size={16} className="text-teal-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Doctor</p>
              <p className="text-sm font-medium text-foreground">{appt.doctor?.name}</p>
              <p className="text-xs text-muted-foreground">{appt.doctor?.specialization}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center">
              <User size={16} className="text-slate-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Patient</p>
              <p className="text-sm font-medium text-foreground">{appt.patient?.name}</p>
              <p className="text-xs text-muted-foreground">{appt.patient?.email}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Symptoms */}
      <div className="bg-card rounded-xl border border-card-border shadow-sm p-5 mb-4">
        <h2 className="font-semibold text-foreground mb-3 flex items-center gap-2">
          <Clipboard size={16} className="text-muted-foreground" />
          Patient Symptoms
        </h2>
        <p className="text-sm text-foreground leading-relaxed bg-muted/50 rounded-lg p-3 italic">
          "{appt.symptoms}"
        </p>
      </div>

      {/* Pre-visit summary */}
      <div className="bg-card rounded-xl border border-card-border shadow-sm p-5 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-foreground flex items-center gap-2">
            <Brain size={16} className="text-primary" />
            AI Pre-Visit Summary
          </h2>
          {appt.status !== "cancelled" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => preVisitMutation.mutate({ appointmentId: id })}
              disabled={preVisitMutation.isPending}
              data-testid="button-generate-pre-visit"
            >
              {preVisitMutation.isPending ? "Generating..." : "Generate"}
            </Button>
          )}
        </div>

        {(preVisitData || appt.llmPreVisitSummary) ? (
          <div className="space-y-3">
            {preVisitData?.urgencyLevel && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Urgency:</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${URGENCY_COLORS[preVisitData.urgencyLevel] ?? ""}`}>
                  {preVisitData.urgencyLevel}
                </span>
              </div>
            )}
            {preVisitData?.chiefComplaint && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">Chief Complaint</p>
                <p className="text-sm text-foreground">{preVisitData.chiefComplaint}</p>
              </div>
            )}
            {preVisitData?.suggestedQuestions && preVisitData.suggestedQuestions.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Suggested Questions for Doctor</p>
                <ul className="space-y-1.5">
                  {preVisitData.suggestedQuestions.map((q, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                      <span className="text-primary font-bold shrink-0">{i + 1}.</span>
                      {q}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!preVisitData && appt.llmPreVisitSummary && (
              <p className="text-sm text-foreground bg-muted/50 rounded-lg p-3">{appt.llmPreVisitSummary}</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground italic">
            Click "Generate" to create an AI-powered pre-visit summary based on the patient's symptoms.
          </p>
        )}
      </div>

      {/* Doctor section: clinical notes */}
      {isDoctor && (
        <div className="bg-card rounded-xl border border-card-border shadow-sm p-5 mb-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <FileText size={16} className="text-muted-foreground" />
              Clinical Notes
            </h2>
            {appt.status !== "completed" && appt.status !== "cancelled" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowNotesForm(!showNotesForm)}
                data-testid="button-toggle-notes"
              >
                {showNotesForm ? <><ChevronUp size={14} className="mr-1" />Hide</> : <><ChevronDown size={14} className="mr-1" />Add Notes</>}
              </Button>
            )}
          </div>

          {appt.clinicalNotes ? (
            <p className="text-sm text-foreground bg-muted/50 rounded-lg p-3 leading-relaxed">{appt.clinicalNotes}</p>
          ) : (
            !showNotesForm && <p className="text-sm text-muted-foreground italic">No clinical notes submitted yet.</p>
          )}

          {showNotesForm && (
            <div className="mt-3 space-y-3">
              <Textarea
                placeholder="Enter clinical notes, diagnosis, treatment plan..."
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                rows={5}
                className="resize-none"
                data-testid="textarea-clinical-notes"
              />
              <Button
                onClick={() => notesMutation.mutate({ appointmentId: id, data: { notes: clinicalNotes } })}
                disabled={!clinicalNotes.trim() || notesMutation.isPending}
                data-testid="button-submit-notes"
              >
                {notesMutation.isPending ? "Submitting..." : "Submit Notes & Complete"}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Post-visit summary */}
      {(appt.status === "completed" || appt.clinicalNotes) && (
        <div className="bg-card rounded-xl border border-card-border shadow-sm p-5 mb-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <CheckCircle size={16} className="text-green-600" />
              Post-Visit Summary
            </h2>
            {isDoctor && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => postVisitMutation.mutate({ appointmentId: id })}
                disabled={postVisitMutation.isPending || !appt.clinicalNotes}
                data-testid="button-generate-post-visit"
              >
                {postVisitMutation.isPending ? "Generating..." : "Generate"}
              </Button>
            )}
          </div>

          {(postVisitData || appt.llmPostVisitSummary) ? (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">Patient-Friendly Summary</p>
                <p className="text-sm text-foreground bg-muted/50 rounded-lg p-3 leading-relaxed">
                  {postVisitData?.summary ?? appt.llmPostVisitSummary}
                </p>
              </div>
              {(postVisitData?.medicationSchedule) && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Medication Schedule</p>
                  <p className="text-sm text-foreground">{postVisitData.medicationSchedule}</p>
                </div>
              )}
              {(postVisitData?.followUpSteps) && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Follow-up Steps</p>
                  <p className="text-sm text-foreground">{postVisitData.followUpSteps}</p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground italic">
              {isDoctor
                ? "Generate a patient-friendly summary after submitting clinical notes."
                : "Post-visit summary will appear here after your appointment is completed."}
            </p>
          )}
        </div>
      )}

      {/* Actions */}
      {canCancel && isPatient && (
        <div className="mt-2">
          <Button
            variant="outline"
            className="border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
            onClick={() => cancelMutation.mutate({ appointmentId: id })}
            disabled={cancelMutation.isPending}
            data-testid="button-cancel"
          >
            {cancelMutation.isPending ? "Cancelling..." : "Cancel Appointment"}
          </Button>
        </div>
      )}
    </div>
  );
}
