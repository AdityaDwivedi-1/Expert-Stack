import { pgTable, integer, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { doctorProfilesTable } from "./doctor-profiles";
import { timeSlotsTable } from "./time-slots";

export const appointmentsTable = pgTable("appointments", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => usersTable.id),
  doctorId: integer("doctor_id").notNull().references(() => doctorProfilesTable.id),
  slotId: integer("slot_id").notNull().references(() => timeSlotsTable.id),
  status: text("status").notNull().default("pending"),
  symptoms: text("symptoms").notNull(),
  llmPreVisitSummary: text("llm_pre_visit_summary"),
  clinicalNotes: text("clinical_notes"),
  llmPostVisitSummary: text("llm_post_visit_summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAppointmentSchema = createInsertSchema(appointmentsTable).omit({ id: true, createdAt: true });
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointmentsTable.$inferSelect;
