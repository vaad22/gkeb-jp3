require('dotenv').config();
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const crypto = require('crypto');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new Database(path.join(DATA_DIR, 'gkeb-jp3.sqlite'));
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL,
 password_hash TEXT NOT NULL, full_name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'staff',
 active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS records (
 id INTEGER PRIMARY KEY AUTOINCREMENT, module TEXT NOT NULL, payload TEXT NOT NULL,
 created_by INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(created_by) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_records_module ON records(module);
CREATE TABLE IF NOT EXISTS audit_logs (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, action TEXT NOT NULL,
 module TEXT, record_id INTEGER, details TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

const roles = ['admin','supervisor','staff'];
const modules = ['employees','attendance','leave','inventory','warehouse','loans','repairs','motor_service','crane_service','cctv','assets','feedback','holidays','settings'];
const adminUser = process.env.ADMIN_USER || 'admin';
const adminPass = process.env.ADMIN_PASSWORD || '';
if (!db.prepare('SELECT id FROM users LIMIT 1').get()) {
  if (adminPass.length < 12 || /ganti|change_me|placeholder/i.test(adminPass)) throw new Error('ADMIN_PASSWORD wajib berupa password kuat minimal 12 karakter saat membuat database baru.');
  db.prepare('INSERT INTO users(username,password_hash,full_name,role) VALUES(?,?,?,?)')
    .run(adminUser, bcrypt.hashSync(adminPass, 12), 'La Ode Vaad Darwis', 'admin');
  console.log(`Admin awal dibuat: ${adminUser} (atur ADMIN_PASSWORD sebelum dipakai di jaringan)`);
}

const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET || (!isProduction ? crypto.randomBytes(32).toString('hex') : '');
if (isProduction && (sessionSecret.length < 32 || /ganti|change_me|placeholder/i.test(sessionSecret))) {
  throw new Error('SESSION_SECRET wajib diatur minimal 32 karakter untuk mode production.');
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '12mb' }));
app.use(session({
  secret: sessionSecret,
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === 'true' || (process.env.COOKIE_SECURE !== 'false' && isProduction), maxAge: 8*60*60*1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

// Upload foto inventaris: hanya JPEG, PNG, dan WebP; maksimum 5 MB.
const INVENTORY_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads', 'inventory');
fs.mkdirSync(INVENTORY_UPLOAD_DIR, { recursive: true });
const inventoryStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, INVENTORY_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' })[file.mimetype];
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext || ''}`);
  }
});
const inventoryUpload = multer({
  storage: inventoryStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(null, true);
    cb(new Error('Format gambar harus JPG, PNG, atau WebP.'));
  }
});

function auth(req,res,next){ if(!req.session.user) return res.status(401).json({error:'Silakan login terlebih dahulu'}); next(); }
function allow(...allowed){ return (req,res,next)=>{ if(!req.session.user) return res.status(401).json({error:'Belum login'}); if(!allowed.includes(req.session.user.role)) return res.status(403).json({error:'Akses tidak diizinkan'}); next(); }; }
function log(req,action,module,recordId,details=''){ db.prepare('INSERT INTO audit_logs(user_id,action,module,record_id,details) VALUES(?,?,?,?,?)').run(req.session.user?.id||null,action,module,recordId,details); }

app.post('/api/uploads/inventory', auth, (req, res) => {
  inventoryUpload.single('image')(req, res, (error) => {
    if (error) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Ukuran gambar maksimal 5 MB.' : error.message });
    if (!req.file) return res.status(400).json({ error: 'Pilih gambar terlebih dahulu.' });
    const imagePath = `/uploads/inventory/${req.file.filename}`;
    log(req, 'UPLOAD', 'inventory', null, req.file.filename);
    res.status(201).json({ path: imagePath, filename: req.file.filename });
  });
});

const TRANSLATABLE_FIELDS = new Set([
  'catatan','alasan','keterangan','kerusakan','deskripsi','pesan','judul',
  'objek','hasil_perbaikan','catatan_teknisi','nilai'
]);
const LIBRE_URL = (process.env.LIBRETRANSLATE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');

async function libreTranslate(text, source, target) {
  const response = await fetch(`${LIBRE_URL}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ q: text, source, target, format: 'text' }),
    signal: AbortSignal.timeout(60000)
  });
  if (!response.ok) throw new Error(`LibreTranslate HTTP ${response.status}`);
  const data = await response.json();
  if (!data || typeof data.translatedText !== 'string') throw new Error('Respons terjemahan tidak valid');
  return data.translatedText;
}

async function translateBetween(text, source, target) {
  if (!text || !String(text).trim() || source === target) return text;
  // Model yang terpasang: Indonesian <-> English dan English <-> Chinese.
  const english = source === 'en' ? text : await libreTranslate(text, source, 'en');
  return target === 'en' ? english : await libreTranslate(english, 'en', target);
}

async function addRecordTranslations(payload, sourceLanguage) {
  const clean = { ...payload };
  delete clean.__sourceLanguage;
  const targetLanguage = sourceLanguage === 'zh' ? 'id' : 'zh';
  const translations = {};
  for (const [key, value] of Object.entries(clean)) {
    if (TRANSLATABLE_FIELDS.has(key) && typeof value === 'string' && value.trim()) {
      try {
        translations[key] = await translateBetween(value, sourceLanguage, targetLanguage);
      } catch (error) {
        console.warn(`Terjemahan field ${key} dilewati: ${error.message}`);
      }
    }
  }
  if (Object.keys(translations).length) { clean.__translations = translations; clean.__translationLanguage = targetLanguage; }
  else { delete clean.__translations; delete clean.__translationLanguage; }
  return clean;
}

app.get('/api/health',(req,res)=>res.json({ok:true,app:'GKEB JP3',time:new Date().toISOString()}));

app.post('/api/translate', auth, async (req, res) => {
  const { text, source = 'id', target = 'zh' } = req.body || {};
  if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'Teks untuk diterjemahkan wajib diisi.' });
  if (!['id','zh','en'].includes(source) || !['id','zh','en'].includes(target)) return res.status(400).json({ error: 'Bahasa sumber atau tujuan tidak didukung.' });
  try {
    const translatedText = await translateBetween(text.trim(), source, target);
    res.json({ translatedText, source, target });
  } catch (error) {
    res.status(502).json({ error: `Layanan penerjemah belum tersedia: ${error.message}` });
  }
});
app.get('/api/me',(req,res)=>res.json({user:req.session.user||null}));
app.post('/api/login',(req,res)=>{
 const {username,password}=req.body||{};
 const u=db.prepare('SELECT * FROM users WHERE username=? AND active=1').get(String(username||''));
 if(!u || !bcrypt.compareSync(String(password||''),u.password_hash)) return res.status(401).json({error:'Username atau password salah'});
 req.session.user={id:u.id,username:u.username,name:u.full_name,role:u.role};
 log(req,'LOGIN','accounts',u.id); res.json({user:req.session.user});
});
app.post('/api/logout',auth,(req,res)=>{ log(req,'LOGOUT','accounts',req.session.user.id); req.session.destroy(()=>res.json({ok:true})); });

app.get('/api/summary',auth,(req,res)=>{
 const counts={}; for(const m of modules) counts[m]=db.prepare('SELECT COUNT(*) n FROM records WHERE module=?').get(m).n;
 const recent=db.prepare('SELECT r.id,r.module,r.payload,r.created_at,u.full_name FROM records r LEFT JOIN users u ON u.id=r.created_by ORDER BY r.id DESC LIMIT 8').all().map(x=>({...x,payload:JSON.parse(x.payload)}));
 res.json({counts,recent});
});
app.get('/api/records/:module',auth,(req,res)=>{
 const m=req.params.module; if(!modules.includes(m)) return res.status(404).json({error:'Modul tidak ditemukan'});
 const rows=db.prepare('SELECT id,payload,created_at,updated_at FROM records WHERE module=? ORDER BY id DESC').all(m).map(x=>({id:x.id,...JSON.parse(x.payload),created_at:x.created_at,updated_at:x.updated_at}));
 res.json(rows);
});
app.post('/api/records/:module',auth,async(req,res)=>{
 const m=req.params.module; if(!modules.includes(m)) return res.status(404).json({error:'Modul tidak ditemukan'});
 const sourceLanguage=req.body?.__sourceLanguage==='zh'?'zh':'id';
 const payload=await addRecordTranslations(req.body||{},sourceLanguage);
 const result=db.prepare('INSERT INTO records(module,payload,created_by) VALUES(?,?,?)').run(m,JSON.stringify(payload),req.session.user.id);
 log(req,'CREATE',m,result.lastInsertRowid,'Terjemahan otomatis: '+(payload.__translations?'tersedia':'tidak tersedia'));
 res.status(201).json({id:result.lastInsertRowid,...payload});
});
app.put('/api/records/:module/:id',auth,async(req,res)=>{
 const {module:m,id}=req.params; if(!modules.includes(m)) return res.status(404).json({error:'Modul tidak ditemukan'});
 const sourceLanguage=req.body?.__sourceLanguage==='zh'?'zh':'id';
 const payload=await addRecordTranslations(req.body||{},sourceLanguage);
 const result=db.prepare('UPDATE records SET payload=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND module=?').run(JSON.stringify(payload),id,m);
 if(!result.changes) return res.status(404).json({error:'Data tidak ditemukan'});
 log(req,'UPDATE',m,Number(id),'Terjemahan otomatis: '+(payload.__translations?'tersedia':'tidak tersedia'));res.json({ok:true,__translations:payload.__translations||{}});
});
app.delete('/api/records/:module/:id',allow('admin','supervisor'),(req,res)=>{
 const {module:m,id}=req.params; if(!modules.includes(m)) return res.status(404).json({error:'Modul tidak ditemukan'});
 const result=db.prepare('DELETE FROM records WHERE id=? AND module=?').run(id,m);
 if(!result.changes) return res.status(404).json({error:'Data tidak ditemukan'});
 log(req,'DELETE',m,Number(id)); res.json({ok:true});
});

app.get('/api/users',allow('admin'),(req,res)=>res.json(db.prepare('SELECT id,username,full_name,role,active,created_at FROM users ORDER BY id').all()));
app.post('/api/users',allow('admin'),(req,res)=>{
 const {username,password,full_name,role='staff'}=req.body||{};
 if(!username||!password||!full_name||password.length<8||!roles.includes(role)) return res.status(400).json({error:'Lengkapi data. Password minimal 8 karakter.'});
 try { const r=db.prepare('INSERT INTO users(username,password_hash,full_name,role) VALUES(?,?,?,?)').run(username,bcrypt.hashSync(password,12),full_name,role); log(req,'CREATE','accounts',r.lastInsertRowid); res.status(201).json({id:r.lastInsertRowid}); }
 catch(e){res.status(400).json({error:'Username sudah digunakan'});}
});
app.put('/api/users/:id',allow('admin'),(req,res)=>{
 const {full_name,role,active,password}=req.body||{};
 if(!roles.includes(role)) return res.status(400).json({error:'Level akun tidak valid'});
 db.prepare('UPDATE users SET full_name=?,role=?,active=? WHERE id=?').run(full_name,role,active?1:0,req.params.id);
 if(password){if(password.length<8)return res.status(400).json({error:'Password minimal 8 karakter'});db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(password,12),req.params.id);}
 log(req,'UPDATE','accounts',Number(req.params.id));res.json({ok:true});
});
app.get('/api/audit',allow('admin','supervisor'),(req,res)=>res.json(db.prepare('SELECT a.*,u.full_name FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 250').all()));

// Integrasi GKEB AI Agent (Responses API + fungsi baca database).
const registerAiAgent = require('./ai-agent');
registerAiAgent(app, { db, auth });

app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
app.listen(PORT,()=>console.log(`PENDEKAR JP3 berjalan di http://localhost:${PORT}`));
