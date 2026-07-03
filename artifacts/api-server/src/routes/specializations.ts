import { Router, type IRouter } from "express";
import { db, doctorProfilesTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/specializations", async (_req, res): Promise<void> => {
  const rows = await db
    .selectDistinct({ specialization: doctorProfilesTable.specialization })
    .from(doctorProfilesTable)
    .orderBy(sql`${doctorProfilesTable.specialization} asc`);

  res.json(rows.map((r) => r.specialization));
});

export default router;
