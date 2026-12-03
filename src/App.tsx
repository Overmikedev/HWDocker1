import { useEffect, useMemo, useState } from 'react';
import { BookOpen, FileText, FileImage, FileArchive, File as FileIcon, Search, Upload, Trash2, ArrowDownUp, HardDrive, X, Download, RefreshCw } from 'lucide-react';

type LibraryFile = { id: string; originalName: string; storedName: string; mimeType: string; size: number; category: string; uploadedAt: string };
const API = '/api';
const categories = ['Усі категорії', 'Лекції', 'Конспекти', 'Презентації', 'Практичні', 'Інше'];
const formatSize = (n: number) => n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`;
const fileIcon = (type: string) => type.startsWith('image/') ? FileImage : type.includes('zip') ? FileArchive : type.includes('pdf') || type.includes('text') ? FileText : FileIcon;

export default function App() {
  const [files, setFiles] = useState<LibraryFile[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [sort, setSort] = useState<'date' | 'name'>('date');
  const [direction, setDirection] = useState<'desc' | 'asc'>('desc');
  const [selected, setSelected] = useState<LibraryFile | null>(null);
  const [uploadCategory, setUploadCategory] = useState('Лекції');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function loadFiles() {
    try { const r = await fetch(`${API}/files`); if (!r.ok) throw new Error('Не вдалося завантажити список'); setFiles(await r.json()); }
    catch { setMessage('Немає зв’язку із сервером. Перевірте backend.'); }
  }
  useEffect(() => { void loadFiles(); }, []);

  const visible = useMemo(() => files.filter(f => f.originalName.toLowerCase().includes(search.toLowerCase()) && (category === categories[0] || f.category === category)).sort((a,b) => {
    const cmp = sort === 'name' ? a.originalName.localeCompare(b.originalName, 'uk') : new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime();
    return direction === 'asc' ? cmp : -cmp;
  }), [files, search, category, sort, direction]);

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(e.target.files ?? []); if (!chosen.length) return;
    setBusy(true); setMessage('');
    try {
      for (const file of chosen) {
        const data = new FormData(); data.append('file', file); data.append('category', uploadCategory);
        const r = await fetch(`${API}/files`, { method: 'POST', body: data });
        if (!r.ok) { const body = await r.json().catch(() => ({})); throw new Error(body.error || `Помилка завантаження ${file.name}`); }
      }
      setMessage(`Завантажено файлів: ${chosen.length}`); await loadFiles();
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Помилка завантаження'); }
    finally { setBusy(false); e.target.value = ''; }
  }
  async function remove(file: LibraryFile) {
    if (!confirm(`Видалити «${file.originalName}»?`)) return;
    const r = await fetch(`${API}/files/${file.id}`, { method: 'DELETE' });
    if (r.ok) { setSelected(null); await loadFiles(); } else setMessage('Не вдалося видалити файл');
  }
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-indigo-600 p-2.5 text-white"><BookOpen size={23}/></div><div><h1 className="text-xl font-bold tracking-tight">Course Library</h1><p className="text-xs text-slate-500">Бібліотека навчальних матеріалів</p></div></div>
      <div className="hidden items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600 sm:flex"><HardDrive size={16}/>{files.length} файлів · {formatSize(totalSize)}</div>
    </div></header>
    <main className="mx-auto max-w-6xl px-5 py-8">
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="mb-1 text-sm font-medium text-indigo-600">ВАШІ МАТЕРІАЛИ</p><h2 className="text-3xl font-bold tracking-tight">Навчальна бібліотека</h2><p className="mt-2 text-slate-500">Зберігайте та впорядковуйте файли курсів в одному місці.</p></div>
        <div className="flex flex-wrap items-center gap-2"><select value={uploadCategory} onChange={e=>setUploadCategory(e.target.value)} className="control"><option>Лекції</option><option>Конспекти</option><option>Презентації</option><option>Практичні</option><option>Інше</option></select><label className={`flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 ${busy?'pointer-events-none opacity-60':''}`}><Upload size={17}/>{busy?'Завантаження…':'Додати файли'}<input type="file" multiple className="hidden" onChange={upload}/></label></div>
      </div>
      {message && <div className="mb-4 flex items-center justify-between rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">{message}<button onClick={()=>setMessage('')}><X size={16}/></button></div>}
      <section className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-[1fr_190px_190px]"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Пошук за назвою файлу…" className="control w-full pl-10"/></div><select className="control" value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select><button className="control flex items-center justify-center gap-2" onClick={()=>{setSort(sort==='date'?'name':'date');setDirection('asc');}}><ArrowDownUp size={16}/>{sort==='date'?'За датою':'За назвою'} <span className="text-slate-400">({direction==='asc'?'↑':'↓'})</span><span className="sr-only">Змінити напрямок</span></button></section>
      <div className="mb-3 flex items-center justify-between text-sm text-slate-500"><span>Показано <b className="text-slate-800">{visible.length}</b> із {files.length} файлів</span><button onClick={()=>void loadFiles()} className="flex items-center gap-1 hover:text-indigo-600"><RefreshCw size={14}/> Оновити</button></div>
      {visible.length ? <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="hidden grid-cols-[minmax(0,1fr)_140px_130px_150px_80px] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid"><span>Назва</span><span>Категорія</span><span>Розмір</span><span>Дата додавання</span><span/></div>{visible.map(file=>{const Icon=fileIcon(file.mimeType);return <div key={file.id} className="grid gap-3 border-b border-slate-100 px-4 py-4 last:border-0 hover:bg-slate-50/70 md:grid-cols-[minmax(0,1fr)_140px_130px_150px_80px] md:items-center md:gap-4 md:px-5"><button className="flex min-w-0 items-center gap-3 text-left" onClick={()=>setSelected(file)}><div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600"><Icon size={20}/></div><span className="min-w-0"><span className="block truncate font-medium text-slate-800">{file.originalName}</span><span className="text-xs text-slate-400">{file.mimeType || 'Невідомий тип'}</span></span></button><span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{file.category}</span><span className="text-sm text-slate-600">{formatSize(file.size)}</span><span className="text-sm text-slate-500">{new Date(file.uploadedAt).toLocaleDateString('uk-UA')}</span><div className="flex gap-1"><button title="Інформація" onClick={()=>setSelected(file)} className="icon-button"><FileText size={17}/></button><button title="Видалити" onClick={()=>void remove(file)} className="icon-button hover:text-red-600"><Trash2 size={17}/></button></div></div>})}</div> : <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><div className="mx-auto mb-3 w-fit rounded-full bg-slate-100 p-4 text-slate-400"><Upload size={25}/></div><h3 className="font-semibold">{files.length?'Нічого не знайдено':'Бібліотека поки порожня'}</h3><p className="mt-1 text-sm text-slate-500">{files.length?'Змініть пошуковий запит або категорію.':'Додайте перші навчальні матеріали за допомогою кнопки вище.'}</p></div>}
    </main>
    {selected && <div className="fixed inset-0 z-10 flex items-center justify-center bg-slate-950/40 p-4" onClick={()=>setSelected(null)}><section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={e=>e.stopPropagation()}><div className="mb-5 flex items-start justify-between"><div><p className="text-sm font-medium text-indigo-600">ІНФОРМАЦІЯ ПРО ФАЙЛ</p><h3 className="mt-1 break-all text-lg font-bold">{selected.originalName}</h3></div><button className="icon-button" onClick={()=>setSelected(null)}><X size={18}/></button></div><dl className="space-y-3 text-sm"><div className="flex justify-between gap-4"><dt className="text-slate-500">Категорія</dt><dd className="font-medium">{selected.category}</dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">Розмір</dt><dd className="font-medium">{formatSize(selected.size)}</dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">Тип MIME</dt><dd className="max-w-[60%] break-all text-right font-medium">{selected.mimeType}</dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">Додано</dt><dd className="font-medium">{new Date(selected.uploadedAt).toLocaleString('uk-UA')}</dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">ID</dt><dd className="max-w-[60%] break-all text-right font-mono text-xs">{selected.id}</dd></div></dl><div className="mt-6 flex gap-2"><a className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700" href={`${API}/files/${selected.id}/download`}><Download size={16}/> Завантажити</a><button onClick={()=>void remove(selected)} className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"><Trash2 size={16}/></button></div></section></div>}
    <footer className="border-t border-slate-200 py-5 text-center text-xs text-slate-400">Course Library · Дані зберігаються у постійних Docker Volumes</footer>
  </div>;
}
