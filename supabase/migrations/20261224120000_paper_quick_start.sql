-- Brains Heist Paper: quicker to start.
--
-- key_only: the teacher already has a question paper, so the quiz holds only the answer key
--   (each question's choices are just the letters on the sheet). Nothing else changes: the same
--   guards on question count, choices and printed sheets apply.
-- paper_size: the paper in the teacher's printer. Answer sheets keep the same shape on both sizes.

alter table public.paper_quizzes
  add column if not exists key_only boolean not null default false;

alter table public.paper_profiles
  add column if not exists paper_size text not null default 'a4'
  constraint paper_profiles_paper_size_check check (paper_size in ('a4', 'letter'));
