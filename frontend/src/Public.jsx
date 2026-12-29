import { useState } from 'react';
import { Star, PenLine, Search, CircleCheck } from 'lucide-react';
import { api, CATS } from './api.js';

const empty = { name: '', phone: '', email: '', category: '', rating: 0, subject: '', message: '', is_anonymous: false };

export default function Public() {
  const [f, setF] = useState(empty), [busy, setBusy] = useState(false), [error, setError] = useState(''), [ref, setRef] = useState('');
  const set = (k, v) => setF({ ...f, [k]: v });
  const field = (k, label, max, type = 'text') => (
    <label className="block text-sm">{label}
      <input className="input mt-1" type={type} required maxLength={max} value={f[k]} onChange={e => set(k, e.target.value)} />
    </label>);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { setRef((await api('/feedback', 'POST', f)).reference_id); setF(empty); }
    catch (x) { setError(x.message); }
    setBusy(false);
  }
  return (<>
    <header className="bg-[#221640] text-white px-6 pb-20 pt-6">
      <div className="max-w-5xl mx-auto">
        <b className="text-xl">FeedbackHub</b>
        <h1 className="text-4xl md:text-6xl font-bold mt-16 max-w-3xl leading-tight">Tell us what happened. We’ll follow it through.</h1>
        <p className="mt-5 text-violet-200 max-w-xl">Complaints, ideas and praise go straight to our team. No account needed.</p>
        <a href="#form" className="btn mt-8">Submit feedback</a>
      </div>
    </header>
    <main className="max-w-5xl mx-auto px-6">
      <h2 className="text-2xl font-bold mt-14 mb-5">How it works</h2>
      <div className="grid md:grid-cols-3 gap-4">
        {[[PenLine, 'Write it', 'Pick a category, rate us and describe it.'], [Search, 'We review it', 'Our team reads it and tracks complaints.'], [CircleCheck, 'Keep your ID', 'Quote your reference ID when you contact us.']].map(([Icon, t, d]) =>
          <div key={t} className="card"><Icon className="text-violet-600" /><h3 className="font-semibold mt-3">{t}</h3><p className="text-sm text-slate-600 mt-1">{d}</p></div>)}
      </div>
      <h2 className="text-2xl font-bold mt-14 mb-4">Categories</h2>
      <div className="flex flex-wrap gap-3">{CATS.map(c => <a key={c} href="#form" onClick={() => set('category', c)} className="card !py-3 hover:border-violet-500">{c}</a>)}</div>
      <section id="form" className="card my-14 max-w-2xl mx-auto">
        {ref ? <div role="status" className="text-center py-10"><CircleCheck className="mx-auto text-emerald-600" size={52} />
          <h2 className="text-2xl font-bold mt-4">Feedback submitted</h2><p className="mt-2">Reference ID: <b>{ref}</b></p>
          <button className="btn mt-6" onClick={() => setRef('')}>Submit another</button></div>
        : <form onSubmit={submit} className="space-y-4">
          <h2 className="text-2xl font-bold">Your feedback</h2>
          <label className="flex gap-2"><input type="checkbox" checked={f.is_anonymous} onChange={e => set('is_anonymous', e.target.checked)} />Send anonymously</label>
          {!f.is_anonymous && <div className="grid md:grid-cols-2 gap-4">{field('name', 'Full name', 100)}{field('phone', 'Phone number', 20, 'tel')}<div className="md:col-span-2">{field('email', 'Email address', 190, 'email')}</div></div>}
          <select className="input" aria-label="Category" required value={f.category} onChange={e => set('category', e.target.value)}>
            <option value="">Choose a category</option>{CATS.map(c => <option key={c}>{c}</option>)}</select>
          <div className="flex gap-1">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={`${n} stars`} onClick={() => set('rating', n)}>
            <Star size={32} className={n <= f.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} /></button>)}</div>
          {field('subject', 'Subject', 150)}
          <label className="block text-sm">Message<textarea className="input mt-1" rows="5" required minLength={10} maxLength={2000} value={f.message} onChange={e => set('message', e.target.value)} /><span className="text-slate-500">{f.message.length}/2000</span></label>
          {error && <p role="alert" className="text-red-600">{error}</p>}
          <button className="btn w-full" disabled={busy}>{busy ? 'Submitting…' : 'Submit feedback'}</button>
        </form>}
      </section>
    </main>
    <footer className="bg-[#221640] text-violet-200 text-center p-8">FeedbackHub, smart feedback and complaint management</footer>
  </>);
}
