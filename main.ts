const fs = require('node:fs');
const {MAKEFUN_INPUT_DIR:input='/input',MAKEFUN_OUTPUT_DIR:output='/output'}=process.env;
const fail = code => { throw code; };
const type = x => typeof x;
const checked = x => isFinite(x) ? x : fail(2);
function number(x) {
  if (type(x) !== 'string') return +x;
  const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(%?)\s*$/i.exec(x);
  return m ? +m[1] / (m[2] ? 100 : 1) : fail(0);
}
const text = x => x === null ? '' : type(x) === 'boolean' ? String(x).toUpperCase()
  : type(x) === 'number' ? String(+x.toPrecision(15)) : x;
const truth = x => type(x) !== 'string' ? !!x : /^true$/i.test(x) || (/^false$/i.test(x) ? false : fail(0));
const rank = x=>'nsb'.indexOf(type(x)[0]);
const errors=['#VALUE!','#DIV/0!','#NUM!','#NAME?','#REF!','#N/A','#CIRC!'];
function compare(a,b) {
  a ??= [0,'',false][rank(b)];
  b ??= [0,'',false][rank(a)];
  const difference = rank(a)-rank(b);
  if (difference) return difference;
  if (type(a)==='string') [a,b]=[a.toLowerCase(),b.toLowerCase()];
  return (a>b)-(a<b);
}

const operators = '= <> < > <= >= & + - * / ^ %'.split(' ');
const precedence = [1,1,1,1,1,1,2,3,3,4,4,5,6];
const names = 'SUM AVERAGE MIN MAX COUNT CONCAT IF LEFT RIGHT LEN DATE YEAR MONTH DAY INDEX MATCH VLOOKUP'.split(' ');
const lexer = /"(?:[^"]|"")*"|\$?[A-Z]\$?[1-9]\d{0,2}(?::\$?[A-Z]\$?[1-9]\d{0,2})?(?![\w.(])|[a-zA-Z_][\w.]*|\d+(?:\.\d+)?|<>|[<>]=|[-+*/^&=<>%(),]/g;
const key = s => 32*s.slice(1)+s.charCodeAt(0)-65;
const rectangle = ([s,w,h]) => Array.from({length:w*h},(_,j)=>s+j%w+32*(j/w|0));
const bounds = (a,b=a) => [32*Math.min(a>>5,b>>5)+Math.min(a%32,b%32),1+Math.abs(a%32-b%32),1+Math.abs((a>>5)-(b>>5))];
const range = a => Array.isArray(a) && a[0]===':' && a[1];
const day = 864e5, epoch = 25569;
const valid = x => x>=61 && x<=2958465;
function attempt(f) { try { return f(); } catch (e) { if (type(e)!=='number') throw e; } }

function parse(source,refs) {
  const tokens=source.match(lexer);
  let at=0;
  function expr(min=1) {
    const t=tokens[at++];
    let a;
    if (t==='(') { a=expr(); at++; }
    else if (t==='+'||t==='-') a=[t==='-'?-2:-3,expr(7)];
    else if (t[0]==='"') a=t.slice(1,-1).replaceAll('""','"');
    else if (/^\d/.test(t)) a=+t;
    else if (tokens[at]==='(') {
      const fn=names.indexOf(t.toUpperCase());
      a=[fn<0?-1:fn+13];
      at++;
      if (tokens[at]===')') at++;
      else do { a.push(expr()); } while (tokens[at++]===',');
    } else if (/^\$?[A-Z]\$?[1-9]\d*(?::|$)/.test(t)) {
      const rect=bounds(...t.replaceAll('$','').split(':').map(key));
      refs.push(rect);
      a=[':',rect,t.includes(':')];
    } else a=/^(TRUE|FALSE)$/i.test(t)?t.toUpperCase()==='TRUE':[-1];
    for (let op; precedence[op=operators.indexOf(tokens[at])]>=min;) {
      at++;
      a=op===12?[op,a]:[op,a,expr(precedence[op]+1)];
    }
    return a;
  }
  return expr();
}

for (const id of fs.readdirSync(input)) {
const dir=output+'/'+id, book=[], refs=[], formulas=[];
const read=k=>book[k]?.()??null, int=a=>Math.trunc(number(ev(a)));
function ev(node) {
  if (!Array.isArray(node)) return node;
  const [op,a,b,c,d]=node;
  if (op===':') return b?fail(0):read(a[0]);
  if (op<0) return op===-1?fail(3):op===-2?-number(ev(a)):ev(a);
  if (op<13) {
    const v=ev(a);
    if (op<6) {
      const s=compare(v,ev(b));
      return [!s,!!s,s<0,s>0,s<=0,s>=0][op];
    }
    if (op===6) return text(v)+text(ev(b));
    const x=number(v);
    if (op===12) return x/100;
    const y=number(ev(b));
    if (op===10&&!y || op===11&&!x&&y<0) return fail(1);
    if (op===11&&!x&&!y) return fail(2);
    return checked(op===7?x+y:op===8?x-y:op===9?x*y:op===10?x/y:x**y);
  }
  const fn=op-13;
  if (fn<6) {
    const items=[], count=fn===4, concat=fn===5;
    for (const arg of node.slice(1)) {
      const rect=range(arg);
      const get = rect ? read : ev;
      for (const key of rect ? rectangle(rect) : [arg]) {
        const x = count ? attempt(() => get(key)) : get(key);
        if (concat) items.push(text(x));
        else if (type(x)==='number') items.push(x);
        else if (!rect&&!count) items.push(number(x));
        else if (!rect&&x!=null&&attempt(()=>number(x))!==undefined) items.push(1);
      }
    }
    if (concat || count) return concat ? items.join('') : items.length;
    if (fn>1) return items.length?Math[fn===2?'min':'max'](...items):0;
    return checked(items.reduce((x,y)=>x+y,0)/(fn?items.length||fail(1):1));
  }
  const n=node.length-1;
  if (n>4||!['23','12','12','1','3','1','1','1','23','23','34'][fn-6].includes(n)) return fail(0);
  if (fn===6) return truth(ev(a))?ev(b):n===3?ev(c):false;
  if (fn<10) {
    const s=text(ev(a)), k=n===2?int(b):1;
    if (k<0) return fail(0);
    return fn===9?s.length:fn===7?s.slice(0,k):k?s.slice(-k):'';
  }
  if (fn===10) {
    const y=int(a), x=Date.UTC(y,int(b)-1,int(c))/day+epoch;
    return y>=1900&&y<=9999&&valid(x)?x:fail(2);
  }
  if (fn<14) {
    const x=Math.floor(number(ev(a)));
    if (!valid(x)) return fail(2);
    const d=new Date((x-epoch)*day);
    return [d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate()][fn-11];
  }
  const index=fn===14, match=fn===15, v=index?0:ev(a);
  if (v===null) return fail(5);
  const [s,w,h]=range(index?a:b)||fail(0);
  let y=index?int(b):1, x=!index&&!match||index&&n===3?int(c):1;
  const mode=index?0:match?n===3?Math.sign(int(c)):1:+(n===3||truth(ev(d)));
  if (index&&n===2&&h===1&&w>1) [x,y]=[y,1];
  if (x<1||y<1) return fail(0);
  if (x>w||y>h) return fail(4);
  if (index) return read(s+32*(y-1)+x-1);
  if (match&&w>1&&h>1) return fail(5);
  let position=0, found=0;
  for (const k of rectangle([s,match?w:1,h])) {
    position++;
    const q=attempt(()=>read(k));
    if (q==null||type(q)!==type(v)) continue;
    const c=compare(q,v);
    if (mode&&c*mode>0) break;
    if (!c||mode) found=position;
    if (!mode&&found) break;
  }
  return found?match?found:read(s+32*(found-1)+x-1):fail(5);
}
for (const line of fs.readFileSync(input+'/'+id+'/workbook.txt','utf8').split('\n')) {
  if (!line) continue;
  const [ref,s]=line.split('\t'), k=key(ref);
  if (!s.startsWith('=')) {
    const v=s[0]==="'"?s.slice(1):s==='TRUE'||s==='FALSE'?s==='TRUE':/^-?\d+(\.\d+)?$/.test(s)?+s:s;
    book[k]=()=>v;
    continue;
  }
  formulas.push(ref);
  const tree=parse(s.slice(1),refs[k]=[]);
  let done=false, value, error;
  book[k]=()=>{
    if (!done) {
      done=true;
      try { value=ev(tree); } catch (e) { error=e; }
    }
    return error===undefined?value:fail(error);
  };
}
for (const ref of formulas) {
  const root=key(ref), seen=new Set();
  const reaches=k=>refs[k]&&!seen.has(k)&&(seen.add(k),refs[k].some(r=>rectangle(r).some(i=>i===root||reaches(i))));
  if (reaches(root)) book[root]=()=>fail(6);
}
let answer='';
for (const ref of formulas) {
  let s;
  try {
    const v=read(key(ref));
    s=type(v)==='string'?JSON.stringify(v):type(v)==='boolean'?text(v):v??0;
  } catch (e) {
    s=errors[e];
    if (!s) throw e;
  }
  answer+=ref+'\t'+s+'\n';
}
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(dir+'/values.txt',answer);
}
