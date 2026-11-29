// Diagnostic Bible 2.8.0 section 9.4A: the Teacher's expected band (the teacher's own exact estimate per skill).
import { supabase } from "./supabaseClient";
import type { ExpectedBands, SkillBands } from "../src/lib/ieltsLevelReport";

const fail = (message: string | undefined, fallback: string) => new Error(
  message?.includes("not_authorized") ? "Only the programme lead and school administrators can set expected bands."
    : message?.includes("invalid_band") ? "Bands go from 1.0 to 9.0 in half bands, and a note can be up to 300 characters."
      : fallback);

export async function fetchExpectedBands(schoolId: string): Promise<ExpectedBands[]> {
  const { data, error } = await supabase.rpc("rpc_ielts_expected_bands", { p_school_id: schoolId });
  if (error) throw fail(error.message, "The expected bands could not be loaded. Try again in a moment.");
  return ((data ?? []) as ExpectedBands[]).map((entry) => ({
    ...entry,
    listening: entry.listening === null ? null : Number(entry.listening), reading: entry.reading === null ? null : Number(entry.reading),
    writing: entry.writing === null ? null : Number(entry.writing), speaking: entry.speaking === null ? null : Number(entry.speaking),
    overall: entry.overall === null ? null : Number(entry.overall),
  }));
}

export async function saveExpectedBands(schoolId: string, entries: ({ student_id: string; note: string | null } & SkillBands)[]): Promise<number> {
  const { data, error } = await supabase.rpc("rpc_ielts_save_expected_bands", { p_school_id: schoolId, p_entries: entries });
  if (error) throw fail(error.message, "The expected bands were not saved. Nothing was changed. Try again in a moment.");
  return Number(data ?? 0);
}
