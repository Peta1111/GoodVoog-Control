import hashlib,hmac,time,json
from contextlib import asynccontextmanager
from urllib.parse import parse_qsl
from fastapi import FastAPI,HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel,Field
from pydantic_settings import BaseSettings,SettingsConfigDict
class Settings(BaseSettings):
 model_config=SettingsConfigDict(env_file='.env',extra='ignore')
 app_env:str='development'; telegram_bot_token:str=''; cors_origins:str='http://localhost:5173'
 settings=Settings()
@asynccontextmanager
async def lifespan(app): yield
app=FastAPI(title='GoodVoog Control API',version='0.1.0',lifespan=lifespan)
app.add_middleware(CORSMiddleware,allow_origins=[x.strip() for x in settings.cors_origins.split(',')],allow_methods=['*'],allow_headers=['*'])
class AuthBody(BaseModel): init_data:str=Field(min_length=10,max_length=8192)
class ToggleBody(BaseModel): enabled:bool
@app.get('/health')
async def health(): return {'status':'ok','service':'api'}
@app.get('/api/dashboard')
async def dashboard(): return {'mode':'demo','platform_status':'not_connected','stats':{'accounts':0,'active_lots':0,'orders_today':0,'revenue_today':0}}
@app.post('/api/auth/telegram')
async def telegram_auth(body:AuthBody):
 if not settings.telegram_bot_token: raise HTTPException(503,'Telegram auth is not configured')
 values=dict(parse_qsl(body.init_data,keep_blank_values=True)); received=values.pop('hash',None)
 if not received: raise HTTPException(401,'Missing Telegram signature')
 try: stamp=int(values.get('auth_date','0'))
 except ValueError: raise HTTPException(401,'Invalid auth date')
 if not stamp or abs(time.time()-stamp)>86400: raise HTTPException(401,'Telegram session expired')
 check='\n'.join(f'{k}={v}' for k,v in sorted(values.items()))
 secret=hmac.new(b'WebAppData',settings.telegram_bot_token.encode(),hashlib.sha256).digest()
 digest=hmac.new(secret,check.encode(),hashlib.sha256).hexdigest()
 if not hmac.compare_digest(digest,received): raise HTTPException(401,'Invalid Telegram signature')
 return {'ok':True,'telegram_user':json.loads(values.get('user','{}'))}
@app.get('/api/automations')
async def automations():
 return [{'key':k,'title':v[0],'description':v[1],'requires_confirmation':v[2],'enabled':False} for k,v in {'low_stock':('Контроль остатков','Уведомления о низком запасе.',False),'chat_assistant':('Помощник чата','Черновики ответов, отправка после подтверждения.',True),'price_guard':('Контроль цены','Предупреждения о минимальной цене.',True),'lot_schedule':('Расписание лотов','Ожидает проверки интеграции.',True)}.items()]
@app.put('/api/automations/{key}')
async def update_automation(key:str,payload:ToggleBody):
 if key not in {'low_stock','chat_assistant','price_guard','lot_schedule'}: raise HTTPException(404,'Unknown automation')
 return {'key':key,'enabled':payload.enabled,'persisted':False,'note':'Demo mode: sign-in and database persistence are not enabled yet.'}
