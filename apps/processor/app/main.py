from __future__ import annotations
import hashlib, os, re, time
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, Header, HTTPException, UploadFile, File
from pydantic import BaseModel, Field
API_KEY=os.getenv('PROCESSOR_API_KEY','local-dev-processor-key')
STORAGE_DIR=Path(os.getenv('MEDIA_STORAGE_DIR','./media-data')); STORAGE_DIR.mkdir(parents=True,exist_ok=True)
MAX_UPLOAD_BYTES=2_000_000_000; ALLOWED_MIME={'video/mp4','video/webm'}
app=FastAPI(title='StreamSphere Media Processor',version='1.0.0')
class DemoProcessRequest(BaseModel):
 asset_id:str=Field(min_length=1,max_length=100); file_name:str=Field(min_length=1,max_length=200); mime_type:Literal['video/mp4','video/webm']; size_bytes:int=Field(gt=0,le=MAX_UPLOAD_BYTES)
class RecommendationRequest(BaseModel):
 user_id:str=Field(min_length=1,max_length=100); history:list[dict]=Field(default_factory=list,max_length=500); candidates:list[dict]=Field(default_factory=list,max_length=200)
def require_key(value):
 if not value or value!=API_KEY: raise HTTPException(status_code=401,detail='Invalid processor service key')
def safe_filename(value):
 cleaned=re.sub(r'[^A-Za-z0-9._-]','_',Path(value).name)
 if not cleaned or cleaned in {'.','..'}: raise HTTPException(status_code=422,detail='Invalid file name')
 return cleaned[:200]
@app.get('/', include_in_schema=False)
@app.head('/', include_in_schema=False)
def root(): return {'status':'ok','service':'streamsphere-processor'}
@app.get('/health')
def health(): return {'status':'ok','service':'streamsphere-processor'}
@app.post('/process/demo')
def process_demo(payload:DemoProcessRequest,x_api_key:str|None=Header(default=None)):
 require_key(x_api_key); started=time.perf_counter(); filename=safe_filename(payload.file_name); digest=hashlib.sha256(f'{payload.asset_id}:{filename}:{payload.size_bytes}'.encode()).hexdigest()
 return {'asset_id':payload.asset_id,'source_name':filename,'mime_type':payload.mime_type,'size_bytes':payload.size_bytes,'checksum_sha256':digest,'duration_seconds':120,'thumbnail':{'status':'generated_demo_placeholder','width':640,'height':360},'renditions':[{'label':'720p','width':1280,'height':720,'bitrate_kbps':2500,'format':'mp4'},{'label':'1080p','width':1920,'height':1080,'bitrate_kbps':4500,'format':'mp4'}],'processing_mode':'metadata-and-rendition-plan-demo','elapsed_ms':round((time.perf_counter()-started)*1000,2)}
@app.post('/upload')
async def upload(file:UploadFile=File(...),x_api_key:str|None=Header(default=None)):
 require_key(x_api_key)
 if file.content_type not in ALLOWED_MIME: raise HTTPException(status_code=415,detail='Only MP4 and WebM media are accepted')
 filename=safe_filename(file.filename or 'upload.bin'); target=STORAGE_DIR/filename; temp=target.with_suffix(target.suffix+'.part'); size=0; digest=hashlib.sha256()
 try:
  with temp.open('wb') as output:
   while chunk:=await file.read(1024*1024):
    size+=len(chunk)
    if size>MAX_UPLOAD_BYTES: raise HTTPException(status_code=413,detail='File exceeds the 2 GB limit')
    digest.update(chunk); output.write(chunk)
  if size==0: raise HTTPException(status_code=422,detail='Uploaded file is empty')
  temp.replace(target)
 except Exception: temp.unlink(missing_ok=True); raise
 finally: await file.close()
 return {'file_name':filename,'size_bytes':size,'sha256':digest.hexdigest(),'storage_key':str(target.relative_to(STORAGE_DIR))}
@app.post('/recommendations')
def recommendations(payload:RecommendationRequest,x_api_key:str|None=Header(default=None)):
 require_key(x_api_key)
 if not payload.candidates:return {'user_id':payload.user_id,'items':[],'strategy':'empty-catalog-fallback'}
 weights={}
 for event in payload.history:
  genres=event.get('genres',[])
  if not isinstance(genres,list):continue
  weight=max(.1,min(1.,float(event.get('completion',.5) or .5)))
  for genre in genres[:12]:
   if isinstance(genre,str):weights[genre.casefold()]=weights.get(genre.casefold(),0)+weight
 seen={str(e.get('content_id')) for e in payload.history if e.get('content_id')}; scored=[]
 for candidate in payload.candidates:
  genres=candidate.get('genres',[]); genres=genres if isinstance(genres,list) else []
  score=sum(weights.get(str(g).casefold(),0) for g in genres[:12])+(0 if str(candidate.get('id')) in seen else .25)+(.1 if candidate.get('featured') else 0)
  scored.append(({**candidate,'recommendation_score':round(score,4)},score))
 scored.sort(key=lambda pair:(-pair[1],str(pair[0].get('title',''))))
 return {'user_id':payload.user_id,'items':[item for item,_ in scored[:20]],'strategy':'history-genre-affinity' if weights else 'cold-start-featured-fallback'}
