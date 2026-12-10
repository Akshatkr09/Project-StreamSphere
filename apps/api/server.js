import express from 'express';
import cors from 'cors';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

const { Pool } = pg;
const app = express();
app.disable('x-powered-by');
const allowedOrigins = new Set(
  (process.env.WEB_ORIGINS || 'https://streamsphere-web.vercel.app,http://localhost:3000')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

const memoryMode = !process.env.DATABASE_URL;
const pool = memoryMode ? null : new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes('neon.tech') ? { rejectUnauthorized: false } : undefined,
  max: 5,
});
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const PORT = Number(process.env.PORT || 4000);

// Blender Foundation open movies. Attribution is shown in the app and documented in CREDITS.md.
const seedTitles = [
  {
    slug:'big-buck-bunny', title:'Big Buck Bunny',
    description:'A gentle giant rabbit enjoys a peaceful day until three mischievous rodents take things too far.',
    genre:'Animation', year:2008, duration_minutes:10,
    poster_url:'https://img.youtube.com/vi/YE7VzlLtp-4/hqdefault.jpg',
    video_url:'https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4', featured:true,
    attribution:'© 2008 Blender Foundation / bigbuckbunny.org · Creative Commons Attribution 3.0 (CC BY 3.0)',
    license_url:'https://creativecommons.org/licenses/by/3.0/',
    source_url:'https://peach.blender.org/about/'
  },
  {
    slug:'elephants-dream', title:'Elephants Dream',
    description:'Two unusual characters explore a vast, mysterious machine in the world’s first open movie.',
    genre:'Sci-Fi', year:2006, duration_minutes:11,
    poster_url:'https://img.youtube.com/vi/TLkA0RELQ1g/hqdefault.jpg',
    video_url:'https://archive.org/download/ElephantsDream/ed_1024_512kb.mp4', featured:true,
    attribution:'© 2006 Blender Foundation / Netherlands Media Art Institute / elephantsdream.org · Creative Commons Attribution 2.5 (CC BY 2.5)',
    license_url:'https://creativecommons.org/licenses/by/2.5/',
    source_url:'https://orange.blender.org/page/2/'
  },
  {
    slug:'sintel', title:'Sintel',
    description:'A young woman crosses a harsh fantasy landscape in search of a dragon she once rescued.',
    genre:'Fantasy', year:2010, duration_minutes:15,
    poster_url:'https://img.youtube.com/vi/eRsGyueVLvQ/hqdefault.jpg',
    video_url:'https://peach.themazzone.com/durian/movies/sintel-1024-surround.mp4', featured:true,
    attribution:'© Blender Foundation / durian.blender.org · Creative Commons Attribution 3.0 (CC BY 3.0)',
    license_url:'https://creativecommons.org/licenses/by/3.0/',
    source_url:'https://durian.blender.org/sharing/'
  },
  {
    slug:'tears-of-steel', title:'Tears of Steel',
    description:'In a futuristic Amsterdam, a team attempts to save the world with a daring experiment.',
    genre:'Sci-Fi', year:2012, duration_minutes:12,
    poster_url:'https://img.youtube.com/vi/R6MlUcmOul8/hqdefault.jpg',
    video_url:'https://archive.org/download/Tears-of-Steel/tears_of_steel_720p.mp4', featured:false,
    attribution:'(CC) Blender Foundation / mango.blender.org · Creative Commons Attribution 3.0 (CC BY 3.0)',
    license_url:'https://creativecommons.org/licenses/by/3.0/',
    source_url:'https://mango.blender.org/about/'
  }
];

const memory = { users: [], media: [], sessions: [] };
const publicMedia = (m) => {
  const { video_url, ...item } = m;
  return item;
};
async function initDb() {
  if (memoryMode) {
    memory.media = seedTitles.map((t) => ({ id:crypto.randomUUID(), ...t, created_at:new Date().toISOString() }));
    const email = (process.env.DEMO_USER_EMAIL || 'demo@streamsphere.app').toLowerCase();
    const password = process.env.DEMO_USER_PASSWORD || 'StreamSphereDemo2026!';
    memory.users.push({
      id:crypto.randomUUID(), name:'Demo Viewer', email,
      password_hash:await bcrypt.hash(password,10), plan:'premium', created_at:new Date().toISOString(),
    });
    console.log('StreamSphere started in demo-memory mode with', memory.media.length, 'licensed open films and a demo account');
    return;
  }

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
    ALTER TABLE media ADD COLUMN IF NOT EXISTS attribution TEXT;
    ALTER TABLE media ADD COLUMN IF NOT EXISTS license_url TEXT;
    ALTER TABLE media ADD COLUMN IF NOT EXISTS source_url TEXT;
    CREATE TABLE IF NOT EXISTS playback_sessions (
      id UUID PRIMARY KEY, user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      media_id UUID REFERENCES media(id) ON DELETE CASCADE,
      progress_seconds INT NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'started',
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS playback_user_idx ON playback_sessions(user_id, updated_at DESC);
  `);
  for (const t of seedTitles) {
    await pool.query(
      `INSERT INTO media(id,slug,title,description,genre,year,duration_minutes,poster_url,video_url,featured,attribution,license_url,source_url)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT(slug) DO UPDATE SET title=EXCLUDED.title,description=EXCLUDED.description,genre=EXCLUDED.genre,
       year=EXCLUDED.year,duration_minutes=EXCLUDED.duration_minutes,poster_url=EXCLUDED.poster_url,
       video_url=EXCLUDED.video_url,featured=EXCLUDED.featured,attribution=EXCLUDED.attribution,
       license_url=EXCLUDED.license_url,source_url=EXCLUDED.source_url`,
      [crypto.randomUUID(),t.slug,t.title,t.description,t.genre,t.year,t.duration_minutes,t.poster_url,t.video_url,t.featured,t.attribution,t.license_url,t.source_url]
    );
  }
  if (process.env.DEMO_USER_EMAIL && process.env.DEMO_USER_PASSWORD) {
    const hash = await bcrypt.hash(process.env.DEMO_USER_PASSWORD, 10);
    await pool.query(
      'INSERT INTO users(id,name,email,password_hash,plan) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING',
      [crypto.randomUUID(),'Demo Viewer',process.env.DEMO_USER_EMAIL.toLowerCase(),hash,'premium']
    );
  }
}
function auth(req,res,next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /i,'');
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error:'Authentication required' }); }
}
const signToken = (user) => jwt.sign({ sub:user.id, email:user.email }, JWT_SECRET, { expiresIn:'7d' });

app.get('/',(_req,res)=>res.json({service:'StreamSphere API',status:'ok',version:'1.1.0',mode:memoryMode?'demo':'postgres'}));
app.get('/health',async(_req,res)=>{
  if (memoryMode) return res.json({status:'ok',database:'demo-memory',mode:'demo'});
  try { await pool.query('SELECT 1'); res.json({status:'ok',database:'connected',mode:'postgres'}); }
  catch { res.status(503).json({status:'degraded',database:'unavailable'}); }
});

app.post('/api/v1/auth/register',async(req,res)=>{
  try {
    const {name,email,password}=req.body||{};
    if(typeof name!=='string'||!name.trim()||name.trim().length>80||typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<8||Buffer.byteLength(password,'utf8')>72)
      return res.status(400).json({error:'Enter a name (up to 80 characters), valid email and password (8–72 UTF-8 bytes)'});
    const normalized=email.trim().toLowerCase();
    if (memoryMode) {
      if(memory.users.some(u=>u.email===normalized)) return res.status(409).json({error:'An account with this email already exists'});
      const user={id:crypto.randomUUID(),name:name.trim(),email:normalized,password_hash:await bcrypt.hash(password,10),plan:'free',created_at:new Date().toISOString()};
      memory.users.push(user);
      const {password_hash,...safeUser}=user;
      return res.status(201).json({user:safeUser,token:signToken(user)});
    }
    const hash=await bcrypt.hash(password,10);
    const q=await pool.query('INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4) RETURNING id,name,email,plan',[crypto.randomUUID(),name.trim(),normalized,hash]);
    return res.status(201).json({user:q.rows[0],token:signToken(q.rows[0])});
  } catch(e) {
    res.status(e.code==='23505'?409:500).json({error:e.code==='23505'?'An account with this email already exists':'Could not create account'});
  }
});

app.post('/api/v1/auth/login',async(req,res)=>{
  const {email,password}=req.body||{};
  const normalized=typeof email==='string'?email.trim().toLowerCase():'';
  if(typeof password!=='string')return res.status(400).json({error:'Email and password are required'});
  if(memoryMode) {
    const user=memory.users.find(u=>u.email===normalized);
    if(!user||!await bcrypt.compare(password,user.password_hash)) return res.status(401).json({error:'Invalid email or password'});
    const {password_hash,...safeUser}=user;
    return res.json({user:safeUser,token:signToken(user)});
  }
  const q=await pool.query('SELECT id,name,email,password_hash,plan FROM users WHERE email=$1',[normalized]);
  if(!q.rowCount||!await bcrypt.compare(password,q.rows[0].password_hash)) return res.status(401).json({error:'Invalid email or password'});
  const {password_hash,...user}=q.rows[0];
  res.json({user,token:signToken(user)});
});

app.get('/api/v1/catalog',async(req,res)=>{
  const {genre,search,featured}=req.query;
  if (genre && typeof genre!=='string') return res.status(400).json({error:'Invalid genre filter'});
  if (search && typeof search!=='string') return res.status(400).json({error:'Invalid search query'});
  if (featured!==undefined && !['true','false'].includes(String(featured))) return res.status(400).json({error:'featured must be true or false'});
  if(memoryMode) {
    let items=memory.media.filter(m=>(!genre||m.genre.toLowerCase()===genre.toLowerCase())&&(!search||(m.title+' '+m.description).toLowerCase().includes(search.toLowerCase()))&&(featured===undefined||m.featured===(featured==='true')));
    items.sort((a,b)=>Number(b.featured)-Number(a.featured)||b.year-a.year);
    return res.json({items:items.map(publicMedia),total:items.length});
  }
  const q=await pool.query('SELECT id,slug,title,description,genre,year,duration_minutes,poster_url,featured,attribution,license_url,source_url FROM media WHERE ($1::text IS NULL OR LOWER(genre)=LOWER($1)) AND ($2::text IS NULL OR title ILIKE $2 OR description ILIKE $2) AND ($3::boolean IS NULL OR featured=$3) ORDER BY featured DESC,year DESC,title ASC',[genre||null,search?'%'+search+'%':null,featured===undefined?null:featured==='true']);
  res.json({items:q.rows,total:q.rowCount});
});

app.get('/api/v1/catalog/:slug',async(req,res)=>{
  if(memoryMode) {
    const item=memory.media.find(m=>m.slug===req.params.slug);
    if(!item) return res.status(404).json({error:'Title not found'});
    return res.json(publicMedia(item));
  }
  const q=await pool.query('SELECT * FROM media WHERE slug=$1',[req.params.slug]);
  if(!q.rowCount)return res.status(404).json({error:'Title not found'});
  const {video_url,...item}=q.rows[0];
  res.json(item);
});

app.get('/api/v1/catalog/:slug/playback',auth,async(req,res)=>{
  if(memoryMode) {
    const item=memory.media.find(m=>m.slug===req.params.slug);
    if(!item)return res.status(404).json({error:'Title not found'});
    return res.json({source:item.video_url});
  }
  const q=await pool.query('SELECT video_url FROM media WHERE slug=$1',[req.params.slug]);
  if(!q.rowCount)return res.status(404).json({error:'Title not found'});
  res.json({source:q.rows[0].video_url});
});

app.post('/api/v1/playback/sessions',auth,async(req,res)=>{
  const {mediaId}=req.body||{};
  if(memoryMode) {
    const media=memory.media.find(m=>m.id===mediaId);
    if(!media)return res.status(404).json({error:'Media not found'});
    const initialProgress=Math.max(0,Math.floor(Number(req.body?.progressSeconds)||0));
    const session={id:crypto.randomUUID(),user_id:req.user.sub,media_id:mediaId,progress_seconds:initialProgress,status:initialProgress?'watching':'started',started_at:new Date().toISOString(),updated_at:new Date().toISOString()};
    memory.sessions.push(session);
    return res.status(201).json({sessionId:session.id,status:session.status,progressSeconds:initialProgress,playbackSource:media.video_url});
  }
  const m=await pool.query('SELECT id FROM media WHERE id=$1',[mediaId]);
  if(!m.rowCount)return res.status(404).json({error:'Media not found'});
  const id=crypto.randomUUID();
  const initialProgress=Math.max(0,Math.floor(Number(req.body?.progressSeconds)||0));
  await pool.query('INSERT INTO playback_sessions(id,user_id,media_id,progress_seconds,status) VALUES($1,$2,$3,$4,$5)',[id,req.user.sub,mediaId,initialProgress,initialProgress?'watching':'started']);
  const mediaSource=await pool.query('SELECT video_url FROM media WHERE id=$1',[mediaId]);
  res.status(201).json({sessionId:id,status:initialProgress?'watching':'started',progressSeconds:initialProgress,playbackSource:mediaSource.rows[0].video_url});
});

app.patch('/api/v1/playback/sessions/:id',auth,async(req,res)=>{
  const raw=req.body?.progressSeconds;
  if(!Number.isFinite(Number(raw))||Number(raw)<0)return res.status(400).json({error:'progressSeconds must be a non-negative number'});
  const progress=Math.floor(Number(raw));
  if(memoryMode) {
    const session=memory.sessions.find(s=>s.id===req.params.id&&s.user_id===req.user.sub);
    if(!session)return res.status(404).json({error:'Session not found'});
    session.progress_seconds=progress; session.status='watching'; session.updated_at=new Date().toISOString();
    return res.json({id:session.id,progress_seconds:progress,status:session.status,updated_at:session.updated_at});
  }
  const q=await pool.query("UPDATE playback_sessions SET progress_seconds=$1,status='watching',updated_at=NOW() WHERE id=$2 AND user_id=$3 RETURNING id,progress_seconds,status,updated_at",[progress,req.params.id,req.user.sub]);
  if(!q.rowCount)return res.status(404).json({error:'Session not found'});
  res.json(q.rows[0]);
});

app.get('/api/v1/me',auth,async(req,res)=>{
  if(memoryMode) {
    const user=memory.users.find(u=>u.id===req.user.sub);
    if(!user)return res.status(404).json({error:'User not found'});
    const {password_hash,...safeUser}=user;
    return res.json(safeUser);
  }
  const q=await pool.query('SELECT id,name,email,plan,created_at FROM users WHERE id=$1',[req.user.sub]);
  if(!q.rowCount)return res.status(404).json({error:'User not found'});
  res.json(q.rows[0]);
});

app.get('/api/v1/me/continue-watching',auth,async(req,res)=>{
  if(memoryMode) {
    const items=memory.sessions.filter(s=>s.user_id===req.user.sub).sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at)).slice(0,20).map(s=>{
      const m=memory.media.find(x=>x.id===s.media_id);
      return {session_id:s.id,progress_seconds:s.progress_seconds,updated_at:s.updated_at,slug:m?.slug,title:m?.title,genre:m?.genre,poster_url:m?.poster_url,duration_minutes:m?.duration_minutes};
    }).filter(x=>x.slug);
    return res.json({items});
  }
  const q=await pool.query('SELECT s.id AS session_id,s.progress_seconds,s.updated_at,m.slug,m.title,m.genre,m.poster_url,m.duration_minutes FROM playback_sessions s JOIN media m ON m.id=s.media_id WHERE s.user_id=$1 ORDER BY s.updated_at DESC LIMIT 20',[req.user.sub]);
  res.json({items:q.rows});
});

app.get('/api/v1/recommendations',async(_req,res)=>{
  if(memoryMode) return res.json({items:memory.media.slice().sort((a,b)=>Number(b.featured)-Number(a.featured)||b.year-a.year).slice(0,6).map(publicMedia),algorithm:'featured-and-recency-demo'});
  const q=await pool.query('SELECT id,slug,title,description,genre,year,duration_minutes,poster_url,featured,attribution,license_url,source_url FROM media ORDER BY featured DESC,year DESC,title ASC LIMIT 6');
  res.json({items:q.rows,algorithm:'featured-and-recency-demo'});
});

app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({error:'Internal server error'});});
export { app, initDb };

if (process.env.NODE_ENV !== 'test') {
  initDb().then(()=>app.listen(PORT,'0.0.0.0',()=>console.log('StreamSphere API listening on '+PORT))).catch(e=>{
    console.error('Database initialization failed',e);
    process.exit(1);
  });
}
