import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const UPLOAD_DIR = process.env.UPLOAD_DIR || '/app/uploads';
const DATA_DIR = process.env.DATA_DIR || '/app/data';
const DB_FILE = path.join(DATA_DIR, 'files.json');
await fs.mkdir(UPLOAD_DIR, { recursive: true });
await fs.mkdir(DATA_DIR, { recursive: true });
try { await fs.access(DB_FILE); } catch { await fs.writeFile(DB_FILE, '[]'); }
app.use(cors());
app.use(express.json());

async function readDb() { try { return JSON.parse(await fs.readFile(DB_FILE, 'utf8')); } catch { return []; } }
async function writeDb(rows) {
  const temp = `${DB_FILE}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(rows, null, 2));
  await fs.rename(temp, DB_FILE);
}
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).slice(0, 16)}`)
});
const upload = multer({ storage, limits: { fileSize: 100 * 1024 * 1024 } });
const allowedCategories = ['Лекції', 'Конспекти', 'Презентації', 'Практичні', 'Інше'];

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/files', async (_req, res) => res.json((await readDb()).sort((a,b) => b.uploadedAt.localeCompare(a.uploadedAt))));
app.post('/api/files', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не передано' });
  const category = allowedCategories.includes(req.body.category) ? req.body.category : 'Інше';
  const item = { id: path.parse(req.file.filename).name, originalName: req.file.originalname, storedName: req.file.filename, mimeType: req.file.mimetype, size: req.file.size, category, uploadedAt: new Date().toISOString() };
  try { const rows = await readDb(); rows.push(item); await writeDb(rows); res.status(201).json(item); }
  catch (e) { await fs.rm(path.join(UPLOAD_DIR, req.file.filename), { force: true }); res.status(500).json({ error: 'Не вдалося зберегти метадані' }); }
});
app.get('/api/files/:id/download', async (req, res) => {
  const item = (await readDb()).find(f => f.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Файл не знайдено' });
  res.download(path.join(UPLOAD_DIR, path.basename(item.storedName)), item.originalName);
});
app.delete('/api/files/:id', async (req, res) => {
  const rows = await readDb(); const item = rows.find(f => f.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Файл не знайдено' });
  try { await fs.rm(path.join(UPLOAD_DIR, path.basename(item.storedName)), { force: true }); await writeDb(rows.filter(f => f.id !== item.id)); res.status(204).end(); }
  catch { res.status(500).json({ error: 'Не вдалося видалити файл' }); }
});
app.listen(PORT, '0.0.0.0', () => console.log(`Course Library API listening on ${PORT}`));
