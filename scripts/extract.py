# Builds server/private/questions.json straight from the PDF's text AND highlight colours.
import sys,re,json,fitz
d=fitz.open(sys.argv[1]); hl={}; txt=''
for p in d:
    txt+=p.get_text()+'\n'
    for x in p.get_drawings():
        f=x.get('fill')
        if f and max(f)-min(f)>.5:
            m=re.match(r'\s*(\d+)\.',p.get_textbox(x['rect'])); hl[int(m[1])]='yellow' if f[2]<.5 else 'pink'
txt=re.sub(r'\s+',' ',txt); Q={}
for n in list(hl)+[54]:
    m=re.search(rf'(?<!\d){n}\. (Name .*?[.]) (1\. .*?)(?= {n+1}\. Name|$)',txt); body=m[2]
    A=[(int(r),a.strip(),int(p)) for r,a,p in re.findall(r'(\d+)\. (.*?) — (\d+)(?: \||\s|$)',body)]
    assert [r for r,_,_ in A]==list(range(1,len(A)+1)) and sum(p for *_,p in A)==100,(n,A)
    Q[n]={'id':n,'text':m[1],'answers':[{'text':a,'points':p} for _,a,p in A]}
al=json.load(open(sys.argv[2]))
for n,q in Q.items():
    for i,a in enumerate(q['answers']): a['aliases']=al[str(n)][i]
out={'regular':[Q[n] for n in sorted(hl) if hl[n]=='yellow'],'fast':[Q[n] for n in sorted(hl) if hl[n]=='pink'],'tie':Q[54]}
assert len(out['regular'])==6 and len(out['fast'])==5
json.dump(out,open(sys.argv[3],'w'),ensure_ascii=False,indent=1)
for k in('regular','fast'):
    for q in out[k]: print(k,q['id'],q['text'],[(a['text'],a['points']) for a in q['answers']])
print('tie',out['tie']['id'],out['tie']['text'],[(a['text'],a['points']) for a in out['tie']['answers']])
