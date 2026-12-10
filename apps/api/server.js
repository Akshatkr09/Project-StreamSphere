import express from 'express';
import cors from 'cors';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

const { Pool } = pg;
const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL?.includes('neon.tech') ? { rejectUnauthorized: false } : undefined, max: 5 });
const JWT_SECRET = process.env.JWT_SECRET || 'streamsphere-demo-change-this-secret';
const PORT = Number(process.env.PORT || 4000);

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'free',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS media (
      id UUID PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL,
      description TEXT NOT NULL, genre TEXT NOT NULL, year INT NOT NULL,
      duration_minutes INT NOT NULL, poster_url TEXT, video_url TEXT,
      featured BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS playback_sessions (
      id UUID PRIMARY KEY, user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      media_id UUID REFERENCES media(id) ON DELETE CASCADE,
      progress_seconds INT NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'started',
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS playback_user_idx ON playback_sessions(user_id, updated_at DESC);
  `);
  const count = await pool.query('SELECT COUNT(*)::int AS n FROM media');
  if (count.rows[0].n === 0) {
    const titles = [
      ['the-last-frontier','The Last Frontier','A remote research crew discovers an unexplained signal beneath the ice.','Sci-Fi',2025,112,'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=900','https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',true],
      ['city-of-dreams','City of Dreams','Two strangers cross paths in a city that never slows down.','Drama',2024,104,'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=900','https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',true],
      ['wild-earth','Wild Earth','A breathtaking journey through the planet’s most remarkable habitats.','Documentary',2025,88,'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=900','https://storage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',false],
      ['midnight-run','Midnight Run','A courier has one night to deliver a package and uncover the truth.','Thriller',2023,97,'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=900','https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',false],
      ['ocean-below','Ocean Below','Marine scientists explore a hidden world beneath the waves.','Documentary',2024,91,'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=900','https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',false],
      ['parallel','Parallel','A gifted engineer begins receiving messages from another timeline.','Sci-Fi',2025,109,'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=900','https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',false]
    ];
    for (const t of titles) await pool.query('INSERT INTO media(id,slug,title,description,genre,year,duration_minutes,poster_url,video_url,featured) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(slug) DO NOTHING',[crypto.randomUUID(),...t]);
  }
  if (process.env.DEMO_USER_EMAIL && process.env.DEMO_USER_PASSWORD) {
    const hash = await bcrypt.hash(process.env.DEMO_USER_PASSWORD, 10);
    await pool.query('INSERT INTO users(id,name,email,password_hash,plan) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING',[crypto.randomUUID(),'Demo Viewer',process.env.DEMO_USER_EMAIL.toLowerCase(),hash,'premium']);
  }
}
function auth(req,res,next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /i,'');
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error:'Authentication required' }); }
}
app.get('/',(_req,res)=>res.json({service:'StreamSphere API',status:'ok',version:'1.0.0'}));
app.get('/health',async(_req,res)=>{try{await pool.query('SELECT 1');res.json({status:'ok',database:'connected'});}catch(e){res.status(503).json({status:'degraded',database:'unavailable'});}});
app.post('/api/v1/auth/register',async(req,res)=>{try{const {name,email,password}=req.body||{};if(!name||!email||!password||password.length<8)return res.status(400).json({error:'Name, valid email and password (8+ characters) are required'});const hash=await bcrypt.hash(password,10);const q=await pool.query('INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4) RETURNING id,name,email,plan',[crypto.randomUUID(),name.trim(),email.toLowerCase(),hash]);const token=jwt.sign({sub:q.rows[0].id,email:q.rows[0].email},JWT_SECRET,{expiresIn:'7d'});res.status(201).json({user:q.rows[0],token});}catch(e){res.status(e.code==='23505'?409:500).json({error:e.code==='23505'?'An account with this email already exists':'Could not create account'});}});
app.post('/api/v1/auth/login',async(req,res)=>{const {email,password}=req.body||{};const q=await pool.query('SELECT id,name,email,password_hash,plan FROM users WHERE email=$1',[String(email||'').toLowerCase()]);if(!q.rowCount||!await bcrypt.compare(password||'',q.rows[0].password_hash))return res.status(401).json({error:'Invalid email or password'});const {password_hash,...user}=q.rows[0];res.json({user,token:jwt.sign({sub:user.id,email:user.email},JWT_SECRET,{expiresIn:'7d'})});});
app.get('/api/v1/catalog',async(req,res)=>{const {genre,search,featured}=req.query;const q=await pool.query('SELECT id,slug,title,description,genre,year,duration_minutes,poster_url,featured FROM media WHERE ($1::text IS NULL OR genre=$1) AND ($2::text IS NULL OR title ILIKE $2 OR description ILIKE $2) AND ($3::boolean IS NULL OR featured=$3) ORDER BY featured DESC,created_at DESC',[genre||null,search?'%'+search+'%':null,featured===undefined?null:featured==='true']);res.json({items:q.rows,total:q.rowCount});});
app.get('/api/v1/catalog/:slug',async(req,res)=>{const q=await pool.query('SELECT * FROM media WHERE slug=$1',[req.params.slug]);if(!q.rowCount)return res.status(404).json({error:'Title not found'});const {video_url,...item}=q.rows[0];res.json({...item,playback:{available:true,source:video_url}});});
app.post('/api/v1/playback/sessions',auth,async(req,res)=>{const {mediaId}=req.body||{};const m=await pool.query('SELECT id FROM media WHERE id=$1',[mediaId]);if(!m.rowCount)return res.status(404).json({error:'Media not found'});const id=crypto.randomUUID();await pool.query('INSERT INTO playback_sessions(id,user_id,media_id) VALUES($1,$2,$3)',[id,req.user.sub,mediaId]);res.status(201).json({sessionId:id,status:'started'});});
app.patch('/api/v1/playback/sessions/:id',auth,async(req,res)=>{const progress=Math.max(0,Math.floor(Number(req.body?.progressSeconds)||0));const q=await pool.query("UPDATE playback_sessions SET progress_seconds=$1,status='watching',updated_at=NOW() WHERE id=$2 AND user_id=$3 RETURNING id,progress_seconds,status,updated_at",[progress,req.params.id,req.user.sub]);if(!q.rowCount)return res.status(404).json({error:'Session not found'});res.json(q.rows[0]);});
app.get('/api/v1/me',auth,async(req,res)=>{const q=await pool.query('SELECT id,name,email,plan,created_at FROM users WHERE id=$1',[req.user.sub]);if(!q.rowCount)return res.status(404).json({error:'User not found'});res.json(q.rows[0]);});
app.get('/api/v1/me/continue-watching',auth,async(req,res)=>{const q=await pool.query('SELECT s.id AS session_id,s.progress_seconds,s.updated_at,m.slug,m.title,m.genre,m.poster_url,m.duration_minutes FROM playback_sessions s JOIN media m ON m.id=s.media_id WHERE s.user_id=$1 ORDER BY s.updated_at DESC LIMIT 20',[req.user.sub]);res.json({items:q.rows});});
app.get('/api/v1/recommendations',async(req,res)=>{const q=await pool.query('SELECT id,slug,title,description,genre,year,duration_minutes,poster_url,featured FROM media ORDER BY featured DESC,year DESC LIMIT 6');res.json({items:q.rows,algorithm:'featured-and-recency-demo'});});
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({error:'Internal server error'});});
initDb().then(()=>app.listen(PORT,'0.0.0.0',()=>console.log('StreamSphere API listening on '+PORT))).catch(e=>{console.error('Database initialization failed',e);process.exit(1);});
