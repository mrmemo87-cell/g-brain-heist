// Groups scanned photos by the assignment their QR code belongs to.
export interface SortedSheet {
  sheetId: string;
  assignmentId: string;
  assignmentCode: string | null;
  title: string | null;
  groupName: string | null;
  studentName: string | null;
  pageNumber: number;
  pageCount: number;
}
export interface SortedPhoto<F = File> { id: string; file: F; sheet: SortedSheet }
export interface PhotoGroup<F = File> {
  assignmentId: string;
  code: string | null;
  title: string | null;
  groupName: string | null;
  photos: SortedPhoto<F>[];
}
/** One group per assignment, in the order first photographed; inside a group,
 * students in name order and a student's pages in page order. */
export function groupLocatedPhotos<F>(photos: readonly SortedPhoto<F>[]): PhotoGroup<F>[] {
  const groups = new Map<string, PhotoGroup<F>>();
  for (const photo of photos) {
    const { assignmentId, assignmentCode, title, groupName } = photo.sheet;
    let group = groups.get(assignmentId);
    if (!group) groups.set(assignmentId, (group = { assignmentId, code: assignmentCode, title, groupName, photos: [] }));
    if (!group.photos.some((other) => other.sheet.sheetId === photo.sheet.sheetId)) group.photos.push(photo);
  }
  for (const group of groups.values())
    group.photos.sort((a, b) =>
      (a.sheet.studentName || "\uffff").localeCompare(b.sheet.studentName || "\uffff") || a.sheet.pageNumber - b.sheet.pageNumber);
  return [...groups.values()];
}
