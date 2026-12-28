-- Brains Heist Paper: ready-made quizzes a teacher copies into a class in one tap.
-- Kept in the database so new or corrected quizzes reach the website and the Paper app without an app update.
-- Everyone may read published rows (the list is shown before sign-in too); nobody can write through the API.

create table if not exists public.paper_ready_quizzes (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  title text not null check (length(title) between 1 and 120),
  subject text not null check (length(subject) between 1 and 80),
  blurb text not null default '' check (length(blurb) <= 300),
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 40),
  sort_order int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Same question rules as a teacher's own quiz, so a copy always saves: 2 to 4 text choices and one correct answer.
create or replace function private.paper_ready_quiz_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_q jsonb;
  v_n int;
begin
  for v_q in select value from jsonb_array_elements(new.questions) loop
    if jsonb_typeof(v_q) <> 'object' or jsonb_typeof(v_q->'options') <> 'array'
       or length(coalesce(v_q->>'text', '')) not between 1 and 1000 then
      raise exception 'PAPER_QUESTIONS_INVALID' using errcode = '22023';
    end if;
    v_n := jsonb_array_length(v_q->'options');
    if v_n not between 2 and 4
       or exists (select 1 from jsonb_array_elements(v_q->'options') o where jsonb_typeof(o) <> 'string' or length(o #>> '{}') not between 1 and 300)
       or jsonb_typeof(v_q->'correct') <> 'number' or (v_q->>'correct')::int not between 0 and v_n - 1 then
      raise exception 'PAPER_QUESTIONS_INVALID' using errcode = '22023';
    end if;
  end loop;
  new.updated_at := now();
  return new;
end $$;
revoke all on function private.paper_ready_quiz_guard() from public, anon, authenticated;

drop trigger if exists paper_ready_quiz_guard on public.paper_ready_quizzes;
create trigger paper_ready_quiz_guard before insert or update on public.paper_ready_quizzes
  for each row execute function private.paper_ready_quiz_guard();

alter table public.paper_ready_quizzes enable row level security;
drop policy if exists paper_ready_quizzes_read on public.paper_ready_quizzes;
create policy paper_ready_quizzes_read on public.paper_ready_quizzes for select to anon, authenticated using (published);
revoke all on public.paper_ready_quizzes from public, anon, authenticated;
grant select on public.paper_ready_quizzes to anon, authenticated;

-- ready-quizzes-json-begin
insert into public.paper_ready_quizzes (id, title, subject, blurb, sort_order, questions)
select r.id, r.title, r.subject, r.blurb, r.sort_order, r.questions
from jsonb_to_recordset($ready$[
 {
  "id": "g7-english-back",
  "title": "Grade 7 English: back to school check",
  "subject": "Grade 7 · English",
  "blurb": "Tenses, comparatives and everyday vocabulary from Grade 6 and the first term.",
  "sort_order": 1,
  "questions": [
   {
    "text": "She ___ to school by bus every day.",
    "options": [
     "go",
     "goes",
     "going",
     "gone"
    ],
    "correct": 1
   },
   {
    "text": "Last summer we ___ to the seaside.",
    "options": [
     "go",
     "goes",
     "went",
     "gone"
    ],
    "correct": 2
   },
   {
    "text": "Which word is an adjective?",
    "options": [
     "quickly",
     "happy",
     "run",
     "under"
    ],
    "correct": 1
   },
   {
    "text": "I have lived in Bishkek ___ 2020.",
    "options": [
     "since",
     "for",
     "at",
     "from"
    ],
    "correct": 0
   },
   {
    "text": "The opposite of \"ancient\" is…",
    "options": [
     "modern",
     "old",
     "huge",
     "quiet"
    ],
    "correct": 0
   },
   {
    "text": "___ you ever been to London?",
    "options": [
     "Did",
     "Do",
     "Have",
     "Are"
    ],
    "correct": 2
   },
   {
    "text": "This book is ___ than that one.",
    "options": [
     "the most interesting",
     "more interesting",
     "interesting",
     "interestinger"
    ],
    "correct": 1
   },
   {
    "text": "Choose the correct sentence.",
    "options": [
     "There is many people.",
     "There are much people.",
     "There are many people.",
     "There is a lot people."
    ],
    "correct": 2
   },
   {
    "text": "While I ___ TV, the phone rang.",
    "options": [
     "watched",
     "watch",
     "am watching",
     "was watching"
    ],
    "correct": 3
   },
   {
    "text": "Which word means \"very tired\"?",
    "options": [
     "exhausted",
     "excited",
     "annoyed",
     "curious"
    ],
    "correct": 0
   }
  ]
 },
 {
  "id": "g7-maths-back",
  "title": "Grade 7 Maths: back to school check",
  "subject": "Grade 7 · Maths",
  "blurb": "Negative numbers, fractions, percentages, simple equations, area and angles.",
  "sort_order": 2,
  "questions": [
   {
    "text": "−3 + 8 = ?",
    "options": [
     "−11",
     "5",
     "11",
     "−5"
    ],
    "correct": 1
   },
   {
    "text": "What is 25% of 80?",
    "options": [
     "20",
     "25",
     "40",
     "16"
    ],
    "correct": 0
   },
   {
    "text": "Write 12/18 in its simplest form.",
    "options": [
     "3/4",
     "4/9",
     "2/3",
     "1/2"
    ],
    "correct": 2
   },
   {
    "text": "Solve 3x + 4 = 19. x = ?",
    "options": [
     "15",
     "7",
     "6",
     "5"
    ],
    "correct": 3
   },
   {
    "text": "A rectangle is 7 cm long and 4 cm wide. What is its area?",
    "options": [
     "28 cm²",
     "22 cm²",
     "11 cm²",
     "47 cm²"
    ],
    "correct": 0
   },
   {
    "text": "Write 0.6 as a fraction.",
    "options": [
     "6/100",
     "3/5",
     "1/6",
     "6/1"
    ],
    "correct": 1
   },
   {
    "text": "The angles inside a triangle add up to…",
    "options": [
     "90°",
     "180°",
     "270°",
     "360°"
    ],
    "correct": 1
   },
   {
    "text": "What is the mean of 2, 4, 6, 8 and 10?",
    "options": [
     "30",
     "5",
     "7",
     "6"
    ],
    "correct": 3
   },
   {
    "text": "Which of these is a prime number?",
    "options": [
     "9",
     "15",
     "23",
     "21"
    ],
    "correct": 2
   },
   {
    "text": "2³ = ?",
    "options": [
     "6",
     "8",
     "9",
     "5"
    ],
    "correct": 1
   }
  ]
 },
 {
  "id": "g8-english-back",
  "title": "Grade 8 English: back to school check",
  "subject": "Grade 8 · English",
  "blurb": "Conditionals, the passive, past perfect, relative pronouns and modal verbs.",
  "sort_order": 3,
  "questions": [
   {
    "text": "If it rains tomorrow, we ___ at home.",
    "options": [
     "stay",
     "will stay",
     "would stay",
     "stayed"
    ],
    "correct": 1
   },
   {
    "text": "The letter ___ yesterday.",
    "options": [
     "was sent",
     "sent",
     "is sending",
     "has send"
    ],
    "correct": 0
   },
   {
    "text": "Which word is a modal verb?",
    "options": [
     "should",
     "very",
     "quickly",
     "often"
    ],
    "correct": 0
   },
   {
    "text": "I'm looking forward ___ you.",
    "options": [
     "to see",
     "seeing",
     "to seeing",
     "see"
    ],
    "correct": 2
   },
   {
    "text": "The man ___ car was stolen called the police.",
    "options": [
     "who",
     "which",
     "whose",
     "whom"
    ],
    "correct": 2
   },
   {
    "text": "I've been waiting ___ two hours.",
    "options": [
     "since",
     "for",
     "during",
     "from"
    ],
    "correct": 1
   },
   {
    "text": "You ___ wear a uniform on Friday. It's optional.",
    "options": [
     "mustn't",
     "don't have to",
     "can't",
     "shouldn't"
    ],
    "correct": 1
   },
   {
    "text": "A word that means \"reluctant\" is…",
    "options": [
     "unwilling",
     "eager",
     "careful",
     "proud"
    ],
    "correct": 0
   },
   {
    "text": "By the time we arrived, the film ___.",
    "options": [
     "started",
     "has started",
     "had started",
     "starts"
    ],
    "correct": 2
   },
   {
    "text": "Choose the correct sentence.",
    "options": [
     "He is good in maths.",
     "He is good at maths.",
     "He is good on maths.",
     "He is good for maths."
    ],
    "correct": 1
   }
  ]
 }
]$ready$::jsonb)
  as r(id text, title text, subject text, blurb text, sort_order int, questions jsonb)
on conflict (id) do update set title = excluded.title, subject = excluded.subject, blurb = excluded.blurb,
  sort_order = excluded.sort_order, questions = excluded.questions;
-- ready-quizzes-json-end
