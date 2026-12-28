"""Opt-in live API smoke, isolated test accounts and world; never touches existing assets."""
import concurrent.futures, http.cookiejar, json, os, urllib.request, urllib.error, uuid
base=os.environ["HCT_QA_BASE"].rstrip("/")+"/api/"
nonce=uuid.uuid4().hex[:10];name="QA351 "+nonce
def browser(): return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def api(c,path,body=None,expected=200):
 req=urllib.request.Request(base+path,data=None if body is None else json.dumps(body).encode(),headers={"Content-Type":"application/json"})
 try:
  with c.open(req,timeout=25) as r: status=r.status;d=json.load(r)
 except urllib.error.HTTPError as e:status=e.code;d=json.load(e)
 if expected is not None: assert status==expected,(path,status,d)
 return status,d
a,b=browser(),browser();world=None;joined=False
def register(x): c,s=x;api(c,"auth/register",{"username":"qa351_"+nonce+s,"password":uuid.uuid4().hex})
try:
 with concurrent.futures.ThreadPoolExecutor(2) as p:list(p.map(register,[(a,"a"),(b,"b")]))
 _,world=api(a,"worlds",{"name":name,"club":"QA Blue"});path="worlds/"+world["id"]
 api(b,"worlds/join",{"invite":world["invite"],"club":"QA Red"});joined=True
 def act(c,action,expected=200,**fields):return api(c,path+"/economy",{"requestId":str(uuid.uuid4()),"action":action,**fields},expected)
 def stat(c):return api(c,path+"/economy")[1]
 def selection(items=[],gold=0):return {"items":items,"heroes":[],"gold":gold}
 sa=act(a,"buy",name="钢铁头盔")[1];aa=next(i for i in sa["items"] if i["name"]=="钢铁头盔");aid=aa["id"]
 sa=act(a,"upgrade",id=aid)[1];sb=act(b,"buy",name="精钢长剑")[1];bid=next(i["id"] for i in sb["items"] if i["name"]=="精钢长剑")
 ab,bb=sa["balance"],sb["balance"]
 # Active purchase: freeze operating money; cancellation releases it.
 sa=act(a,"dealOffer",give=selection(gold=50),take=selection([bid]),confirm=True)[1];oid=sa["deals"]["offers"][0]["id"];assert sa["frozen"]==5000 and sa["balance"]==ab
 sa=act(a,"dealCancel",id=oid)[1];assert sa["frozen"]==0
 # Mixed offer locks original, counter reverses terms, then parallel acceptance must settle only once.
 sa=act(a,"dealOffer",give=selection([aid],12),take=selection([bid]),confirm=True)[1];oid=sa["deals"]["offers"][0]["id"]
 assert sa["frozen"]==1200 and next(i for i in sa["items"] if i["id"]==aid)["deal_locked"]
 act(a,"sell",422,id=aid,confirm=True)
 act(a,"list",422,id=aid,price=20)
 sb=act(b,"dealCounter",id=oid,give=selection([bid]),take=selection([aid],10),confirm=True)[1];cid=next(o["id"] for o in sb["deals"]["offers"] if o["state"]=="open")
 sa=stat(a);assert sa["frozen"]==0
 with concurrent.futures.ThreadPoolExecutor(2) as p:
  res=list(p.map(lambda _:act(a,"dealAccept",None,id=cid,confirm=True),range(2)))
 assert sorted(code for code,_ in res)==[200,422],res
 sa,sb=stat(a),stat(b);assert sa["balance"]==ab-1000 and sb["balance"]==bb+1000
 assert any(i["id"]==bid for i in sa["items"]) and any(i["id"]==aid and i["unlocked"]==1 for i in sb["items"])
 assert all(v["live"]==1 for v in sa["unique"] if v["name"] in ["钢铁头盔","精钢长剑"])
 print("PASS live unique-gear active purchase hold/cancel, barter+gold, lock, counter, concurrent once-only acceptance and exact instance transfer",flush=True)
finally:
 if world:
  try:
   path="worlds/"+world["id"]+"/delete";payload={"action":"confirm","name":name,"players":2 if joined else 1}
   api(a,path,payload)
   if joined: assert api(b,path,payload)[1]["status"]=="deleted"
   print("QA world archived",flush=True)
  except Exception as e:print("QA archive failed:",str(e),flush=True)
