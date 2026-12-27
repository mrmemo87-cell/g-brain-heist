// Decides where a scanned sheet belongs. The QR code names one printed sheet, and that sheet names its
// quiz and student, so a mixed pile (any class, any quiz, any order) files itself.
import type { PaperQuiz, PaperSheet, PaperStudent } from "../../../services/paperQuizService";

/** One quiz with everything needed to mark its sheets. */
export interface QuizBook {
  quiz: PaperQuiz;
  className: string;
  students: Map<string, PaperStudent>;
  sheets: Map<string, PaperSheet>;
  marked: Set<string>;
}

export interface FiledSheet { book: QuizBook; sheet: PaperSheet; student: PaperStudent }

/**
 * Finds the quiz and student for a scanned code. `find` looks a sheet up in the teacher's own account;
 * `open` loads a quiz once and hands back the same book afterwards.
 */
export async function fileSheet(
  sheetId: string,
  opened: Iterable<QuizBook>,
  find: (sheetId: string) => Promise<PaperSheet | null>,
  open: (quizId: string) => Promise<QuizBook | null>,
): Promise<FiledSheet> {
  let book: QuizBook | null = null;
  let sheet: PaperSheet | null = null;
  for (const b of opened) {
    const known = b.sheets.get(sheetId);
    if (known) { book = b; sheet = known; break; }
  }
  if (!sheet) {
    sheet = await find(sheetId);
    if (!sheet) throw new Error("This sheet was not printed from your account.");
    book = await open(sheet.quizId);
  }
  if (!book) throw new Error("The quiz for this sheet was deleted.");
  const student = book.students.get(sheet.studentId);
  if (!student) throw new Error("The student on this sheet is no longer in the class.");
  const { questions } = book.quiz;
  if (sheet.layout.length !== questions.length || sheet.layout.some((n, i) => n !== questions[i].options.length))
    throw new Error("This sheet was printed for an older version of the quiz.");
  return { book, sheet, student };
}
