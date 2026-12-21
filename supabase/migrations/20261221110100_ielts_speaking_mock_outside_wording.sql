-- Diagnostic Bible 2.10.0 section 10.12: a learner without a school has no teacher or school team, so the recording
-- agreement they see says who really listens. Wordings are append-only; school learners keep mock-recording-v1.
insert into private.ielts_speaking_consent_wordings(version,kind,body,sha256)
select v,'recording',b,encode(sha256(convert_to(b,'UTF8')),'hex') from (values
 ('mock-recording-outside-v1',
  'We will record your answers. A computer service writes down what you say, and a Brains Heist IELTS teacher listens to your answers and checks them. Your recordings are private: only you and the Brains Heist team can open them.')
) x(v,b) on conflict (version) do nothing;

do $$
declare d text := pg_get_functiondef('public.rpc_ielts_speaking_mock_home()'::regprocedure);
  old_text constant text := 'where w.version=''mock-recording-v1''';
begin
  if position('mock-recording-outside-v1' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, old_text, ''))) / length(old_text) <> 1 then raise exception 'speaking_mock_home_changed'; end if;
  execute replace(d, old_text, 'where w.version=case when sch is null then ''mock-recording-outside-v1'' else ''mock-recording-v1'' end');
end $$;
