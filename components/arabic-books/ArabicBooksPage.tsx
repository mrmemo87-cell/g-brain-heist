import React from 'react';
import {
  ARABIC_BOOKS,
  ARABIC_KIDS_GRAMMAR,
  ARABIC_KIDS_GRAMMAR_LEVELS,
  ARABIC_BOOK_LEVELS,
  ARABIC_L3_BOOKS,
  ARABIC_L4_BOOKS,
  ARABIC_L5_BOOKS,
  ARABIC_KG_BOOKS,
  ARABIC_ADULT_BOOKS,
  ARABIC_GRAMMAR_BOOKS,
  arabicLessonStars,
  arabicLessonUrl,
  signInForArabicBooks,
  signUpForArabicBooks,
  getMyArabicBookAccess,
  requestArabicBookAccess,
  signedArabicBookCovers,
  signedArabicBookUrl,
  type ArabicBookAccessStatus,
} from '../../services/arabicBooksService';
import { PRODUCT_LOGO_URL } from '../../src/lib/schoolBranding';
import { MIMO_LESSONS } from '../../services/arabicBooksLessons';

const CSS = `
.abk{min-height:100vh;background:#fff8ec;color:#12305f;font-family:'Noto Naskh Arabic','Segoe UI',system-ui,sans-serif;direction:rtl}
.abk header{background:#1E6FD9;color:#fff;padding:22px 16px 26px;text-align:center;border-radius:0 0 28px 28px}
.abk header img{width:52px;height:52px;border-radius:14px;background:#fff;padding:4px}
.abk header h1{margin:8px 0 2px;font-size:30px;line-height:1.5}.abk header p{margin:0;opacity:.9;font-size:16px}
.abk main{max-width:980px;margin:0 auto;padding:20px 14px 50px}
.abk .box{background:#fff;border:2.5px solid #d5e1fb;border-radius:22px;padding:22px;text-align:center;max-width:560px;margin:24px auto}
.abk .box h2{margin:0 0 8px;font-size:24px}.abk .box p{margin:6px 0;font-size:17px;line-height:1.9;color:#40516b}
.abk textarea{width:100%;box-sizing:border-box;border:2px solid #d5e1fb;border-radius:14px;padding:10px;font:inherit;font-size:16px;margin-top:10px;direction:rtl}
.abk .btn{display:inline-block;border:0;border-radius:999px;background:#1E6FD9;color:#fff;font:inherit;font-size:17px;font-weight:700;padding:10px 26px;margin-top:14px;cursor:pointer;text-decoration:none}
.abk .in{display:block;width:100%;box-sizing:border-box;border:2px solid #d5e1fb;border-radius:14px;padding:10px 12px;font:inherit;font-size:16px;margin-top:10px}
.abk .tabs{display:flex;gap:6px;background:#eef3fb;border-radius:999px;padding:4px;margin-bottom:8px}
.abk .tabs button{flex:1;border:0;border-radius:999px;background:transparent;font:inherit;font-weight:700;font-size:16px;padding:6px;cursor:pointer;color:#12305f}
.abk .tabs button.on{background:#1E6FD9;color:#fff}
.abk .btn:disabled{opacity:.6}.abk .btn.alt{background:#fff;color:#1E6FD9;border:2px solid #1E6FD9}
.abk .lvl{margin:26px 0 10px;font-size:24px;display:flex;align-items:center;gap:10px}.abk .lvl::after{content:"";flex:1;border-top:2px dashed #e2d3b5}
.abk .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px}
.abk .bk{background:#fff;border-radius:18px;overflow:hidden;border:2px solid #e6eef6;display:flex;flex-direction:column}
.abk .bk .cv{aspect-ratio:210/297;background:#eef3fb;display:grid;place-items:center;font-size:40px}
.abk .bk .cv img{width:100%;height:100%;object-fit:cover;display:block}
.abk .bk .t{padding:8px 10px 0;font-size:18px;font-weight:700;border-top:5px solid var(--c)}
.abk .bk .acts{display:flex;gap:6px;padding:8px 10px 12px}
.abk .bk .acts button{flex:1;border:0;border-radius:12px;font:inherit;font-size:15px;font-weight:700;padding:7px 4px;cursor:pointer;background:var(--c);color:#fff}
.abk .bk .acts button.o{background:#fff;color:var(--c);border:2px solid var(--c)}
.abk .err{color:#b42318;font-size:15px;margin-top:8px}
.abk .games{margin-top:16px;background:#12305f;border-radius:20px;padding:14px 14px 16px;color:#fff}
.abk .games h3{margin:0 0 8px;font-size:20px}.abk .games p{margin:0 0 10px;font-size:14px;opacity:.85}
.abk .gch{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.abk .gc{background:#ffffff14;border-radius:14px;padding:8px}.abk .gc b{display:block;font-size:15px;margin:0 4px 6px}
.abk .gl{display:flex;align-items:center;gap:8px;width:100%;border:0;border-radius:10px;background:#fff;color:#12305f;font:inherit;font-size:14px;padding:5px 8px;margin-top:5px;cursor:pointer;text-align:right}
.abk .gl i{font-style:normal;min-width:30px;height:30px;border-radius:8px;background:#1E6FD9;color:#fff;display:grid;place-items:center;font-weight:700;font-size:15px}
.abk .gl span{flex:1}.abk .gl small{color:#c47a1a;font-size:12px;white-space:nowrap}
.abk .player{position:fixed;inset:0;z-index:50;background:#0b1630;display:flex;flex-direction:column}
.abk .player iframe{flex:1;border:0;width:100%}
.abk .player .close{position:absolute;top:8px;left:8px;z-index:2;border:0;border-radius:999px;background:#fff;color:#12305f;font:inherit;font-weight:700;padding:4px 14px;cursor:pointer}
.abk footer{text-align:center;font-size:13px;color:#7a8799;margin-top:30px;font-family:system-ui}
`;

type View = 'loading' | 'signed-out' | 'error' | ArabicBookAccessStatus;

const ArabicBooksPage: React.FC = () => {
  const [view, setView] = React.useState<View>('loading');
  const [reviewNote, setReviewNote] = React.useState<string | null>(null);
  const [note, setNote] = React.useState('');
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [covers, setCovers] = React.useState<Record<string, string>>({});
  const [player, setPlayer] = React.useState<string | null>(null);
  const [authMode, setAuthMode] = React.useState<'signup' | 'login'>('signup');
  const [form, setForm] = React.useState({ name: '', email: '', password: '' });
  const [sent, setSent] = React.useState(false);

  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy('auth'); setError(null);
    try {
      if (authMode === 'signup') {
        if (form.password.length < 8) throw new Error('كلمة المرور ٨ أحرف على الأقل.');
        const r = await signUpForArabicBooks(form.name, form.email, form.password);
        if (r === 'confirm-email') { setSent(true); return; }
      } else {
        await signInForArabicBooks(form.email, form.password);
      }
      if (form.name) setNote((n) => n || form.name);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'حدث خطأ.'); }
    finally { setBusy(null); }
  };
  const [starTick, setStarTick] = React.useState(0);

  React.useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { arabi?: string } | null;
      if (d?.arabi === 'home') { setPlayer((u) => { if (u) URL.revokeObjectURL(u); return null; }); setStarTick((t) => t + 1); }
      if (d?.arabi === 'stars') setStarTick((t) => t + 1);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const play = async (level: 'l1' | 'l2' | 'l3' | 'l4' | 'l5', c: number, n: number) => {
    const key = `${level}-${c}-${n}`; setBusy(key); setError(null);
    try { setPlayer(await arabicLessonUrl(level, c, n)); }
    catch (e) { setError(e instanceof Error ? e.message : 'تعذّر فتح الدرس.'); }
    finally { setBusy(null); }
  };
  const closePlayer = () => { setPlayer((u) => { if (u) URL.revokeObjectURL(u); return null; }); setStarTick((t) => t + 1); };

  const load = React.useCallback(async () => {
    setError(null);
    try {
      const r = await getMyArabicBookAccess();
      setReviewNote(r.reviewNote);
      setView(r.status);
      if (r.status === 'approved') setCovers(await signedArabicBookCovers());
    } catch (e) {
      if (e instanceof Error && e.message === 'signed-out') setView('signed-out');
      else { setError(e instanceof Error ? e.message : 'تعذّر التحميل.'); setView('error'); }
    }
  }, []);

  React.useEffect(() => { void load(); }, [load]);

  const ask = async () => {
    setBusy('request'); setError(null);
    try { setView(await requestArabicBookAccess(note.trim())); }
    catch (e) { setError(e instanceof Error ? e.message : 'تعذّر إرسال الطلب.'); }
    finally { setBusy(null); }
  };

  const open = async (path: string, downloadName?: string) => {
    setBusy(path + (downloadName ? ':d' : '')); setError(null);
    const w = downloadName ? null : window.open('', '_blank');
    try {
      // phones and tablets get the light image-per-page copy (vector pages crash mobile viewers on zoom); downloads stay print quality
      const mobile = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent));
      const viewPath = !downloadName && mobile && path.endsWith('.pdf') ? path.replace(/\.pdf$/, '-m.pdf') : path;
      let url: string;
      try { url = await signedArabicBookUrl(viewPath, downloadName); }
      catch (e) { if (viewPath === path) throw e; url = await signedArabicBookUrl(path, downloadName); }
      if (w) w.location.href = url; else window.location.href = url;
    } catch (e) {
      w?.close();
      setError(e instanceof Error ? e.message : 'تعذّر فتح الملف.');
    } finally { setBusy(null); }
  };

  return <div className="abk">
    <style>{CSS}</style>
    <header>
      <img src={PRODUCT_LOGO_URL} alt="" />
      <h1>الْعَرَبِيَّةُ لِلْأَطْفَالِ</h1>
      <p>مَكْتَبَةُ الْكُتُبِ · Brains Heist</p>
    </header>
    <main>
      {view === 'loading' ? <div className="box"><p>جَارٍ التَّحْمِيلُ…</p></div> : null}
      {view === 'error' ? <div className="box"><h2>حَدَثَ خَطَأٌ</h2><p className="err">{error}</p><button className="btn" onClick={() => void load()}>حاول مرة أخرى</button></div> : null}
      {view === 'signed-out' ? <div className="box">
        {sent ? <>
          <h2>تَحَقَّقْ مِنْ بَرِيدِكَ 📩</h2>
          <p>أرسلنا رسالة إلى <b dir="ltr">{form.email}</b>. اضغط الرابط فيها لتأكيد حسابك، ثم ارجع إلى هذه الصفحة وسجّل الدخول.</p>
          <button className="btn alt" onClick={() => { setSent(false); setAuthMode('login'); }}>سجّل الدخول</button>
        </> : <form onSubmit={(e) => void submitAuth(e)}>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={authMode === 'signup'} className={authMode === 'signup' ? 'on' : ''} onClick={() => { setAuthMode('signup'); setError(null); }}>حساب جديد</button>
            <button type="button" role="tab" aria-selected={authMode === 'login'} className={authMode === 'login' ? 'on' : ''} onClick={() => { setAuthMode('login'); setError(null); }}>لديّ حساب</button>
          </div>
          <p>{authMode === 'signup' ? 'أنشئ حسابًا مجانيًا، ثم اطلب الوصول إلى الكتب. لا تحتاج إلى مدرسة مسجّلة في Brains Heist.' : 'سجّل الدخول بحسابك في Brains Heist.'}</p>
          {authMode === 'signup' ? <input className="in" required autoComplete="name" placeholder="الاسم الكامل" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /> : null}
          <input className="in" required type="email" dir="ltr" autoComplete="email" placeholder="email@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className="in" required type="password" dir="ltr" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} placeholder={authMode === 'signup' ? 'كلمة مرور (٨ أحرف على الأقل)' : 'كلمة المرور'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <button className="btn" type="submit" disabled={busy === 'auth'}>{busy === 'auth' ? '…' : authMode === 'signup' ? 'أنشئ الحساب' : 'تسجيل الدخول'}</button>
          {error ? <p className="err">{error}</p> : null}
          {authMode === 'login' ? <p style={{ fontSize: 14 }}>نسيت كلمة المرور؟ <a href="/">أعد تعيينها من صفحة الدخول</a></p> : null}
        </form>}
      </div> : null}
      {view === 'none' || view === 'rejected' ? <div className="box">
        <h2>{view === 'none' ? 'اُطْلُبِ الْوُصُولَ إِلَى الْكُتُبِ' : 'لَمْ تَتِمَّ الْمُوَافَقَةُ عَلَى طَلَبِكَ'}</h2>
        {view === 'rejected' && reviewNote ? <p>{reviewNote}</p> : null}
        <p>كتب «العربية للأطفال» للمستويين الأول والثاني: كتاب الطالب، والتدريبات، والمعلّم، وكرّاسة الخطّ، وكتيّب القراءة.</p>
        <p>اكتب من أنت وأين تُدرِّس، وسيراجع المسؤول طلبك.</p>
        <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثال: معلّمة لغة عربية في مدرسة …" />
        <button className="btn" disabled={busy === 'request'} onClick={() => void ask()}>{busy === 'request' ? 'جَارٍ الْإِرْسَالُ…' : view === 'none' ? 'أرسل الطلب' : 'أعد إرسال الطلب'}</button>
        {error ? <p className="err">{error}</p> : null}
      </div> : null}
      {view === 'pending' ? <div className="box">
        <h2>طَلَبُكَ قَيْدَ الْمُرَاجَعَةِ ⏳</h2>
        <p>وصلنا طلبك. ستظهر الكتب هنا بعد موافقة المسؤول.</p>
        <button className="btn alt" onClick={() => void load()}>تحقّق مرة أخرى</button>
      </div> : null}
      {view === 'approved' ? <>
        <section>
          <h2 className="lvl">المستوى التمهيدي (٥–٦ سنوات)</h2>
          <div className="grid">
            {ARABIC_KG_BOOKS.map((b) => {
              const path = `kg/${b.kind}.pdf`;
              const fname = `العربية-للأطفال-التمهيدي-${b.title.replace(/\s+/g, '-')}.pdf`;
              return <article key={path} className="bk" style={{ ['--c' as string]: b.color } as React.CSSProperties}>
                <div className="cv">{covers[`kg/${b.kind}-cover.jpg`] ? <img src={covers[`kg/${b.kind}-cover.jpg`]} alt={b.title} loading="lazy" /> : '📘'}</div>
                <div className="t">{b.title}</div>
                <div className="acts">
                  <button disabled={busy === path} onClick={() => void open(path)}>{busy === path ? '…' : 'افتح'}</button>
                  <button className="o" disabled={busy === path + ':d'} onClick={() => void open(path, fname)}>{busy === path + ':d' ? '…' : 'تنزيل'}</button>
                </div>
              </article>;
            })}
          </div>
          <p style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '12px 0 0' }}>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none' }} href="/arabic-kids/kg/index.html" target="_blank" rel="noreferrer">🎮 ألعاب وأناشيد الوحدات الثماني</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#F2A91C' }} href="/arabic-kids/kg/test.html" target="_blank" rel="noreferrer">🧭 اختبار تحديد المستوى</a>
          </p>
        </section>
        {ARABIC_BOOK_LEVELS.map((level) => <section key={level.id}>
          <h2 className="lvl">{level.title}</h2>
          <div className="grid">
            {[...ARABIC_BOOKS, ...(ARABIC_KIDS_GRAMMAR_LEVELS.includes(level.id) ? [ARABIC_KIDS_GRAMMAR] : [])].map((b) => {
              const path = `${level.id}/${b.kind}.pdf`;
              const fname = `العربية-للأطفال-${b.title.replace(/\s+/g, '-')}-${level.title.replace(/\s+/g, '-')}.pdf`;
              return <article key={path} className="bk" style={{ ['--c' as string]: b.color } as React.CSSProperties}>
                <div className="cv">{covers[`${level.id}/${b.kind}-cover.jpg`] ? <img src={covers[`${level.id}/${b.kind}-cover.jpg`]} alt={b.title} loading="lazy" /> : '📘'}</div>
                <div className="t">{b.title}</div>
                <div className="acts">
                  <button disabled={busy === path} onClick={() => void open(path)}>{busy === path ? '…' : 'افتح'}</button>
                  <button className="o" disabled={busy === path + ':d'} onClick={() => void open(path, fname)}>{busy === path + ':d' ? '…' : 'تنزيل'}</button>
                </div>
              </article>;
            })}
          </div>
          <div className="games" data-tick={starTick}>
            <h3>🎮 رِحْلَةُ مِيمُو · {level.title}</h3>
            <p>لعبة تفاعلية لكل درس: ست محطات مع الصوت. تُحفظ النجوم على هذا الجهاز.</p>
            <div className="gch">
              {MIMO_LESSONS[level.id].map((ch, ci) => <div className="gc" key={ci}>
                <b>{ci + 1}. {ch.title}</b>
                {ch.lessons.map((ls, li) => {
                  const s = arabicLessonStars(level.id, ci + 1, li + 1); const key = `${level.id}-${ci + 1}-${li + 1}`;
                  return <button key={li} className="gl" disabled={busy === key} onClick={() => void play(level.id, ci + 1, li + 1)}>
                    <i>{ls.tag.length <= 2 ? ls.tag : li + 1}</i><span>{busy === key ? '…' : ls.title}</span><small>{s ? `⭐ ${s}/18` : ''}</small>
                  </button>;
                })}
              </div>)}
            </div>
          </div>
        </section>)}
        <section>
          <h2 className="lvl">المستوى الثالث</h2>
          <div className="grid">
            {ARABIC_L3_BOOKS.map((b) => {
              const path = `l3/${b.kind}.pdf`;
              const fname = `العربية-للأطفال-${b.title.replace(/\s+/g, '-')}-المستوى-الثالث.pdf`;
              return <article key={path} className="bk" style={{ ['--c' as string]: b.color } as React.CSSProperties}>
                <div className="cv">{covers[`l3/${b.kind}-cover.jpg`] ? <img src={covers[`l3/${b.kind}-cover.jpg`]} alt={b.title} loading="lazy" /> : '📘'}</div>
                <div className="t">{b.title}</div>
                <div className="acts">
                  <button disabled={busy === path} onClick={() => void open(path)}>{busy === path ? '…' : 'افتح'}</button>
                  <button className="o" disabled={busy === path + ':d'} onClick={() => void open(path, fname)}>{busy === path + ':d' ? '…' : 'تنزيل'}</button>
                </div>
              </article>;
            })}
          </div>
          <div className="games" data-tick={starTick}>
            <h3>🎮 رِحْلَةُ مِيمُو · المستوى الثالث</h3>
            <p>لعبة تفاعلية لكل درس: ست محطات مع الصوت. تُحفظ النجوم على هذا الجهاز.</p>
            <div className="gch">
              {MIMO_LESSONS.l3.map((ch, ci) => <div className="gc" key={ci}>
                <b>{ci + 1}. {ch.title}</b>
                {ch.lessons.map((ls, li) => {
                  const s = arabicLessonStars('l3', ci + 1, li + 1); const key = `l3-${ci + 1}-${li + 1}`;
                  return <button key={li} className="gl" disabled={busy === key} onClick={() => void play('l3', ci + 1, li + 1)}>
                    <i>{ls.tag.length <= 2 ? ls.tag : li + 1}</i><span>{busy === key ? '…' : ls.title}</span><small>{s ? `⭐ ${s}/18` : ''}</small>
                  </button>;
                })}
              </div>)}
            </div>
          </div>
          <p style={{ margin: '12px 0 4px' }}>صفحات الصوت لكل فصل (نفسها التي تفتحها رموز QR في كتاب الطالب):</p>
          <p style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '6px 0 0' }}>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l3/c1/1.html" target="_blank" rel="noreferrer">🎧 1. هِوَايَاتِي</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l3/c2/1.html" target="_blank" rel="noreferrer">🎧 2. أَصْدِقَائِي</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l3/c3/1.html" target="_blank" rel="noreferrer">🎧 3. أَشْتَرِي وَأَبِيعُ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l3/c4/1.html" target="_blank" rel="noreferrer">🎧 4. أُسَاعِدُ فِي الْبَيْتِ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l3/c5/1.html" target="_blank" rel="noreferrer">🎧 5. مُنَاسَبَاتٌ سَعِيدَةٌ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l3/c6/1.html" target="_blank" rel="noreferrer">🎧 6. رِحْلَةُ التَّخْيِيمِ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l3/c7/1.html" target="_blank" rel="noreferrer">🎧 7. مَسْرَحِيَّتُنَا</a>
          </p>
        </section>
        <section>
          <h2 className="lvl">المستوى الرابع</h2>
          <div className="grid">
            {ARABIC_L4_BOOKS.map((b) => {
              const path = `l4/${b.kind}.pdf`;
              const fname = `العربية-للأطفال-${b.title.replace(/\s+/g, '-')}-المستوى-الرابع.pdf`;
              return <article key={path} className="bk" style={{ ['--c' as string]: b.color } as React.CSSProperties}>
                <div className="cv">{covers[`l4/${b.kind}-cover.jpg`] ? <img src={covers[`l4/${b.kind}-cover.jpg`]} alt={b.title} loading="lazy" /> : '📘'}</div>
                <div className="t">{b.title}</div>
                <div className="acts">
                  <button disabled={busy === path} onClick={() => void open(path)}>{busy === path ? '…' : 'افتح'}</button>
                  <button className="o" disabled={busy === path + ':d'} onClick={() => void open(path, fname)}>{busy === path + ':d' ? '…' : 'تنزيل'}</button>
                </div>
              </article>;
            })}
          </div>
          <div className="games" data-tick={starTick}>
            <h3>🎮 رِحْلَةُ مِيمُو · المستوى الرابع</h3>
            <p>لعبة تفاعلية لكل درس: ست محطات مع الصوت. تُحفظ النجوم على هذا الجهاز.</p>
            <div className="gch">
              {MIMO_LESSONS.l4.map((ch, ci) => <div className="gc" key={ci}>
                <b>{ci + 1}. {ch.title}</b>
                {ch.lessons.map((ls, li) => {
                  const s = arabicLessonStars('l4', ci + 1, li + 1); const key = `l4-${ci + 1}-${li + 1}`;
                  return <button key={li} className="gl" disabled={busy === key} onClick={() => void play('l4', ci + 1, li + 1)}>
                    <i>{ls.tag.length <= 2 ? ls.tag : li + 1}</i><span>{busy === key ? '…' : ls.title}</span><small>{s ? `⭐ ${s}/18` : ''}</small>
                  </button>;
                })}
              </div>)}
            </div>
          </div>
          <p style={{ margin: '12px 0 4px' }}>صفحات الصوت لكل فصل (نفسها التي تفتحها رموز QR في كتاب الطالب):</p>
          <p style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '6px 0 0' }}>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l4/c1/1.html" target="_blank" rel="noreferrer">🎧 1. عَائِلَتِي الْكَبِيرَةُ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l4/c2/1.html" target="_blank" rel="noreferrer">🎧 2. حَوَاسِّي الْخَمْسُ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l4/c3/1.html" target="_blank" rel="noreferrer">🎧 3. عَالَمُ الْحَيَوَانِ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l4/c4/1.html" target="_blank" rel="noreferrer">🎧 4. نَحْمِي بِيئَتَنَا</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l4/c5/1.html" target="_blank" rel="noreferrer">🎧 5. اِخْتِرَاعَاتٌ عَجِيبَةٌ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l4/c6/1.html" target="_blank" rel="noreferrer">🎧 6. رِحْلَةٌ فِي الْوَطَنِ الْعَرَبِيِّ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l4/c7/1.html" target="_blank" rel="noreferrer">🎧 7. صَحِيفَةُ الصَّفِّ</a>
          </p>
        </section>
        <section>
          <h2 className="lvl">المستوى الخامس</h2>
          <div className="grid">
            {ARABIC_L5_BOOKS.map((b) => {
              const path = `l5/${b.kind}.pdf`;
              const fname = `العربية-للأطفال-${b.title.replace(/\s+/g, '-')}-المستوى-الخامس.pdf`;
              return <article key={path} className="bk" style={{ ['--c' as string]: b.color } as React.CSSProperties}>
                <div className="cv">{covers[`l5/${b.kind}-cover.jpg`] ? <img src={covers[`l5/${b.kind}-cover.jpg`]} alt={b.title} loading="lazy" /> : '📘'}</div>
                <div className="t">{b.title}</div>
                <div className="acts">
                  <button disabled={busy === path} onClick={() => void open(path)}>{busy === path ? '…' : 'افتح'}</button>
                  <button className="o" disabled={busy === path + ':d'} onClick={() => void open(path, fname)}>{busy === path + ':d' ? '…' : 'تنزيل'}</button>
                </div>
              </article>;
            })}
          </div>
          <div className="games" data-tick={starTick}>
            <h3>🎮 رِحْلَةُ مِيمُو · المستوى الخامس</h3>
            <p>لعبة تفاعلية لكل درس: ست محطات مع الصوت. تُحفظ النجوم على هذا الجهاز.</p>
            <div className="gch">
              {MIMO_LESSONS.l5.map((ch, ci) => <div className="gc" key={ci}>
                <b>{ci + 1}. {ch.title}</b>
                {ch.lessons.map((ls, li) => {
                  const s = arabicLessonStars('l5', ci + 1, li + 1); const key = `l5-${ci + 1}-${li + 1}`;
                  return <button key={li} className="gl" disabled={busy === key} onClick={() => void play('l5', ci + 1, li + 1)}>
                    <i>{ls.tag.length <= 2 ? ls.tag : li + 1}</i><span>{busy === key ? '…' : ls.title}</span><small>{s ? `⭐ ${s}/18` : ''}</small>
                  </button>;
                })}
              </div>)}
            </div>
          </div>
          <p style={{ margin: '12px 0 4px' }}>صفحات الصوت لكل فصل (نفسها التي تفتحها رموز QR في كتاب الطالب):</p>
          <p style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '6px 0 0' }}>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l5/c1/1.html" target="_blank" rel="noreferrer">🎧 1. فِي الصَّفِّ الْخَامِسِ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l5/c2/1.html" target="_blank" rel="noreferrer">🎧 2. صِحَّتِي أَوَّلًا</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l5/c3/1.html" target="_blank" rel="noreferrer">🎧 3. الطَّقْسُ وَالْفُصُولُ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l5/c4/1.html" target="_blank" rel="noreferrer">🎧 4. الْمِهَنُ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l5/c5/1.html" target="_blank" rel="noreferrer">🎧 5. حِكَايَاتٌ مِنَ التُّرَاثِ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l5/c6/1.html" target="_blank" rel="noreferrer">🎧 6. عَالَمُ الْبِحَارِ</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#1E6FD9' }} href="/arabic-kids/l5/c7/1.html" target="_blank" rel="noreferrer">🎧 7. رِحْلَةٌ إِلَى الْفَضَاءِ</a>
          </p>
        </section>
        <section>
          <h2 className="lvl">العربية للكبار · المستوى الأول (الوحدات ١ – ٨)</h2>
          <div className="grid">
            {ARABIC_ADULT_BOOKS.map((b) => {
              const path = `ad/${b.kind}.pdf`;
              const fname = `العربية-للكبار-المستوى-الأول-${b.title.replace(/\s+/g, '-')}.pdf`;
              return <article key={path} className="bk" style={{ ['--c' as string]: b.color } as React.CSSProperties}>
                <div className="cv">{covers[`ad/${b.kind}-cover.jpg`] ? <img src={covers[`ad/${b.kind}-cover.jpg`]} alt={b.title} loading="lazy" /> : '📘'}</div>
                <div className="t">{b.title}</div>
                <div className="acts">
                  <button disabled={busy === path} onClick={() => void open(path)}>{busy === path ? '…' : 'افتح'}</button>
                  <button className="o" disabled={busy === path + ':d'} onClick={() => void open(path, fname)}>{busy === path + ':d' ? '…' : 'تنزيل'}</button>
                </div>
              </article>;
            })}
          </div>
          <p style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '12px 0 0' }}>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#3F51B5' }} href="/arabic-adults/l1/u1/" target="_blank" rel="noreferrer">🎧 الوحدة الأولى التفاعلية</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#3F51B5' }} href="/arabic-adults/l1/u2/" target="_blank" rel="noreferrer">🎧 الوحدة الثانية التفاعلية</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#3F51B5' }} href="/arabic-adults/l1/u3/" target="_blank" rel="noreferrer">🎧 الوحدة الثالثة التفاعلية</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#3F51B5' }} href="/arabic-adults/l1/u4/" target="_blank" rel="noreferrer">🎧 الوحدة الرابعة التفاعلية</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#3F51B5' }} href="/arabic-adults/l1/u5/" target="_blank" rel="noreferrer">🎧 الوحدة الخامسة التفاعلية</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#3F51B5' }} href="/arabic-adults/l1/u6/" target="_blank" rel="noreferrer">🎧 الوحدة السادسة التفاعلية</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#3F51B5' }} href="/arabic-adults/l1/u7/" target="_blank" rel="noreferrer">🎧 الوحدة السابعة التفاعلية</a>
            <a className="btn" style={{ marginTop: 0, textDecoration: 'none', background: '#3F51B5' }} href="/arabic-adults/l1/u8/" target="_blank" rel="noreferrer">🎧 الوحدة الثامنة التفاعلية</a>
          </p>
        </section>
        <section>
          <h2 className="lvl">قواعد العربية للكبار · مرجع شامل للمبتدئين</h2>
          <div className="grid">
            {ARABIC_GRAMMAR_BOOKS.map((b) => {
              const path = `ad/${b.kind}.pdf`;
              return <article key={path} className="bk" style={{ ['--c' as string]: b.color } as React.CSSProperties}>
                <div className="cv">{covers[`ad/${b.kind}-cover.jpg`] ? <img src={covers[`ad/${b.kind}-cover.jpg`]} alt={b.title} loading="lazy" /> : '📘'}</div>
                <div className="t">{b.title}</div>
                <div className="acts">
                  <button disabled={busy === path} onClick={() => void open(path)}>{busy === path ? '…' : 'افتح'}</button>
                  <button className="o" disabled={busy === path + ':d'} onClick={() => void open(path, b.file)}>{busy === path + ':d' ? '…' : 'تنزيل'}</button>
                </div>
              </article>;
            })}
          </div>
        </section>
        {error ? <p className="err" style={{ textAlign: 'center' }}>{error}</p> : null}
        <p style={{ textAlign: 'center', marginTop: 24 }}>صوت الدروس: امسح رمز QR في كتاب الطالب.</p>
      </> : null}
      {player ? <div className="player"><button className="close" onClick={closePlayer}>✕ إغلاق</button><iframe name="arabi-lesson" title="رحلة ميمو" src={player} allow="autoplay; fullscreen" allowFullScreen /></div> : null}
      <footer>© 2026 Brains Heist LLC · تأليف: الأستاذة أماني منصور</footer>
    </main>
  </div>;
};

export default ArabicBooksPage;
