import json,re,sys
S=sys.argv[1]
new=json.load(open(S+"syl.json",encoding="utf8"))
h=open("../../ISTQB CTFL v4.0.1 – 14-day study map (1).html",encoding="utf8").read()
old=json.loads(re.search(r"const SYL=(\{.*?\});\nconst SYL_ORDER",h,re.S).group(1))
def txt(bl):
    return [b["x"] if b["t"]=="p" else " ".join(b["items"]) for b in bl]
nk={}
for c in new["chapters"]:
    for s in c["sections"]:
        nk[s["id"]]=s
        for u in s["subs"]: nk[u["id"]]=u
bad=0
for k,v in old.items():
    a=txt(v["b"]); b=txt(nk[k]["blocks"])
    na=re.sub(r"\s+","","".join(a)); nb=re.sub(r"\s+","","".join(b))
    if na!=nb:
        bad+=1
        i=next((i for i,(x,y) in enumerate(zip(na,nb)) if x!=y),min(len(na),len(nb)))
        print("DIFF",k,len(na),len(nb),"\n old:",na[max(0,i-60):i+60],"\n new:",nb[max(0,i-60):i+60])
    elif len(a)!=len(b): print("para-count",k,len(a),len(b))
print("bad",bad,"of",len(old),"missing",[k for k in nk if k not in old])
print([(k,v["title"],nk[k]["title"]) for k,v in old.items() if v["title"]!=nk[k]["title"]][:6])
