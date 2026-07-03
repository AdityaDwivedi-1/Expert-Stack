import { Router, type IRouter } from "express";
import { db, appointmentsTable, timeSlotsTable, doctorProfilesTable, usersTable } from "@workspace/db";
import { eq, and, gte, desc, asc } from "drizzle-orm";
import { authenticate } from "../middlewares/authenticate";

const router: IRouter = Router();

async function enrichAppointment(appt: typeof appointmentsTable.$inferSelect) {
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
      ? { id: patient.id, email: patient.email, name: patient.name, role: patient.role, phone: patient.phone, createdAt: patient.createdAt }
      : undefined,
    doctor: doctorProfile,
    slot,
  };
}

router.get("/dashboard/patient", authenticate, async (req, res): Promise<void> => {
  const patientId = req.user!.userId;
  const todayStr = new Date().toISOString().split("T")[0];

  const allAppts = await db
    .select()
    .from(appointmentsTable)
    .where(eq(appointmentsTable.patientId, patientId))
    .orderBy(asc(appointmentsTable.createdAt));

  const enriched = await Promise.all(allAppts.map(enrichAppointment));

  const upcoming = enriched.filter(
    (a) => a.slot && a.slot.date >= todayStr && a.status !== "cancelled",
  );
  const past = enriched.filter(
    (a) => (a.slot && a.slot.date < todayStr) || a.status === "cancelled" || a.status === "completed",
  );

  upcoming.sort((a, b) => (a.slot?.date ?? "").localeCompare(b.slot?.date ?? ""));
  past.sort((a, b) => (b.slot?.date ?? "").localeCompare(a.slot?.date ?? ""));

  res.json({
    upcomingAppointments: upcoming,
    pastAppointments: past.slice(0, 10),
    totalAppointments: allAppts.length,
    nextAppointment: upcoming[0] ?? null,
  });
});

router.get("/dashboard/doctor", authenticate, async (req, res): Promise<void> => {
  const [profile] = await db
    .select()
    .from(doctorProfilesTable)
    .where(eq(doctorProfilesTable.userId, req.user!.userId));

  if (!profile) {
    res.json({ todayAppointments: [], upcomingAppointments: [], totalCompleted: 0, pendingCount: 0, recentNotes: [] });
    return;
  }

  const todayStr = new Date().toISOString().split("T")[0];

  const allAppts = await db
    .select()
    .from(appointmentsTable)
    .where(eq(appointmentsTable.doctorId, profile.id))
    .orderBy(asc(appointmentsTable.createdAt));

  const enriched = await Promise.all(allAppts.map(enrichAppointment));

  const todayAppts = enriched.filter((a) => a.slot?.date === todayStr && a.status !== "cancelled");
  const upcomingAppts = enriched
    .filter((a) => a.slot && a.slot.date > todayStr && a.status !== "cancelled")
    .slice(0, 10);
  const completedAppts = enriched.filter((a) => a.status === "completed");
  const pendingAppts = enriched.filter((a) => a.status === "confirmed" || a.status === "pending");
  const recentNotes = enriched.filter((a) => a.clinicalNotes).slice(-5).reverse();

  res.json({
    todayAppointments: todayAppts,
    upcomingAppointments: upcomingAppts,
    totalCompleted: completedAppts.length,
    pendingCount: pendingAppts.length,
    recentNotes,
  });
});

export default router;
