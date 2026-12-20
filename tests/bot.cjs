'use strict';
// Offline contracts only. No Google or Telegram accounts are accessed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const path = require('node:path');
const props = {BOT_TOKEN:'mock', WEB_APP_URL:'https://script.google.com/macros/s/test/exec'};
const messages = [];
let failWrite = false, failReply = false, locked = false, webhook = '';
class Sheet {
  constructor(name) { this.name=name; this.rows=[]; }
  setName(v){this.name=v; return this}
  getLastRow(){return this.rows.length}
  getMaxRows(){return 1000}
  getRange(r,c,h=1) {
    if(typeof r==='string'){
      const [,letter,n] = r.match(/^([A-Z])(\d+)/);
      r = Number(n);
      c = letter.charCodeAt(0)-64;
    }
    const cells = this.rows;
    const sheet = this;
    return {
      getRow(){return r},
      getValue(){return cells[r-1]?.[c-1] ?? ''},
      setValue(v){return this.setValues([[v]])},
      setValues(values){
        if(failWrite) throw Error('write failed');
        values.forEach((vals,i)=>{
          const row = cells[r+i-1] ??= [];
          vals.forEach((val,j)=>row[c+j-1]=val);
        });
        return this;
      },
      getNextDataCell(){return sheet.getRange(cells.findLastIndex(row=>row?.[c-1])+1,c)},
      createTextFinder(pattern) {
        const match = new RegExp(pattern);
        return {
          useRegularExpression(){return this},matchCase(){return this},
          findNext(){
            for(let i=r;i<r+h;i++) if(match.test(cells[i-1]?.[c-1]))return sheet.getRange(i,c);
            return null;
          }
        };
      },
      setWrap(){return this}, setVerticalAlignment(){return this}, setBackground(){return this},
      setFontColor(){return this}, setFontWeight(){return this}, setNumberFormat(){return this}
    };
  }
  setColumnWidth(){return this}
  setRowHeights(){return this}
  setRowHeight(){return this}
  setFrozenRows(){return this}
  hideColumns(index){this.hidden=index}
}
const sheets = [new Sheet('Sheet1')];
const file = {
  getId:()=> 'sheet', getSheets:()=>sheets, getSheetByName:n=>sheets.find(s=>s.name===n),
  insertSheet(n){const s=new Sheet(n);sheets.push(s);return s},setSpreadsheetTimeZone(){}
};
const env = {
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v})},
  LockService:{getScriptLock:()=>({waitLock(){assert.ok(!locked);locked=true},releaseLock(){locked=false}})},
  HtmlService:{createHtmlOutput:s=>s},
  SpreadsheetApp:{getActiveSpreadsheet:()=>file,openById:id=>{assert.equal(id,'sheet');return file},Direction:{UP:1},flush(){}},
  Utilities:{getUuid:crypto.randomUUID,computeHmacSha256Signature:(data,key)=>crypto.createHmac('sha256',key).update(data).digest(),base64EncodeWebSafe:b=>b.toString('base64url')+'='},
  UrlFetchApp:{fetch(url,options){
    const body = JSON.parse(options.payload);
    let result = true;
    switch(url.split('/').pop()) {
      case 'getMe':result={username:'iloyouTestBot'};break;
      case 'setWebhook':webhook=body.url;break;
      case 'getWebhookInfo':result={url:webhook,pending_update_count:0};break;
      case 'sendMessage':
        if(failReply) throw Error(url);
        messages.push(body.text);break;
      default:throw Error('unexpected API');
    }
    return {getContentText:()=>JSON.stringify({ok:true,result}), getResponseCode:()=>200};
  }}
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../bot/Code.gs'),'utf8'),env);
env.setup();
env.connectBot();
assert.deepEqual(sheets.map(s=>s.name),['Задание №1','Задача 2']);
assert.equal(sheets[1].hidden,3);
assert.equal(sheets[1].rows[1][5],'https://t.me/iloyouTestBot');
assert.equal(webhook,props.WEB_APP_URL+'/'+props.HOOK_KEY);
const post = (id,text,key=props.HOOK_KEY,type='private') => {
  const update = {update_id:id,message:{text,chat:{id:123,type}}};
  const contents = JSON.stringify(update);
  return env.doPost({pathInfo:key,postData:{contents,length:contents.length}});
};
const email = 'test+nova@example.com';
const entries = ()=>sheets[1].rows.slice(1).filter(row=>row[0]);
post(1,email,'wrong');
post(1,email,props.HOOK_KEY,'group');
env.doPost({pathInfo:props.HOOK_KEY,postData:{contents:'bad'}});
assert.equal(messages.length,0);
post(2,'/start');
assert.match(messages.at(-1),/виден/);
for (const input of ['foo',undefined,'bad@test','a..b@example.com','a@-example.com','=cmd@example.com','a@example.com\nfoo@example.com']) {
  post(3,input);
  assert.match(messages.at(-1),/ещё раз/);
}
assert.equal(entries().length,0);
post(4,' '+email+' ');
assert.equal(entries()[0][0],email);
assert.ok(Number.isFinite(entries()[0][1].getTime()));
assert.match(messages.at(-1),/Готово/);
const count=messages.length;
post(4,email);
assert.equal(messages.length,count);
assert.equal(entries().length,1);
post(5,email);
assert.equal(entries().length,2);
failWrite=true;
post(6,email);
assert.match(messages.at(-1),/Не удалось/);
assert.equal(entries().length,2);
failWrite=false;
failReply=true;
assert.throws(()=>post(7,email),e=>!e.message.includes('mock'));
assert.equal(entries().length,3);
assert.equal(locked,false);
failReply=false;
post(7,email);
assert.match(messages.at(-1),/Готово/);
assert.equal(entries().length,3);
env.setup();
assert.equal(entries().length,3);
post(4,email);
assert.equal(entries().length,3);
post(8,'last@example.com');
assert.equal(entries().length,4);
assert.equal(sheets[1].rows[1][5],'https://t.me/iloyouTestBot');
console.log('OK: setup, webhook, /start, validation, writes, deduplication, retries, failure paths (mocks)');
