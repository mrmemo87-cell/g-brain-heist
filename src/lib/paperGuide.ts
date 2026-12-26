// Brains Heist Paper: small rules behind the home page guide and the header, kept free of React so they can be tested.

/** The four things a new teacher does once. The home page walks them through until the first sheet is marked. */
export function firstQuizSteps(have: { classes: number; students: number; quizzes: number; printed: number; marked: number }): Array<{ title: string; text: string; done: boolean }> {
  return [
    { title: "Add a class and its students", text: "Name the class, then paste the list of names. A column from a spreadsheet works.", done: have.classes > 0 && have.students > 0 },
    { title: "Make a quiz", text: "Type the questions, or only the answer key if you already have a question paper.", done: have.quizzes > 0 },
    { title: "Print the answer sheets", text: "One sheet for each student, with their name already on it.", done: have.printed > 0 },
    { title: "Photograph the sheets", text: "Your phone reads the bubbles and writes the marks in for you.", done: have.marked > 0 },
  ];
}

/** Two letters for the round button at the top: "Mr. Sobbi" gives MS, "Aigerim" gives AI. */
export const initials = (name: string): string => {
  const words = name.replace(/[.,]/g, " ").trim().split(/\s+/).filter(Boolean);
  const pair = words.length > 1 ? `${words[0][0]}${words[words.length - 1][0]}` : (words[0] ?? "").slice(0, 2);
  return pair.toUpperCase() || "ME";
};

/** The name a quiz starts with, so a list of quizzes can be told apart before they are renamed: "Quiz 26 Dec". */
export const newQuizTitle = (now = new Date()): string => `Quiz ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(now)}`;
