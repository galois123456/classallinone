import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM,VirtualConsole} from 'jsdom';
const shell=readFileSync(new URL('../src/editor.html',import.meta.url),'utf8');
const names=['journal','integrated','macro','helper','assessment'];
const curved='‘10대에게 권하는 의학(예병일)’을 읽고 “수학” 서평을 작성함. f′(x), x″, `x`\n다음 줄';
const plain='\'10대에게 권하는 의학(예병일)\'을 읽고 "수학" 서평을 작성함. f′(x), x″, `x`\n다음 줄';
function load(t,name){
 const errors=[],copied=[];const html=Buffer.from(shell.match(new RegExp(name+":'([^']+)'"))[1],'base64').toString();
 const d=new JSDOM(html,{url:'https://records.example.com',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new VirtualConsole().on('jsdomError',e=>{if(e.type!=='css parsing')errors.push(e.message)}),beforeParse(w){w.__dispose=w.close.bind(w);w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.confirm=()=>true;w.alert=()=>{};w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.matchMedia=q=>({matches:false,media:q,addEventListener(){},removeEventListener(){},addListener(){}});w.ResizeObserver=class{observe(){}disconnect(){}unobserve(){}};w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async text=>copied.push(text)},configurable:true});}});
 t.after(()=>{assert.deepEqual(errors,[]);d.window.__dispose()});return{w:d.window,doc:d.window.document,copied};
}
function edit(w,input,text,extra={}){input.value=text;input.dispatchEvent(new w.InputEvent('input',{bubbles:true,...extra}));}
function seedIntegrated(w,text=curved){const s=w.recordApp.getState(),c=s.sheets[0];c.activities=[{id:'book',title:'수학도서 서평쓰기'}];c.students=[{id:'student-a',number:'20201',name:'가상학생',activityTexts:{book:text},activityDone:{book:true},mergedText:text,mergedSourceSignature:'',done:false,selected:false},{id:'student-b',number:'20202',name:'다른학생',activityTexts:{book:'그대로 유지'},activityDone:{book:false},mergedText:'',done:false}];w.recordApp.setState(s);return c.id;}
for(const name of names)test(name+': typing and paste normalize quotes before editor handlers while preserving caret, Korean and math primes',t=>{
 const{w,doc}=load(t,name),n=doc.createElement('textarea');doc.body.append(n);let observed;n.addEventListener('input',()=>observed=n.value);n.value=curved;n.focus();n.setSelectionRange(9,18,'backward');n.dispatchEvent(new w.InputEvent('input',{bubbles:true,inputType:'insertFromPaste'}));assert.equal(n.value,plain);assert.equal(observed,plain);assert.equal(n.selectionStart,9);assert.equal(n.selectionEnd,18);assert.equal(n.selectionDirection,'backward');assert.equal(w.RecordPlainQuotes.normalize(plain),plain);assert.equal(w.RecordPlainQuotes.normalize('‚‛＇ „‟＂'),"''' \"\"\"");
 const password=doc.createElement('input');password.type='password';doc.body.append(password);edit(w,password,curved);assert.equal(password.value,curved.replaceAll('\n','')); 
});
test('Korean composition is untouched until completion, then sends normalized text to application handlers',t=>{
 const{w,doc}=load(t,'integrated');seedIntegrated(w,'이전 기록');const input=doc.querySelector('[data-activity-id="book"] textarea');input.dispatchEvent(new w.CompositionEvent('compositionstart',{bubbles:true}));edit(w,input,curved,{isComposing:true});assert.equal(input.value,curved);input.dispatchEvent(new w.CompositionEvent('compositionend',{bubbles:true,data:'함'}));assert.equal(input.value,plain);assert.equal(w.recordApp.getState().sheets[0].students[0].activityTexts.book,plain);
});
test('existing saved activity and merged text copy as straight quotes; stored originals are not bulk rewritten',async t=>{
 const{w,doc,copied}=load(t,'integrated');seedIntegrated(w);doc.querySelector('[data-activity-id="book"] .copy-btn').click();doc.querySelector('[data-activity-id="merged"] .copy-btn').click();await Promise.resolve();assert.deepEqual(copied,[plain,plain]);const s=w.recordApp.getState();assert.equal(s.sheets[0].students[0].activityTexts.book,curved);assert.equal(s.sheets[0].students[0].mergedText,curved);assert.equal(s.sheets[0].students[1].activityTexts.book,'그대로 유지');
});
test('normalized activity and merged edits update byte counts, save/reload, and retain the existing undo operation',t=>{
 const{w,doc}=load(t,'integrated');seedIntegrated(w,'이전 기록');let row=doc.querySelector('[data-activity-id="book"]'),input=row.querySelector('textarea');input.focus();edit(w,input,curved);assert.equal(w.recordApp.getState().sheets[0].students[0].activityTexts.book,plain);assert.equal(row.querySelector('.byte-count').textContent,String(w.calculateBytes(plain)));assert.equal(w.calculateBytes(curved)-w.calculateBytes(plain),8);row.querySelector('.undo-btn').click();assert.equal(w.recordApp.getState().sheets[0].students[0].activityTexts.book,'이전 기록');
 row=doc.querySelector('[data-activity-id="merged"]');edit(w,row.querySelector('textarea'),curved);assert.equal(w.recordApp.getState().sheets[0].students[0].mergedText,plain);assert.equal(row.querySelector('.byte-count').textContent,String(w.calculateBytes(plain)));w.recordApp.save();const stored=JSON.parse(w.localStorage.getItem(w.recordApp.storageKey));assert.equal(stored.sheets[0].students[0].mergedText,plain);w.recordApp.setState(stored);assert.equal(doc.querySelector('[data-activity-id="merged"] textarea').value,plain);
});
test('merging older activities creates normalized text while source signatures and other student data remain valid',t=>{
 const{w,doc}=load(t,'integrated');seedIntegrated(w);doc.querySelector('[data-activity-id="merged"] .merge-one-btn').click();const s=w.recordApp.getState(),sheet=s.sheets[0],st=sheet.students[0];assert.equal(st.mergedText,plain);assert.equal(st.activityTexts.book,curved);assert.equal(w.isMergedStale(sheet,st),false);assert.equal(sheet.students[1].activityTexts.book,'그대로 유지');
});
for(const name of ['journal','integrated','macro','helper'])test(name+': clipboard API and fallback receive identical plain text',async t=>{
 const{w,doc,copied}=load(t,name),copy=name==='journal'?w.copy:w.copyText;assert.equal(typeof copy,'function');await copy(curved);assert.equal(copied.at(-1),plain);w.navigator.clipboard.writeText=async()=>{throw Error('permission denied')};let fallback;doc.execCommand=command=>{assert.equal(command,'copy');const selected=[...doc.querySelectorAll('textarea')].find(n=>n.style.position==='fixed'&&n.selectionStart===0&&n.selectionEnd===plain.length);fallback=selected?.value;return true};await copy(curved);assert.equal(fallback,plain);
});
test('keyboard and context-menu copy normalize existing selected text without changing the source value',t=>{
 const{w,doc}=load(t,'journal'),input=doc.createElement('textarea');input.value=curved;doc.body.append(input);input.focus();input.select();let result;const e=new w.Event('copy',{bubbles:true,cancelable:true});Object.defineProperty(e,'clipboardData',{value:{setData(type,text){assert.equal(type,'text/plain');result=text}}});input.dispatchEvent(e);assert.equal(e.defaultPrevented,true);assert.equal(result,plain);assert.equal(input.value,curved);
 const p=doc.createElement('p');p.textContent=curved;doc.body.append(p);input.blur();const selection=w.getSelection(),range=doc.createRange();range.selectNodeContents(p);selection.removeAllRanges();selection.addRange(range);const native=new w.Event('copy',{bubbles:true,cancelable:true});Object.defineProperty(native,'clipboardData',{value:{setData:(_,text)=>result=text}});p.dispatchEvent(native);assert.equal(result,plain);assert.equal(p.textContent,curved);
});
test('macro generation normalizes older templates and variable values while preserving math symbols',t=>{
 const{w}=load(t,'macro'),q={template:'‘{책}’을 읽고 “{활동}”에 참여함. f′(x)',variables:{책:{type:'short'},활동:{type:'short'}},students:[]},s={values:{책:'의학',활동:'“서평”'}};q.students=[s];assert.equal(w.gen(s,q).text,"'의학'을 읽고 \"\"서평\"\"에 참여함. f′(x)");
});

test('paste and beforeinput insertion normalize before storage, preserve surrounding text and leave history restoration alone',t=>{
 const{w,doc}=load(t,'integrated');seedIntegrated(w,'앞 뒤');const n=doc.querySelector('[data-activity-id="book"] textarea');n.focus();n.setSelectionRange(2,2);const paste=new w.Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(paste,'clipboardData',{value:{getData:()=> '‘책’'}});n.dispatchEvent(paste);assert.equal(paste.defaultPrevented,true);assert.equal(n.value,"앞 '책'뒤");assert.equal(w.recordApp.getState().sheets[0].students[0].activityTexts.book,n.value);
 n.setSelectionRange(0,0);const before=new w.InputEvent('beforeinput',{bubbles:true,cancelable:true,inputType:'insertText',data:'“'});n.dispatchEvent(before);assert.equal(before.defaultPrevented,true);assert.equal(n.value,'"앞 \'책\'뒤');
 n.value='‘기존 원문’';n.dispatchEvent(new w.InputEvent('input',{bubbles:true,inputType:'historyUndo'}));assert.equal(n.value,'‘기존 원문’');assert.equal(w.recordApp.getState().sheets[0].students[0].activityTexts.book,'‘기존 원문’');
});

test('fullwidth characters and spaces normalize without altering mathematics',t=>{const{w}=load(t,'integrated');assert.equal(w.RecordPlainQuotes.normalize('Ａ１，　Ｂ２！、。 ①²′−×'), 'A1, B2!,. ①²′−×')});
