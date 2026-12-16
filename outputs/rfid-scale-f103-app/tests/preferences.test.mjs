import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {locale, tr, expiryLabel, itemCount} from '../i18n.js';
import {calibrationStep, calibrationErrors} from '../calibration.js';
import {csv,inventoryMessage} from '../core.js';

const source = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
const root = {lang:'vi',dataset:{}};
globalThis.document = {documentElement:root};

test('appearance restores only supported preferences and tolerates blocked storage',()=>{
  for (const [language,theme,expectedLang,expectedTheme] of [
    ['en','dark','en','dark'],['vi','light','vi','light'],['unknown','invalid','vi','light']
  ]) {
    const document = {documentElement:{dataset:{}}};
    vm.runInNewContext(source('appearance.js'), {document,localStorage:{
      getItem:key=>({'rfid-language':language,'rfid-theme':theme})[key]
    }});
    assert.equal(document.documentElement.lang,expectedLang);
    assert.equal(document.documentElement.dataset.theme,expectedTheme);
  }
  assert.doesNotThrow(()=>vm.runInNewContext(source('appearance.js'), {document,localStorage:{getItem(){throw Error('blocked');}}}));
});

test('runtime messages, calibration and CSV follow the language, user data stays intact',()=>{
  root.lang='en';
  assert.equal(locale(),'en-GB');
  assert.equal(itemCount(1),'1 item');
  assert.equal(itemCount(2),'2 items');
  assert.equal(expiryLabel({className:'soon',days:1}),'Expires tomorrow');
  assert.equal(tr('Reader trả lỗi 07'),'Reader error 07');
  const record={epc:'12345678',weight:1234.5,productName:'Hiệu chuẩn',batch:'Sản phẩm',mode:'demo'};
  assert.match(csv([record],tr),/Product name/);
  assert.match(csv([record],tr),/"Hiệu chuẩn","1234.50","Sản phẩm".*"Simulation"/);
  assert.equal(inventoryMessage(record.epc,record,tr),'EPC 12345678 — Hiệu chuẩn already in stock');
  for (const phrase of [...calibrationErrors.slice(1),...[-1,0,1,2,3,4,5,6,7].flatMap(calibrationStep)]) {
    if(phrase) assert.notEqual(tr(phrase),phrase);
  }
  root.lang='vi';
  assert.equal(tr('Hiệu chuẩn'),'Hiệu chuẩn');
  assert.equal(locale(),'vi-VN');
  assert.match(csv([record],tr),/Tên sản phẩm/);
});

test('populated receipt and shipment tables can change language without changing user fields',()=>{
  const app=source('app.js');
  const functions=['recordStatus','renderHistory','renderShipments'].map(name=>app.split('\n').find(line=>line.startsWith('function '+name+'('))).join('\n');
  const field=()=>({children:[],value:'',append(child){this.children.push(child);},replaceChildren(){this.children=[];},querySelector:field});
  const elements={};
  const $=id=>elements[id]??=field();
  const record={id:'r1',time:'2026-01-01T00:00:00Z',epc:'12345678',weight:10,productName:'Sản phẩm',mode:'demo'};
  const ledger={shipments:[{time:record.time,items:[record],number:'X1'}]};
  const ctx={document:{createElement:field},tr,locale,$,mode:'demo',ledger,records:[record],storedEPCs:new Map(),displayDate:String,fmt:String};
  vm.runInNewContext(functions,ctx);
  for (const [lang,status,action] of [['en','Shipped','View / Reprint'],['vi','Đã xuất','Xem / In lại']]) {
    root.lang=lang;
    vm.runInNewContext('renderHistory();renderShipments();',ctx);
    assert.equal($('records').children[0].children[0].textContent,'Sản phẩm');
    assert.equal($('records').children[0].children[5].textContent,status);
    assert.equal($('shipments').children[0].children.at(-1).children[0].textContent,action);
  }
});
