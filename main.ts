const fs=require('node:fs')
const {MAKEFUN_INPUT_DIR:I='/input',MAKEFUN_OUTPUT_DIR:O='/output'}=process.env
const fail=n=>{throw n},type=x=>typeof x,finite=x=>isFinite(x)?x:fail(2)
const numeric=/^\s*[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?\s*(%?)\s*$/i
const num=x=>type(x)!='string'?+x:numeric.test(x)?x.replace('%','')/(x.includes('%')?100:1):fail(0)
const str=x=>x==null?'':type(x)=='number'?''+(+x.toPrecision(15)):type(x)=='boolean'?(''+x).toUpperCase():x
function bool(x){
 if(type(x)!='string')return !!x
 x=x.toUpperCase()
 return x=='TRUE'||(x=='FALSE'?false:fail(0))
}
const rank=x=>'nsb'.indexOf(type(x)[0]),blank=x=>[0,'',false][rank(x)]
function cmp(a,b){
 a??=blank(b);b??=blank(a)
 if(type(a)!=type(b))return rank(a)-rank(b)
 if(type(a)=='string')a=a.toLowerCase(),b=b.toLowerCase()
 return (a>b)-(a<b)
}
function skip(read){try{return read()}catch(e){if(type(e)!='number')throw e}}
const integer=f=>Math.trunc(num(f())),day=864e5,epoch=25569
const names='SUM AVERAGE MIN MAX COUNT CONCAT IF LEN LEFT RIGHT DATE YEAR MONTH DAY INDEX MATCH VLOOKUP'.split(' ')
const ops='= <> < > <= >= & + - * / ^ %'.split(' '),level='1111112334456'
function binary(i,a,b){
 const x=a()
 if(i<6){const c=cmp(x,b());return [!c,!!c,c<0,c>0,c<=0,c>=0][i]}
 if(i==6)return str(x)+str(b())
 const y=num(x)
 if(i==12)return y/100
 const z=num(b())
 if(i==10&&!z||i==11&&!y&&z<0)fail(1)
 if(i==11&&!y&&!z)fail(2)
 return finite([y+z,y-z,y*z,y/z,y**z][i-7])
}
const key=s=>32*s.slice(1)+s.charCodeAt()-65
function* keys([s,w,h],first){
 w=first?1:w
 for(let j=0;j<w*h;j++)yield s+j%w+32*(j/w|0)
}
const token=/"(?:[^"]|"")*"|\$?[A-Z]\$?[1-9]\d{0,2}(?::\$?[A-Z]\$?[1-9]\d{0,2})?(?![\w.(])|[A-Za-z_][\w.]*|\d+(?:\.\d+)?|<>|[<>]=|\S/g
const error='#VALUE! #DIV/0! #NUM! #NAME? #REF! #N/A #CIRC!'.split(' ')
for(const id of fs.readdirSync(I)){
 const book=[],deps=[],out=[],read=k=>book[k]?.()??null
 function call(i,args){
  const [a,b,c,d]=args,n=args.length
  if(i<0)fail(3)
  if(i<6){
   const values=[]
   for(const f of args){
    const r=f.r
    for(const k of r?keys(r):[0]){
     const get=r?()=>read(k):f
     const v=i==4?skip(get):get()
     if(i==5)values.push(str(v))
     else if(type(v)=='number'||!r&&i!=4)values.push(num(v))
     else if(!r&&v!=null&&skip(()=>num(v))!==undefined)values.push(1)
    }
   }
   const m=values.length
   if(i==4)return m
   if(i==5)return values.join('')
   if(i>1)return m?Math[i==2?'min':'max'](...values):0
   return finite(values.reduce((a,b)=>a+b,0)/(i?m||fail(1):1))
  }
  if(n>4||!'23 1 12 12 3 1 1 1 23 23 34'.split(' ')[i-6].includes(n))fail(0)
  if(i==6)return bool(a())?b():c?c():false
  if(i<10){
   const s=str(a()),k=b?integer(b):1
   return k<0?fail(0):i==7?s.length:i==8?s.slice(0,k):k?s.slice(-k):''
  }
  if(i<14){
   let y,x=i==10?Date.UTC(y=integer(a),integer(b)-1,integer(c))/day+epoch:Math.floor(num(a()))
   if(y<1900||y>9999||!(x>=61&&x<=2958465))fail(2)
   return i==10?x:+new Date((x-epoch)*day).toISOString().split(/[-T]/)[i-11]
  }
  const index=i==14,match=i==15,v=index?0:a()
  if(v==null)fail(5)
  const r=(index?a:b).r||fail(0),[s,w,h]=r
  let y=index?integer(b):1,x=!match&&c?integer(c):1
  const mode=index?0:match?c?Math.sign(integer(c)):1:+(!d||bool(d()))
  if(index&&!c&&h==1&&w>1)[y,x]=[1,y]
  if(y<1||x<1)fail(0)
  if(y>h||x>w)fail(4)
  if(!index){
   if(match&&w>1&&h>1)fail(5)
   y=0;let j=0
   for(const k of keys(r,!match)){
    j++;const q=skip(()=>read(k))
    if(q==null||type(q)!=type(v))continue
    const c=cmp(q,v)
    if(mode&&c*mode>0)break
    if(mode||!c)y=j
    if(!mode&&y)break
   }
   if(!y)fail(5)
   if(match)return y
  }
  return read(s+32*(y-1)+x-1)
 }
 for(const line of fs.readFileSync(I+'/'+id+'/workbook.txt','utf8').split('\n')){
  if(!line)continue
  const [r,s]=line.split('\t'),k=key(r)
  if(s[0]!='='){
   const v=s[0]=="'"?s.slice(1):s=='TRUE'?true:s=='FALSE'?false:/^-?\d+(\.\d+)?$/.test(s)?+s:s
   book[k]=()=>v;continue
  }
  out.push(r)
  const refs=deps[k]=[],tokens=s.slice(1).match(token)
  let j=0
  function parse(p=1){
   const t=tokens[j++];let a
   if(t=='(')a=parse(),j++
   else if(t=='-'||t=='+'){const b=parse(7);a=t=='-'?()=>-num(b()):()=>b()}
   else if(t[0]=='"')a=()=>t.slice(1,-1).replaceAll('""','"')
   else if(/^\d/.test(t))a=()=>+t
   else if(tokens[j]=='('){
    const args=[]
    if(tokens[++j]!=')')do{args.push(parse())}while(tokens[j++]==',');else j++
    const i=names.indexOf(t.toUpperCase())
    a=()=>call(i,args)
   }else if(/^\$?[A-Z]\$?[1-9]\d*(?::|$)/.test(t)){
    const [u,v=u]=t.replaceAll('$','').split(':').map(key),x=u%32,y=v%32
    const s=32*Math.min(u>>5,v>>5)+Math.min(x,y)
    a=t.includes(':')?()=>fail(0):()=>read(s)
    refs.push(a.r=[s,1+Math.abs(x-y),1+Math.abs((u>>5)-(v>>5))])
   }else a=()=>t.toUpperCase()=='TRUE'||(t.toUpperCase()=='FALSE'?false:fail(3))
   for(let i;level[i=ops.indexOf(tokens[j])]>=p;){
    j++;const left=a,right=i==12?null:parse(+level[i]+1)
    a=()=>binary(i,left,right)
   }
   return a
  }
  const run=parse();let ready,v,e
  book[k]=()=>{
   if(!ready)try{ready=true;v=run()}catch(n){e=n}
   return e===undefined?v:fail(e)
  }
 }
 for(const r of out){
  const root=key(r),seen=new Set()
  function cyclic(k){
   if(!deps[k]||seen.has(k))return false
   seen.add(k)
   for(const r of deps[k])for(const j of keys(r))if(j==root||cyclic(j))return true
   return false
  }
  if(cyclic(root))book[root]=()=>fail(6)
 }
 const dir=O+'/'+id
 fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync(dir+'/values.txt',out.map(r=>{
  let v
  try{const x=read(key(r));v=type(x)=='string'?JSON.stringify(x):type(x)=='boolean'?str(x):x??0}
  catch(e){v=error[e];if(!v)throw e}
  return r+'\t'+v+'\n'
 }).join(''))
}
