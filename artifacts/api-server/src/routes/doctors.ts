import { Router, type IRouter } from "express";
import { db, doctorProfilesTable, usersTable, timeSlotsTable } from "@workspace/db";
import { eq, and, ilike, asc } from "drizzle-orm";
import { GetDoctorParams, GetDoctorSlotsParams, ListDoctorsQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

export async function getDoctorRow(doctorId: number) {
  const [doctor] = await db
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
    .where(eq(doctorProfilesTable.id, doctorId));
  return doctor ?? null;
}

router.get("/doctors", async (req, res): Promise<void> => {
  const params = ListDoctorsQueryParams.safeParse(req.query);
  const query = params.success ? params.data : {};

  const base = db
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
    .innerJoin(usersTable, eq(doctorProfilesTable.userId, usersTable.id));

  const conditions = [];
  if (query.specialization) {
    conditions.push(ilike(doctorProfilesTable.specialization, `%${query.specialization}%`));
  }
  if (query.name) {
    conditions.push(ilike(usersTable.name, `%${query.name}%`));
  }
  if (query.available !== undefined) {
    conditions.push(eq(doctorProfilesTable.available, query.available));
  }

  const results =
    conditions.length > 0
      ? await base.where(and(...conditions)).orderBy(asc(usersTable.name))
      : await base.orderBy(asc(usersTable.name));

  res.json(results);
});

router.get("/doctors/:doctorId", async (req, res): Promise<void> => {
  const params = GetDoctorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const doctor = await getDoctorRow(params.data.doctorId);
  if (!doctor) {
    res.status(404).json({ error: "Doctor not found" });
    return;
  }

  res.json(doctor);
});

router.get("/doctors/:doctorId/slots", async (req, res): Promise<void> => {
  const params = GetDoctorSlotsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const slots = await db
    .select()
    .from(timeSlotsTable)
    .where(
      and(
        eq(timeSlotsTable.doctorId, params.data.doctorId),
        eq(timeSlotsTable.isBooked, false),
      ),
    )
    .orderBy(asc(timeSlotsTable.date), asc(timeSlotsTable.startTime));

  res.json(slots);
});

export default router;
