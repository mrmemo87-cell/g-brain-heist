// Brains Heist Paper: ready-made quizzes a teacher can copy into a class in one tap.
// A copy becomes an ordinary quiz of theirs: they can change any question before printing.
// Kept free of React and Supabase so the questions and answer keys can be tested.

export interface ReadyQuiz {
  id: string;
  title: string;
  /** Shown under the title in the list, e.g. "Grade 7 · English · 10 questions". */
  subject: string;
  blurb: string;
  questions: ReadonlyArray<{ text: string; options: readonly string[]; correct: number }>;
}

export const READY_QUIZZES: readonly ReadyQuiz[] = [
  {
    id: "g7-english-back",
    title: "Grade 7 English: back to school check",
    subject: "Grade 7 · English",
    blurb: "Tenses, comparatives and everyday vocabulary from Grade 6 and the first term.",
    questions: [
      { text: "She ___ to school by bus every day.", options: ["go", "goes", "going", "gone"], correct: 1 },
      { text: "Last summer we ___ to the seaside.", options: ["go", "goes", "went", "gone"], correct: 2 },
      { text: "Which word is an adjective?", options: ["quickly", "happy", "run", "under"], correct: 1 },
      { text: "I have lived in Bishkek ___ 2020.", options: ["since", "for", "at", "from"], correct: 0 },
      { text: "The opposite of \"ancient\" is…", options: ["modern", "old", "huge", "quiet"], correct: 0 },
      { text: "___ you ever been to London?", options: ["Did", "Do", "Have", "Are"], correct: 2 },
      { text: "This book is ___ than that one.", options: ["the most interesting", "more interesting", "interesting", "interestinger"], correct: 1 },
      { text: "Choose the correct sentence.", options: ["There is many people.", "There are much people.", "There are many people.", "There is a lot people."], correct: 2 },
      { text: "While I ___ TV, the phone rang.", options: ["watched", "watch", "am watching", "was watching"], correct: 3 },
      { text: "Which word means \"very tired\"?", options: ["exhausted", "excited", "annoyed", "curious"], correct: 0 },
    ],
  },
  {
    id: "g7-maths-back",
    title: "Grade 7 Maths: back to school check",
    subject: "Grade 7 · Maths",
    blurb: "Negative numbers, fractions, percentages, simple equations, area and angles.",
    questions: [
      { text: "−3 + 8 = ?", options: ["−11", "5", "11", "−5"], correct: 1 },
      { text: "What is 25% of 80?", options: ["20", "25", "40", "16"], correct: 0 },
      { text: "Write 12/18 in its simplest form.", options: ["3/4", "4/9", "2/3", "1/2"], correct: 2 },
      { text: "Solve 3x + 4 = 19. x = ?", options: ["15", "7", "6", "5"], correct: 3 },
      { text: "A rectangle is 7 cm long and 4 cm wide. What is its area?", options: ["28 cm²", "22 cm²", "11 cm²", "47 cm²"], correct: 0 },
      { text: "Write 0.6 as a fraction.", options: ["6/100", "3/5", "1/6", "6/1"], correct: 1 },
      { text: "The angles inside a triangle add up to…", options: ["90°", "180°", "270°", "360°"], correct: 1 },
      { text: "What is the mean of 2, 4, 6, 8 and 10?", options: ["30", "5", "7", "6"], correct: 3 },
      { text: "Which of these is a prime number?", options: ["9", "15", "23", "21"], correct: 2 },
      { text: "2³ = ?", options: ["6", "8", "9", "5"], correct: 1 },
    ],
  },
  {
    id: "g8-english-back",
    title: "Grade 8 English: back to school check",
    subject: "Grade 8 · English",
    blurb: "Conditionals, the passive, past perfect, relative pronouns and modal verbs.",
    questions: [
      { text: "If it rains tomorrow, we ___ at home.", options: ["stay", "will stay", "would stay", "stayed"], correct: 1 },
      { text: "The letter ___ yesterday.", options: ["was sent", "sent", "is sending", "has send"], correct: 0 },
      { text: "Which word is a modal verb?", options: ["should", "very", "quickly", "often"], correct: 0 },
      { text: "I'm looking forward ___ you.", options: ["to see", "seeing", "to seeing", "see"], correct: 2 },
      { text: "The man ___ car was stolen called the police.", options: ["who", "which", "whose", "whom"], correct: 2 },
      { text: "I've been waiting ___ two hours.", options: ["since", "for", "during", "from"], correct: 1 },
      { text: "You ___ wear a uniform on Friday. It's optional.", options: ["mustn't", "don't have to", "can't", "shouldn't"], correct: 1 },
      { text: "A word that means \"reluctant\" is…", options: ["unwilling", "eager", "careful", "proud"], correct: 0 },
      { text: "By the time we arrived, the film ___.", options: ["started", "has started", "had started", "starts"], correct: 2 },
      { text: "Choose the correct sentence.", options: ["He is good in maths.", "He is good at maths.", "He is good on maths.", "He is good for maths."], correct: 1 },
    ],
  },
];

/** The questions of a ready-made quiz in the shape a Paper quiz stores, with fresh ids q1, q2… */
export function readyQuizQuestions(quiz: ReadyQuiz): Array<{ id: string; text: string; options: string[]; correct: number }> {
  return quiz.questions.map((q, i) => ({ id: `q${i + 1}`, text: q.text, options: [...q.options], correct: q.correct }));
}
