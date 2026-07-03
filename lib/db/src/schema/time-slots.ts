import { pgTable, integer, boolean, serial, text, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { doctorProfilesTable } from "./doctor-profiles";

export const timeSlotsTable = pgTable("time_slots", {
  id: serial("id").primaryKey(),
  doctorId: integer("doctor_id").notNull().references(() => doctorProfilesTable.id, { onDelete: "cascade" }),
  date: date("date", { mode: "string" }).notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  isBooked: boolean("is_booked").notNull().default(false),
});

export const insertTimeSlotSchema = createInsertSchema(timeSlotsTable).omit({ id: true });
export type InsertTimeSlot = z.infer<typeof insertTimeSlotSchema>;
export type TimeSlot = typeof timeSlotsTable.$inferSelect;
