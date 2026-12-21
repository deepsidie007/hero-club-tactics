"""Opt-in production integration test; creates isolated QA accounts/world, never touches existing worlds.
Run HCT_QA_BASE=https://... python -u scripts/economy-live-test.py. No credentials printed.
"""
import os, json, uuid, urllib.request, urllib.error, http.cookiejar, concurrent.futures, hashlib
BASE=os.environ.get("HCT_QA_BASE")
if not BASE: raise SystemExit("Set HCT_QA_BASE to explicitly authorize an isolated QA world")
nonce=uuid.uuid4().hex[:10]
def browser(): return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def api(b,path,body=None,ok=True):
    req=urllib.request.Request(BASE.rstrip("/")+"/api/"+path, data=None if body is None else json.dumps(body).encode(),headers={"Content-Type":"application/json"})
    try:
        with b.open(req,timeout=25) as r: status=r.status;data=json.load(r)
    except urllib.error.HTTPError as e: status=e.code;data=json.load(e)
    if ok and status!=200: raise AssertionError((path,status,data))
    if not ok and status==200: raise AssertionError(("unexpected success",path,data))
    return status,data
a,b=browser(),browser()
for client,suffix in [(a,"a"),(b,"b")]:
    api(client,"auth/register",{"username":"qa312_"+nonce+suffix,"password":uuid.uuid4().hex})
_,w=api(a,"worlds",{"name":"QA312 "+nonce,"club":"QA Blue"})
path="worlds/"+w["id"]+"/economy"
def get(c): return api(c,path)[1]
def act(c,act,ok=True,requestId=None,**fields):
    return api(c,path,{"action":act,"requestId":requestId or str(uuid.uuid4()),**fields},ok)[1]
s=get(a);assert s["balance"]==50000 and s["draft"]==600 and len(s["stock"])==6 and not s["auctions"]
api(b,path,ok=False)
api(b,"worlds/join",{"invite":w["invite"],"club":"QA Red"})
sa,sb=get(a),get(b);assert sa["stock"]==sb["stock"] and len(sa["auctions"])==2
print("initial wallets, world isolation, shared store and auctions OK",flush=True)
rid=str(uuid.uuid4())
with concurrent.futures.ThreadPoolExecutor(2) as pool:
    results=list(pool.map(lambda _:act(a,"buy",requestId=rid,name="钢铁头盔"),range(2)))
sa=get(a);assert sa["balance"]==47500 and len(sa["items"])==1 and sa["draft"]==600
act(a,"buy",ok=False,requestId=rid,name="精钢长剑")
i=sa["items"][0]["id"];sa=act(a,"upgrade",id=i);assert sa["balance"]==46250
sa=act(a,"sell",id=i,confirm=True);assert sa["balance"]==48125 and not sa["items"]
print("concurrent request replay, fractional upgrade, resale and draft isolation OK",flush=True)
name=sa["stock"][0]["name"]
# accept either response without suppressing unexpected status
def race(c):
    req=urllib.request.Request(BASE.rstrip("/")+"/api/"+path,data=json.dumps({"action":"buy","requestId":str(uuid.uuid4()),"name":name}).encode(),headers={"Content-Type":"application/json"})
    try:
        with c.open(req,timeout=25) as r: return r.status
    except urllib.error.HTTPError as e:return e.code
with concurrent.futures.ThreadPoolExecutor(2) as pool: statuses=list(pool.map(race,[a,b]))
assert sorted(statuses)==[200,422], statuses
sa,sb=get(a),get(b);assert sum(i["name"]==name for s in [sa,sb] for i in s["items"])==1
assert next(s for s in sa["stock"] if s["name"]==name)["remaining"]==0
print("simultaneous last-item race, one successful purchase OK",flush=True)
# Buy and disassemble four basic helmets; then craft a fine helmet.
for _ in range(4):
    s=act(a,"buy",name="钢铁头盔");i=next(i for i in s["items"] if i["name"]=="钢铁头盔")["id"];s=act(a,"salvage",id=i,confirm=True)
assert s["materials"]["fragments"]==4
s=act(a,"forge",name="静思");assert s["materials"]["fragments"]==0 and any(i["name"]=="静思" for i in s["items"])
s=act(a,"buy",name="精钢长剑");i=next(i for i in s["items"] if i["name"]=="精钢长剑")["id"];s=act(a,"list",id=i,price="30.25");l=next(l for l in s["listings"] if l["name"]=="精钢长剑")
act(a,"salvage",ok=False,id=i,confirm=True);act(a,"upgrade",ok=False,id=i)
before=get(b)["balance"];s=act(b,"accept",id=l["id"],confirm=True);assert s["balance"]==before-3025 and any(j["id"]==i for j in s["items"]) and not any(j["id"]==i for j in get(a)["items"])
act(b,"accept",ok=False,id=l["id"],confirm=True)
print("materials, forge, transaction lock, persistent instance trade and double-settlement rejection OK",flush=True)
sa,sb=get(a),get(b)
relic=next(x for x in sa["auctions"] if x["name"] in sa["occupied"]);normal=next(x for x in sa["auctions"] if x["id"]!=relic["id"])
act(a,"forge",ok=False,name=relic["name"])
first,second=(a,b) if sa["available"]>=normal["base"] else (b,a)
s=act(first,"bid",id=normal["id"],amount=str(normal["base"]/100));assert s["frozen"]==normal["base"]
s2=act(second,"bid",id=normal["id"],amount=str((normal["base"]+100)/100));assert get(first)["frozen"]==0 and s2["frozen"]==normal["base"]+100
act(first,"pass",id=normal["id"]);s2=get(second);assert s2["frozen"]==0 and any(i["name"]==normal["name"] for i in s2["items"])
act(first,"pass",ok=False,id=normal["id"])
print("auction freeze, outbid release, one-time settlement, duplicate relic issue rejection OK",flush=True)
sa,sb=get(a),get(b)
winner,loser=(a,b) if sa["available"]>=relic["base"] else (b,a)
s=act(winner,"bid",id=relic["id"],amount=str(relic["base"]/100));act(loser,"pass",id=relic["id"])
s=get(winner);i=next(j for j in s["items"] if j["name"]==relic["name"])["id"];s=act(winner,"sell",id=i,confirm=True);assert relic["name"] in s["occupied"]
act(winner,"forge",ok=False,name=relic["name"])
print("relic auction and system recovery retains uniqueness OK",flush=True)
assert get(a)["balance"]>=0 and get(b)["balance"]>=0
print("LIVE ECONOMY QA PASSED; isolated world:",w["id"],flush=True)
