import React from 'react';
import {
  ARABIC_BOOKS,
  ARABIC_BOOK_LEVELS,
  getMyArabicBookAccess,
  requestArabicBookAccess,
  signedArabicBookCovers,
  signedArabicBookUrl,
  type ArabicBookAccessStatus,
} from '../../services/arabicBooksService';
import { PRODUCT_LOGO_URL } from '../../src/lib/schoolBranding';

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
      const url = await signedArabicBookUrl(path, downloadName);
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
        <h2>سَجِّلِ الدُّخُولَ أَوَّلًا</h2>
        <p>الكتب متاحة لأصحاب الحسابات في Brains Heist بعد موافقة الإدارة.</p>
        <a className="btn" href="/">تسجيل الدخول</a>
        <p style={{ fontSize: 14 }}>بعد تسجيل الدخول ارجع إلى هذه الصفحة.</p>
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
        {ARABIC_BOOK_LEVELS.map((level) => <section key={level.id}>
          <h2 className="lvl">{level.title}</h2>
          <div className="grid">
            {ARABIC_BOOKS.map((b) => {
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
        </section>)}
        {error ? <p className="err" style={{ textAlign: 'center' }}>{error}</p> : null}
        <p style={{ textAlign: 'center', marginTop: 24 }}>صوت الدروس: امسح رمز QR في كتاب الطالب.</p>
      </> : null}
      <footer>© 2026 Brains Heist LLC · تأليف: الأستاذة أماني منصور</footer>
    </main>
  </div>;
};

export default ArabicBooksPage;
