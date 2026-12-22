import json, pathlib, collections, statistics
data=[json.load(open('/tmp/mixed-balance-%d.json'%i)) for i in range(4)]
def margin(a):return a['score'][0]-a['score'][1]
for d in data:
 assert len(d['results'])==16
 d['aggregate']=[]
 for r in [0,1]:
  q=[x for x in d['results'] if x['candidate']['route']==r]
  def metrics(k):
   a=collections.Counter()
   for x in q:a.update(x[k]['actions'])
   return dict(outcomes=dict(collections.Counter(x[k]['outcome'] for x in q)), avgMargin=statistics.mean(margin(x[k]) for x in q),deaths=sum(x[k]['focalDeaths'] for x in q), teamDeaths=sum(x[k]['teamDeaths'] for x in q),zoneTurns=sum(x[k]['zoneTurns'] for x in q),turns=sum(x[k]['turns'] for x in q),actions=dict(a))
  delta=[margin(x['candidate'])-margin(x['old']) for x in q]
  finished=[x for x in q if x['candidate']['winner'] and x['old']['winner']]
  a=dict(route=r,old=metrics('old'),candidate=metrics('candidate'),meanMarginDelta=statistics.mean(delta),marginImproved=sum(v>0 for v in delta),marginSame=sum(v==0 for v in delta),marginWorse=sum(v<0 for v in delta),bothFinished=len(finished),winToLoss=sum(x['old']['outcome']=='win' and x['candidate']['outcome']=='loss' for x in finished),lossToWin=sum(x['old']['outcome']=='loss' and x['candidate']['outcome']=='win' for x in finished))
  d['aggregate'].append(a)
  print(d['candidate'],r,json.dumps(a,ensure_ascii=False))
totals=collections.Counter(x[k]['outcome'] for d in data for x in d['results'] for k in ['old','candidate'])
print('TOTAL',totals)
pathlib.Path('docs/mixed-balance-run.json').write_text(json.dumps(dict(note='Matched role replacement; fixed starting RNG, route, map, side, teammate and opponent build; no hero numerical changes. 420 action limit, not adjudicated.',cases=data,overall=dict(totals)),ensure_ascii=False,separators=(',',':'))+'\n')
