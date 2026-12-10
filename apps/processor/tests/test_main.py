from fastapi.testclient import TestClient
from app.main import app,API_KEY
client=TestClient(app); HEADERS={'x-api-key':API_KEY}
def test_health():
 r=client.get('/health'); assert r.status_code==200 and r.json()['status']=='ok'
def test_service_key_required():
 r=client.post('/process/demo',json={'asset_id':'a','file_name':'clip.mp4','mime_type':'video/mp4','size_bytes':120}); assert r.status_code==401
def test_processing_renditions():
 r=client.post('/process/demo',headers=HEADERS,json={'asset_id':'a','file_name':'clip.mp4','mime_type':'video/mp4','size_bytes':120}); assert r.status_code==200 and {x['label'] for x in r.json()['renditions']}=={'720p','1080p'}
def test_oversized_rejected():
 r=client.post('/process/demo',headers=HEADERS,json={'asset_id':'a','file_name':'clip.mp4','mime_type':'video/mp4','size_bytes':2_000_000_001}); assert r.status_code==422
def test_cold_start():
 r=client.post('/recommendations',headers=HEADERS,json={'user_id':'u','history':[],'candidates':[{'id':'1','title':'A','featured':True},{'id':'2','title':'B'}]}); assert r.status_code==200 and r.json()['items'][0]['id']=='1'
def test_genre_affinity():
 r=client.post('/recommendations',headers=HEADERS,json={'user_id':'u','history':[{'content_id':'seen','genres':['Drama'],'completion':.9}],'candidates':[{'id':'x','title':'Action','genres':['Action']},{'id':'d','title':'Drama','genres':['Drama']}]}); assert r.json()['items'][0]['id']=='d'
def test_empty_catalog():
 r=client.post('/recommendations',headers=HEADERS,json={'user_id':'u','history':[],'candidates':[]}); assert r.status_code==200 and r.json()['items']==[]
