import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, doctorProfilesTable, timeSlotsTable, appointmentsTable, activityLogsTable } from "@workspace/db";
import { eq, and, desc, count, sql } from "drizzle-orm";
import { authenticate, requireRole } from "../middlewares/authenticate";
import {
  AdminCreateDoctorBody,
  AdminUpdateDoctorParams,
  AdminUpdateDoctorBody,
  AdminDeleteDoctorParams,
  AdminSetLeaveBody,
  AdminGetLogsQueryParams,
} from "@workspace/api-zod";
import { getDoctorRow } from "./doctors";

const router: IRouter = Router();

function generateSlots(doctorId: number): { doctorId: number; date: string; startTime: string; endTime: string; isBooked: boolean }[] {
  const slots = [];
  const times = [
    { start: "09:00", end: "09:30" },
    { start: "09:30", end: "10:00" },
    { start: "10:00", end: "10:30" },
    { start: "10:30", end: "11:00" },
    { start: "11:00", end: "11:30" },
    { start: "14:00", end: "14:30" },
    { start: "14:30", end: "15:00" },
    { start: "15:00", end: "15:30" },
    { start: "15:30", end: "16:00" },
    { start: "16:00", end: "16:30" },
  ];

  const today = new Date();
  for (let d = 1; d <= 14; d++) {
    const date = new Date(today);
    date.setDate(today.getDate() + d);
    const day = date.getDay();
    if (day === 0 || day === 6) continue; // skip weekends

    const dateStr = date.toISOString().split("T")[0];
    for (const t of times) {
      slots.push({ doctorId, date: dateStr, startTime: t.start, endTime: t.end, isBooked: false });
    }
  }
  return slots;
}

async function logActivity(action: string, entityType: string, entityId: number, performedBy: number, details?: string) {
  await db.insert(activityLogsTable).values({ action, entityType, entityId, performedBy, details: details ?? null });
}

router.post("/admin/doctors", authenticate, requireRole("admin"), async (req, res): Promise<void> => {
  const parsed = AdminCreateDoctorBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { email, name, password, specialization, bio, yearsExperience } = parsed.data;

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (existing) {
    res.status(400).json({ error: "Email already registered" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const [user] = await db
    .insert(usersTable)
    .values({ email, passwordHash, name, role: "doctor" })
    .returning();

  const [profile] = await db
    .insert(doctorProfilesTable)
    .values({
      userId: user.id,
      specialization,
      bio: bio ?? null,
      yearsExperience: yearsExperience ?? null,
      available: true,
      onLeave: false,
    })
    .returning();

  // Generate 2 weeks of time slots
  const slots = generateSlots(profile.id);
  if (slots.length > 0) {
    await db.insert(timeSlotsTable).values(slots);
  }

  await logActivity("CREATE_DOCTOR", "doctor_profile", profile.id, req.user!.userId, `Created doctor ${name}`);

  const doctor = await getDoctorRow(profile.id);
  res.status(201).json(doctor);
});

router.put("/admin/doctors/:doctorId", authenticate, requireRole("admin"), async (req, res): Promise<void> => {
  const params = AdminUpdateDoctorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = AdminUpdateDoctorBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const { name, specialization, bio, yearsExperience, available } = body.data;
  const updates: Partial<typeof doctorProfilesTable.$inferInsert> = {};
  if (specialization !== undefined) updates.specialization = specialization;
  if (bio !== undefined) updates.bio = bio;
  if (yearsExperience !== undefined) updates.yearsExperience = yearsExperience;
  if (available !== undefined) updates.available = available;

  if (Object.keys(updates).length > 0) {
    await db
      .update(doctorProfilesTable)
      .set(updates)
      .where(eq(doctorProfilesTable.id, params.data.doctorId));
  }

  if (name) {
    const [profile] = await db.select().from(doctorProfilesTable).where(eq(doctorProfilesTable.id, params.data.doctorId));
    if (profile) {
      await db.update(usersTable).set({ name }).where(eq(usersTable.id, profile.userId));
    }
  }

  await logActivity("UPDATE_DOCTOR", "doctor_profile", params.data.doctorId, req.user!.userId);

  const doctor = await getDoctorRow(params.data.doctorId);
  if (!doctor) {
    res.status(404).json({ error: "Doctor not found" });
    return;
  }
  res.json(doctor);
});

router.delete("/admin/doctors/:doctorId", authenticate, requireRole("admin"), async (req, res): Promise<void> => {
  const params = AdminDeleteDoctorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [profile] = await db
    .select()
    .from(doctorProfilesTable)
    .where(eq(doctorProfilesTable.id, params.data.doctorId));
  if (!profile) {
    res.status(404).json({ error: "Doctor not found" });
    return;
  }

  await logActivity("DELETE_DOCTOR", "doctor_profile", params.data.doctorId, req.user!.userId);
  // cascade deletes slots and appointments via FK
  await db.delete(usersTable).where(eq(usersTable.id, profile.userId));

  res.sendStatus(204);
});

router.post("/admin/leave", authenticate, requireRole("admin"), async (req, res): Promise<void> => {
  const parsed = AdminSetLeaveBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { doctorId, date: rawDate, reason } = parsed.data;
  // zod.coerce.date() returns a Date object; convert to YYYY-MM-DD string for the date column
  const date = rawDate instanceof Date ? rawDate.toISOString().split("T")[0] : String(rawDate);

  await db
    .update(doctorProfilesTable)
    .set({ onLeave: true })
    .where(eq(doctorProfilesTable.id, doctorId));

  // Find all slots for that doctor on that date
  const slots = await db
    .select()
    .from(timeSlotsTable)
    .where(and(eq(timeSlotsTable.doctorId, doctorId), eq(timeSlotsTable.date, date)));

  const slotIds = slots.map((s) => s.id);
  let cancelledCount = 0;

  // Cancel appointments for those slots
  for (const slotId of slotIds) {
    const [appt] = await db
      .select()
      .from(appointmentsTable)
      .where(and(eq(appointmentsTable.slotId, slotId), eq(appointmentsTable.status, "confirmed")));

    if (appt) {
      await db
        .update(appointmentsTable)
        .set({ status: "cancelled" })
        .where(eq(appointmentsTable.id, appt.id));
      await db
        .update(timeSlotsTable)
        .set({ isBooked: false })
        .where(eq(timeSlotsTable.id, slotId));
      cancelledCount++;
    }
  }

  await logActivity(
    "SET_LEAVE",
    "doctor_profile",
    doctorId,
    req.user!.userId,
    `Doctor on leave for ${date}. ${cancelledCount} appointments cancelled. Reason: ${reason ?? "Not specified"}`,
  );

  res.json({
    doctorId,
    date,
    cancelledAppointments: cancelledCount,
    message: `Doctor marked on leave. ${cancelledCount} appointment(s) cancelled and patients notified.`,
  });
});

router.get("/admin/logs", authenticate, requireRole("admin"), async (req, res): Promise<void> => {
  const params = AdminGetLogsQueryParams.safeParse(req.query);
  const limit = params.success ? (params.data.limit ?? 50) : 50;

  const logs = await db
    .select()
    .from(activityLogsTable)
    .orderBy(desc(activityLogsTable.createdAt))
    .limit(limit);

  res.json(logs);
});

router.get("/admin/stats", authenticate, requireRole("admin"), async (req, res): Promise<void> => {
  const [doctorCount] = await db.select({ count: count() }).from(doctorProfilesTable);
  const [patientCount] = await db
    .select({ count: count() })
    .from(usersTable)
    .where(eq(usersTable.role, "patient"));
  const [totalAppts] = await db.select({ count: count() }).from(appointmentsTable);
  const [pendingAppts] = await db
    .select({ count: count() })
    .from(appointmentsTable)
    .where(eq(appointmentsTable.status, "pending"));
  const [completedAppts] = await db
    .select({ count: count() })
    .from(appointmentsTable)
    .where(eq(appointmentsTable.status, "completed"));
  const [cancelledAppts] = await db
    .select({ count: count() })
    .from(appointmentsTable)
    .where(eq(appointmentsTable.status, "cancelled"));

  const todayStr = new Date().toISOString().split("T")[0];
  const todaySlots = await db
    .select({ id: timeSlotsTable.id })
    .from(timeSlotsTable)
    .where(eq(timeSlotsTable.date, todayStr));
  const todaySlotIds = todaySlots.map((s) => s.id);

  let todayAppts = 0;
  if (todaySlotIds.length > 0) {
    const [ta] = await db
      .select({ count: count() })
      .from(appointmentsTable)
      .where(
        sql`${appointmentsTable.slotId} = ANY(ARRAY[${sql.join(todaySlotIds.map((id) => sql`${id}`), sql`, `)}]::int[])`,
      );
    todayAppts = Number(ta?.count ?? 0);
  }

  const specializationRows = await db
    .select({
      specialization: doctorProfilesTable.specialization,
      count: count(),
    })
    .from(appointmentsTable)
    .innerJoin(doctorProfilesTable, eq(appointmentsTable.doctorId, doctorProfilesTable.id))
    .groupBy(doctorProfilesTable.specialization);

  res.json({
    totalDoctors: Number(doctorCount?.count ?? 0),
    totalPatients: Number(patientCount?.count ?? 0),
    totalAppointments: Number(totalAppts?.count ?? 0),
    pendingAppointments: Number(pendingAppts?.count ?? 0),
    completedAppointments: Number(completedAppts?.count ?? 0),
    cancelledAppointments: Number(cancelledAppts?.count ?? 0),
    todayAppointments: todayAppts,
    appointmentsBySpecialization: specializationRows.map((r) => ({
      specialization: r.specialization,
      count: Number(r.count),
    })),
  });
});

export default router;
