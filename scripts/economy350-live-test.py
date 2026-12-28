"""Opt-in live API smoke, isolated test accounts and world; never touches existing assets."""
import concurrent.futures, http.cookiejar, json, os, urllib.request, urllib.error, uuid
base=os.environ["HCT_QA_BASE"].rstrip("/")+"/api/"
nonce=uuid.uuid4().hex[:10];name="QA350 "+nonce
def browser(): return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def api(c,path,body=None,expected=200):
 req=urllib.request.Request(base+path,data=None if body is None else json.dumps(body).encode(),headers={"Content-Type":"application/json"})
 try:
  with c.open(req,timeout=25) as r: status=r.status;d=json.load(r)
 except urllib.error.HTTPError as e:status=e.code;d=json.load(e)
 if expected is not None: assert status==expected,(path,status,d)
 return status,d
a,b=browser(),browser();world=None;joined=False
def register(x): c,s=x;api(c,"auth/register",{"username":"qa350_"+nonce+s,"password":uuid.uuid4().hex})
try:
 with concurrent.futures.ThreadPoolExecutor(2) as p:list(p.map(register,[(a,"a"),(b,"b")]))
 _,world=api(a,"worlds",{"name":name,"club":"QA Blue"});path="worlds/"+world["id"]
 api(b,"worlds/join",{"invite":world["invite"],"club":"QA Red"});joined=True
 def act(c,action,expected=200,**fields):return api(c,path+"/economy",{"requestId":str(uuid.uuid4()),"action":action,**fields},expected)
 def stat(c):return api(c,path+"/economy")[1]
 def info(s,n):return next(v for v in s["unique"] if v["name"]==n)
 sa=stat(a);assert len(sa["unique"])==72 and len(sa["auctions"])==2
 # Simultaneous purchase of a standard item that previously had unlimited copies.
 with concurrent.futures.ThreadPoolExecutor(2) as p:
  res=list(p.map(lambda c:act(c,"buy",None,name="钢铁头盔"),[a,b]))
 assert sorted(x[0] for x in res)==[200,422],res
 winner=a if res[0][0]==200 else b;loser=b if winner is a else a
 s=next(d for code,d in res if code==200);item=next(i for i in s["items"] if i["name"]=="钢铁头盔");iid=item["id"]
 assert info(s,"钢铁头盔")["live"]==1
 s=act(winner,"upgrade",id=iid)[1];assert next(i for i in s["items"] if i["id"]==iid)["unlocked"]==1
 s=act(winner,"sell",id=iid,confirm=True)[1];assert info(s,"钢铁头盔")["system"]==1
 s=act(loser,"buy",name="钢铁头盔")[1];assert any(i["id"]==iid and i["unlocked"]==1 for i in s["items"]);assert info(s,"钢铁头盔")["live"]==1
 act(winner,"buy",422,name="钢铁头盔")
 # Explicit auction name reservation blocks forge before material deductions.
 normal=next(x for x in s["auctions"] if x["state"]=="open" and x["name"] in s["occupied"])
 act(loser,"forge",422,name=normal["name"])
 print("PASS live concurrent purchase, same UUID on recycle, preserved +1 and unique auction reservation",flush=True)
finally:
 if world:
  try:
   path="worlds/"+world["id"]+"/delete";payload={"action":"confirm","name":name,"players":2 if joined else 1}
   api(a,path,payload)
   if joined: assert api(b,path,payload)[1]["status"]=="deleted"
   print("QA world archived",flush=True)
  except Exception as e:print("QA archive failed:",str(e),flush=True)
