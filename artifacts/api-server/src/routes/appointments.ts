import { Router, type IRouter } from "express";
import { db, appointmentsTable, timeSlotsTable, doctorProfilesTable, usersTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { authenticate } from "../middlewares/authenticate";
import {
  CreateAppointmentBody,
  GetAppointmentParams,
  CancelAppointmentParams,
  SubmitClinicalNotesBody,
  SubmitClinicalNotesParams,
  GeneratePreVisitSummaryParams,
  GeneratePostVisitSummaryParams,
  ListAppointmentsQueryParams,
} from "@workspace/api-zod";
import { generatePreVisitSummary, generatePostVisitSummary } from "../lib/llm";

const router: IRouter = Router();

async function getFullAppointment(id: number) {
  const [appt] = await db
    .select()
    .from(appointmentsTable)
    .where(eq(appointmentsTable.id, id));
  if (!appt) return null;

  const [patient] = await db.select().from(usersTable).where(eq(usersTable.id, appt.patientId));
  const [slot] = await db.select().from(timeSlotsTable).where(eq(timeSlotsTable.id, appt.slotId));
  const [doctorProfile] = await db
    .select({
      id: doctorProfilesTable.id,
      userId: doctorProfilesTable.userId,
      specialization: doctorProfilesTable.specialization,
      bio: doctorProfilesTable.bio,
      yearsExperience: doctorProfilesTable.yearsExperience,
      available: doctorProfilesTable.available,
      onLeave: doctorProfilesTable.onLeave,
      createdAt: doctorProfilesTable.createdAt,
      name: usersTable.name,
      email: usersTable.email,
    })
    .from(doctorProfilesTable)
    .innerJoin(usersTable, eq(doctorProfilesTable.userId, usersTable.id))
    .where(eq(doctorProfilesTable.id, appt.doctorId));

  return {
    ...appt,
    patient: patient
      ? {
          id: patient.id,
          email: patient.email,
          name: patient.name,
          role: patient.role,
          phone: patient.phone,
          createdAt: patient.createdAt,
        }
      : undefined,
    doctor: doctorProfile,
    slot,
  };
}

async function enrichAppointments(appts: typeof appointmentsTable.$inferSelect[]) {
  return Promise.all(appts.map((appt) => getFullAppointment(appt.id)));
}

router.post("/appointments", authenticate, async (req, res): Promise<void> => {
  const parsed = CreateAppointmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { slotId, symptoms } = parsed.data;
  const patientId = req.user!.userId;

  let newAppointmentId: number | undefined;

  try {
    await db.transaction(async (tx) => {
      // Pessimistic locking via SELECT FOR UPDATE
      const result = await tx.execute(
        `SELECT id, doctor_id, is_booked FROM time_slots WHERE id = ${slotId} FOR UPDATE`,
      );
      const slot = (
        result.rows as { id: number; doctor_id: number; is_booked: boolean }[]
      )[0];

      if (!slot) throw new Error("SLOT_NOT_FOUND");
      if (slot.is_booked) throw new Error("SLOT_BOOKED");

      await tx
        .update(timeSlotsTable)
        .set({ isBooked: true })
        .where(eq(timeSlotsTable.id, slotId));

      const [newAppt] = await tx
        .insert(appointmentsTable)
        .values({ patientId, doctorId: slot.doctor_id, slotId, status: "confirmed", symptoms })
        .returning();

      newAppointmentId = newAppt.id;
    });
  } catch (err: unknown) {
    const msg = (err as Error).message;
    if (msg === "SLOT_BOOKED") {
      res.status(409).json({ error: "This time slot has already been booked" });
      return;
    }
    if (msg === "SLOT_NOT_FOUND") {
      res.status(404).json({ error: "Time slot not found" });
      return;
    }
    throw err;
  }

  const full = await getFullAppointment(newAppointmentId!);
  res.status(201).json(full);
});

router.get("/appointments", authenticate, async (req, res): Promise<void> => {
  const qp = ListAppointmentsQueryParams.safeParse(req.query);
  const query = qp.success ? qp.data : {};

  const conditions = [];

  if (req.user!.role === "patient") {
    conditions.push(eq(appointmentsTable.patientId, req.user!.userId));
  } else if (req.user!.role === "doctor") {
    const [dp] = await db
      .select()
      .from(doctorProfilesTable)
      .where(eq(doctorProfilesTable.userId, req.user!.userId));
    if (dp) conditions.push(eq(appointmentsTable.doctorId, dp.id));
  }

  if (query.status) conditions.push(eq(appointmentsTable.status, query.status));
  if (query.doctorId) conditions.push(eq(appointmentsTable.doctorId, query.doctorId));
  if (query.patientId) conditions.push(eq(appointmentsTable.patientId, query.patientId));

  const appts =
    conditions.length > 0
      ? await db
          .select()
          .from(appointmentsTable)
          .where(and(...conditions))
          .orderBy(desc(appointmentsTable.createdAt))
      : await db.select().from(appointmentsTable).orderBy(desc(appointmentsTable.createdAt));

  const full = await enrichAppointments(appts);
  res.json(full.filter(Boolean));
});

router.get("/appointments/:appointmentId", authenticate, async (req, res): Promise<void> => {
  const params = GetAppointmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const full = await getFullAppointment(params.data.appointmentId);
  if (!full) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }
  res.json(full);
});

router.patch("/appointments/:appointmentId/cancel", authenticate, async (req, res): Promise<void> => {
  const params = CancelAppointmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [appt] = await db
    .select()
    .from(appointmentsTable)
    .where(eq(appointmentsTable.id, params.data.appointmentId));
  if (!appt) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }

  await db
    .update(timeSlotsTable)
    .set({ isBooked: false })
    .where(eq(timeSlotsTable.id, appt.slotId));

  const [updated] = await db
    .update(appointmentsTable)
    .set({ status: "cancelled" })
    .where(eq(appointmentsTable.id, params.data.appointmentId))
    .returning();

  const full = await getFullAppointment(updated.id);
  res.json(full);
});

router.post("/appointments/:appointmentId/notes", authenticate, async (req, res): Promise<void> => {
  const params = SubmitClinicalNotesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = SubmitClinicalNotesBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [updated] = await db
    .update(appointmentsTable)
    .set({ clinicalNotes: body.data.notes, status: "completed" })
    .where(eq(appointmentsTable.id, params.data.appointmentId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }

  const full = await getFullAppointment(updated.id);
  res.json(full);
});

router.post(
  "/appointments/:appointmentId/pre-visit-summary",
  authenticate,
  async (req, res): Promise<void> => {
    const params = GeneratePreVisitSummaryParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [appt] = await db
      .select()
      .from(appointmentsTable)
      .where(eq(appointmentsTable.id, params.data.appointmentId));
    if (!appt) {
      res.status(404).json({ error: "Appointment not found" });
      return;
    }

    const result = await generatePreVisitSummary(appt.symptoms);

    await db
      .update(appointmentsTable)
      .set({ llmPreVisitSummary: result.summary })
      .where(eq(appointmentsTable.id, appt.id));

    res.json({
      appointmentId: appt.id,
      summary: result.summary,
      urgencyLevel: result.urgencyLevel,
      chiefComplaint: result.chiefComplaint,
      suggestedQuestions: result.suggestedQuestions,
      medicationSchedule: null,
      followUpSteps: null,
    });
  },
);

router.post(
  "/appointments/:appointmentId/post-visit-summary",
  authenticate,
  async (req, res): Promise<void> => {
    const params = GeneratePostVisitSummaryParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [appt] = await db
      .select()
      .from(appointmentsTable)
      .where(eq(appointmentsTable.id, params.data.appointmentId));
    if (!appt) {
      res.status(404).json({ error: "Appointment not found" });
      return;
    }
    if (!appt.clinicalNotes) {
      res.status(400).json({ error: "No clinical notes available yet" });
      return;
    }

    const result = await generatePostVisitSummary(appt.clinicalNotes);

    await db
      .update(appointmentsTable)
      .set({ llmPostVisitSummary: result.summary })
      .where(eq(appointmentsTable.id, appt.id));

    res.json({
      appointmentId: appt.id,
      summary: result.summary,
      urgencyLevel: null,
      chiefComplaint: null,
      suggestedQuestions: [],
      medicationSchedule: result.medicationSchedule,
      followUpSteps: result.followUpSteps,
    });
  },
);

export default router;
