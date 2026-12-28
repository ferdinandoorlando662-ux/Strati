# Ricrea ../../tabella.js dal file ufficiale: https://doi.org/10.5281/zenodo.17550133
# Uso: python3 tabella.py "Table Ciqual 2025_ENG_2025_11_03.xlsx"   (serve openpyxl)
import sys,openpyxl,warnings,re,collections,json
warnings.simplefilter('ignore')
R=list(openpyxl.load_workbook(sys.argv[1],read_only=True).worksheets[0].iter_rows(values_only=True));H=[(x or '').replace('\n',' ') for x in R[0]]
salt=[i for i,x in enumerate(H) if 'alt' in x and 'NaCl' in x or x.startswith('Salt')]
I=dict(kcal=10,p=14,c=16,f=17,fi=26,z=18,s=31,sale=salt[0])
def v(x):
    x=(x or '-').strip().replace(',','.')
    if x=='-':return None
    if x.startswith('tr'):return 0.0
    if x.startswith('<'):return None if float(x[1:])>1 else 0.0  # sotto il limite di misura
    return float(x)
F={}
for r in R[1:]:
    d={k:v(r[i]) for k,i in I.items()}
    if d['kcal'] is None:d['kcal']=v(r[12])
    F[r[6]]=dict(n=r[7],g=(r[3]or'').replace('\n',' '),sg=(r[4]or'').replace('\n',' '),**d)
rows=[];bad=[];sc=set();sn=set()
for l in open('lista.txt').read().strip().replace('\n','|').split('|'):
    c,n=l.split(' ',1);f=F.get(c)
    if not f or None in(f['kcal'],f['p'],f['c'],f['f']): bad.append((l,f and f['n'],f and [f[k] for k in('kcal','p','c','f')]));continue
    if c in sc or n.lower() in sn: bad.append(('DOPPIO',l));continue
    sc.add(c);sn.add(n.lower());rows.append([int(c),n]+[f[k] for k in('kcal','p','c','f','fi','z','s','sale')])
for b in bad:print(b)
print(len(rows),'righe; caratteri nomi',sum(len(r[1])+5 for r in rows),'; mancanti',{k:sum(r[i] is None for r in rows) for i,k in((6,'fi'),(7,'z'),(8,'s'),(9,'sale'))})
js='// Valori per 100 g: Ciqual 2025, Anses (Francia). https://doi.org/10.5281/zenodo.17550133 - licenza CC BY 4.0.\n// Selezione e nomi italiani di Strati; valori copiati dal file originale ("traces"=0, sotto il limite di misura=0). [codice,nome,kcal,p,c,f,fi,z,s,sale]\nwindow.TAB='+json.dumps(rows,ensure_ascii=False,separators=(',',':')).replace('],[','],\n[').replace('.0,',',').replace('.0]',']')+';\n'
open('../../tabella.js','w').write(js);print(len(js))
