import assert from 'node:assert/strict';
import test from 'node:test';
import { analyseGradeFile, parseGradeFile, readMarks, GradeFileError } from '../src/lib/gradeFileReport.js';
import { buildGradeFilePrint, GF_SUPPORT_ROWS_PAGE_2, paginateStudentCards } from '../src/lib/gradeFileReportPrint.js';
import { DEFAULT_BOOKLET_PRINT_SETTINGS } from '../src/lib/paperScan/printBooklets.js';

// The shape of an EduPage grade-book export. Every name and note is invented.
const EDUPAGE = `"Табель успеваемости по предмету English ESL, 06A+06B - 01-ESL"
30.11.2026 11:32 ∙ Четверть: Четверть 1/3 15.09.2026 - 23.12.2026 ∙ 2026/2027

,,,,Classwork and Participation
#,,,Class Participation,Present Simple , Compound adjectives,Pronouns ,Среднее число,Итоговая оценка
 ,"Alpha, Ada",,"5 / 5 = 100%, 5 / 5 = 100%",5 / 5 = 100%,34/40,4 / 5 = 80%,"95,0"
 ,"Bravo, Ben",behavior,"3 / 5 = 60%, 3 / 5 = 60%",3 / 5 = 60%,26/40,,"60,0"
 ,"Charlie, Cy",,"0 / 5% (Cy is laughing, and disturbing the class), 4 / 5 = 80%",5 / 5 = 100%,20/40,3 / 5 = 60%,"68,0"
 ,"Delta,  Dee",,"3 / 5 = 60%, 4 / 5 = 80%", / 5 (absent),absent, / 5 (absent),"70,0"
 ,"Echo, Eve"
 ,"Foxtrot, Fay",,"4 / 5 = 80%, 3 / 5 = 60%",4 / 5 = 80%,20/40,0 / 5%,"52,0"

Заметки
#,Учащийся,Учитель,Дата,Тип,Текст
,"Alpha, Ada"
,"Bravo, Ben",Teacher One,21.10.2026,Disturbing the Class,Talking during the lesson
,"Charlie, Cy",Teacher One,28.10.2026,Active in the lesson,Engaged throughout
,,Teacher One,26.11.2026,Disturbing the Class,"Kept talking, again"
,"Foxtrot, Fay",Teacher Two,12.10.2026,Weak Performance,Copies classwork
,,Teacher One,26.11.2026,Disturbing the Class,Private wording that must not be printed
`;

const options = { schoolName: 'Test School', teacherName: 'Ms Teacher', expectedLevel: 70, now: Date.parse('2026-11-30T08:00:00Z') };

test('readMarks reads fractions, lists, absences, percents and bare numbers', () => {
  assert.deepEqual(readMarks('5 / 5 = 100%, 4 / 5 = 80%').pcts, [100, 80]);
  assert.deepEqual(readMarks('34/40').pcts, [85]);
  assert.deepEqual(readMarks('0 / 5% (a comment, with 3 commas, inside)').pcts, [0]);
  assert.deepEqual(readMarks(' / 5 (absent)'), { pcts: [], bare: [], absent: true });
  assert.equal(readMarks('absent').absent, true);
  assert.deepEqual(readMarks('85%').pcts, [85]);
  assert.deepEqual(readMarks('4, 5').bare, [4, 5]);
  assert.deepEqual(readMarks('4,5').bare, [4.5]);
});

test('an EduPage export is parsed: heading, term, tasks, students, averages and note counts', () => {
  const parsed = parseGradeFile(EDUPAGE);
  assert.equal(parsed.source, 'edupage');
  assert.equal(parsed.subject, 'English ESL');
  assert.equal(parsed.groupName, '06A+06B - 01-ESL');
  assert.equal(parsed.termLabel, 'Term 1 of 3');
  assert.equal(parsed.schoolYear, '2026/2027');
  assert.equal(parsed.periodFrom, '2026-09-15T00:00:00Z');
  assert.equal(parsed.periodTo, '2026-12-23T00:00:00Z');
  assert.deepEqual(parsed.tasks.map((t) => t.name), ['Class Participation', 'Present Simple', 'Compound adjectives', 'Pronouns']);
  assert.equal(parsed.students.length, 6);
  assert.equal(parsed.students[3]?.name, 'Delta, Dee');
  assert.equal(parsed.students[0]?.officialAverage, 95);
  assert.equal(parsed.students[4]?.officialAverage, null);
  assert.deepEqual(parsed.students[3]?.cells.map((c) => c.status), ['marked', 'absent', 'absent', 'absent']);
  assert.equal(parsed.students[1]?.cells[3]?.status, 'missing');
  assert.equal(parsed.students[2]?.cells[0]?.pct, 40);
  const cy = parsed.students[2], fay = parsed.students[5];
  assert.deepEqual([cy?.concernNotes, cy?.positiveNotes], [1, 1]);
  assert.deepEqual([fay?.concernNotes, fay?.positiveNotes], [2, 0]);
});

test('the same table pasted from a spreadsheet (tabs) gives the same result', () => {
  const rows = [
    ['#', '', '', 'Quiz A', 'Quiz B', 'Среднее число'],
    [' ', 'Alpha, Ada', '', '5 / 5 = 100%', '8/10', '90,0'],
    [' ', 'Bravo, Ben', '', '2 / 5 = 40%', '5/10', '45,0'],
  ];
  const parsed = parseGradeFile(rows.map((r) => r.join('\t')).join('\n'));
  assert.deepEqual(parsed.students.map((s) => s.officialAverage), [90, 45]);
  assert.deepEqual(parsed.students.map((s) => s.cells.map((c) => c.pct)), [[100, 80], [40, 50]]);
});

test('a plain table with bare marks out of 5 and no average column is averaged from the marks', () => {
  const parsed = parseGradeFile('Student,Test 1,Test 2,Test 3\nAda Alpha,5,4,3\nBen Bravo,2,3,\n');
  assert.equal(parsed.source, 'table');
  assert.equal(parsed.hasOfficialAverage, false);
  const model = analyseGradeFile(parsed, options);
  assert.deepEqual(model.students.map((s) => s.average), [80, 50]);
});

test('files that cannot be a grade book are refused with a plain message', () => {
  assert.throws(() => parseGradeFile('   '), GradeFileError);
  assert.throws(() => parseGradeFile('PK\u0003\u0004binary'), /Excel file/);
  assert.throws(() => parseGradeFile('just one line of text'), GradeFileError);
});

test('the snapshot counts graded students only, bands them and lists who needs support', () => {
  const model = analyseGradeFile(parseGradeFile(EDUPAGE), options);
  assert.equal(model.rosterSize, 6);
  assert.equal(model.graded, 5);
  assert.equal(model.noGrades, 1);
  assert.equal(model.classAverage, 69);
  assert.equal(model.atOrAbove, 2);
  assert.equal(model.belowExpected, 3);
  assert.equal(model.compare, null);
  assert.equal(model.weakestTask?.name, 'Pronouns');
  assert.deepEqual(model.support.map((r) => r.student.name), ['Echo, Eve', 'Foxtrot, Fay', 'Bravo, Ben', 'Charlie, Cy', 'Delta, Dee']);
  const dee = model.support.find((r) => r.student.name === 'Delta, Dee');
  assert.match(dee?.concern ?? '', /3 of 4 tasks not marked \(3 absent\)/);
  assert.match(model.support[0]?.concern ?? '', /No grades recorded/);
  assert.match(model.support[1]?.concern ?? '', /2 behaviour or performance notes/);
  assert.match(model.focus.join(' '), /start and end of next term/);
});

test('start and end are compared only when the teacher picks two columns, for students marked in both', () => {
  const model = analyseGradeFile(parseGradeFile(EDUPAGE), { ...options, startTask: 1, endTask: 3 });
  assert.equal(model.compare?.matched, 3);
  assert.equal(model.compare?.averageStart, 93);
  assert.equal(model.compare?.averageEnd, 47);
  assert.equal(model.compare?.dropped, 3);
  assert.equal(analyseGradeFile(parseGradeFile(EDUPAGE), { ...options, startTask: 1, endTask: 1 }).compare, null);
});

test('the print carries the school, the source and note counts, never the wording of a note or remark', () => {
  const model = analyseGradeFile(parseGradeFile(EDUPAGE), options);
  const doc = buildGradeFilePrint(model, { settings: DEFAULT_BOOKLET_PRINT_SETTINGS, teacherNote: model.teacherNote, focus: model.focus, documentId: 'CLS-TEST' });
  assert.equal(doc.pages, 4);
  assert.match(doc.html, /Test School/);
  assert.match(doc.html, /Term snapshot/);
  assert.match(doc.html, /EduPage grade book, exported 30 Nov 2026/);
  assert.match(doc.html, /makes no claim about improvement/);
  assert.match(doc.html, /<span>2 concern<\/span>/);
  for (const secret of ['Private wording', 'Copies classwork', 'laughing', 'Talking during', 'behavior<', 'Teacher One']) assert.ok(!doc.html.includes(secret), secret);
  assert.match(doc.html, /Headers &amp; footers off/);
});

test('a long support list continues on its own pages and every student is still listed', () => {
  const names = Array.from({ length: 30 }, (_, i) => `Student ${String.fromCharCode(65 + (i % 26))}${i}`);
  const csv = `Student,Quiz 1,Quiz 2\n${names.map((n) => `${n.replace(/\d+/, '')} ${'x'.repeat(1 + (0 * n.length))},2/10,3/10`).join('\n')}\n`;
  const model = analyseGradeFile(parseGradeFile(csv), options);
  assert.equal(model.support.length, 30);
  const doc = buildGradeFilePrint(model, { settings: DEFAULT_BOOKLET_PRINT_SETTINGS, teacherNote: '', focus: [] });
  assert.equal(doc.pages, 2 + Math.ceil((30 - GF_SUPPORT_ROWS_PAGE_2) / 16) + 2 + paginateStudentCards(model.students, model.tasks.length).length);
  assert.equal(paginateStudentCards(model.students, model.tasks.length).flat().length, 30, 'no student is dropped by paging');
});

test('a participation column is never the hardest task or something to reteach', () => {
  const parsed = parseGradeFile('Student,Class Participation,Grammar quiz,Vocabulary quiz\nAda Alpha,1/5,9/10,8/10\nBen Bravo,2/5,9/10,7/10\nCy Charlie,1/5,3/10,8/10\n');
  const model = analyseGradeFile(parsed, options);
  assert.equal(model.weakestTask?.name, 'Grammar quiz');
  assert.match(model.support.find((r) => r.student.name === 'Cy Charlie')?.nextStep ?? '', /reteach: Grammar quiz/);
  assert.ok(!model.focus.join(' ').includes('Participation'));
});

test('the grade-file dialog is mounted in the Teacher Portal shell, so its button opens it from any view', async () => {
  const { readFileSync } = await import('node:fs');
  const portal = readFileSync(new URL('../../components/TeacherPortal.tsx', import.meta.url), 'utf8');
  const mount = portal.indexOf('<GradeFileReportDialog');
  const shellEnd = portal.indexOf('{navTooltip && <CollapsedNavTooltip');
  assert.ok(mount > 0 && shellEnd > mount && shellEnd - mount < 1200);
  assert.match(portal, /data-testid="teacher-grade-file-report"/);
});

test('classes come from the group name, a class column or the teacher, and print beside the name', () => {
  const parsed = parseGradeFile(EDUPAGE);
  assert.deepEqual(parsed.classOptions, ['6A', '6B']);
  assert.equal(parsed.students[0]?.classCode, null);
  const model = analyseGradeFile(parsed, { ...options, classes: { 'Alpha, Ada': '06a', 'Bravo, Ben': 'not a class' } });
  assert.equal(model.students[0]?.classCode, '6A');
  assert.equal(model.students[1]?.classCode, null);
  const withColumn = parseGradeFile('Student,Class,Quiz 1,Quiz 2\nAda Alpha,7 b,9/10,8/10\nBen Bravo,7C,5/10,6/10\n');
  assert.deepEqual(withColumn.tasks.map((t) => t.name), ['Quiz 1', 'Quiz 2']);
  assert.deepEqual(withColumn.students.map((s) => s.classCode), ['7B', '7C']);
  assert.deepEqual(withColumn.classOptions, ['7B', '7C']);
});

test('every student gets a summary and a next step drafted from the marks alone', () => {
  const model = analyseGradeFile(parseGradeFile(EDUPAGE), options);
  const by = (name: string) => model.students.find((s) => s.name === name);
  assert.equal(by('Alpha, Ada')?.summary, 'Average 95%, above the expected level. Strongest: Present Simple (100%). Weakest: Pronouns (80%).');
  assert.equal(by('Alpha, Ada')?.nextStep, 'Offer extension tasks');
  assert.equal(by('Echo, Eve')?.summary, 'No grades are recorded this term.');
  assert.match(by('Echo, Eve')?.nextStep ?? '', /Confirm attendance/);
  assert.match(by('Charlie, Cy')?.summary ?? '', /Class Participation mark: 40%\./);
  assert.match(by('Delta, Dee')?.summary ?? '', /Absent for 3 tasks\./);
  assert.match(by('Bravo, Ben')?.summary ?? '', /1 task not marked\./);
  for (const s of model.students) assert.ok(!/improv|declin|progress/i.test(s.summary), 'a snapshot summary claims no trend');
});

test('the student-by-student pages print by default and can be switched off', () => {
  const model = analyseGradeFile(parseGradeFile(EDUPAGE), { ...options, classes: { 'Alpha, Ada': '6A' } });
  const base = { settings: DEFAULT_BOOKLET_PRINT_SETTINGS, teacherNote: '', focus: [] };
  const on = buildGradeFilePrint(model, base);
  assert.equal(on.pages, 4);
  assert.match(on.html, /Student by student/);
  assert.match(on.html, /1\. Alpha, Ada<\/strong><span>6A · Above expected/);
  assert.match(on.html, /not the teacher.{1,6}s written comments/);
  for (const secret of ['Private wording', 'laughing', 'Teacher One']) assert.ok(!on.html.includes(secret), secret);
  const off = buildGradeFilePrint(model, { ...base, studentSummaries: false });
  assert.equal(off.pages, 3);
  assert.ok(!off.html.includes('Student by student'));
});
