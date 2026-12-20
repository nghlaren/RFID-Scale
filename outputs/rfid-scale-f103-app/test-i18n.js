import {isEnglish,tr} from './i18n.js';
import english from './test-translations.js';

// Dynamic messages are built out of fixed phrases and measured values. Use the
// longest matching phrase at word boundaries, never replace parts of an ID.
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const phrases=Object.keys(english).sort((a,b)=>b.length-a.length).map(s=>
  (/^\p{L}/u.test(s)?'(?<![\\p{L}_])':'')+escape(s)+(/\p{L}$/u.test(s)?'(?![\\p{L}_])':''));
const pattern=new RegExp(phrases.join('|'),'gu');
const number=/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d+/g;
function decimal(n){
  return n.replace(/[.,]/g,c=>c===','?'.':',');
}
export function testEnglish(source) {
  const key=source.trim();
  if(!key)return source;
  if(!/\p{L}/u.test(key))return source.replace(number,decimal);
  if(Object.hasOwn(english,key))return source.replace(key,()=>english[key]);
  const general=tr(source);
  if(general!==source)return general;
  // Numbers in the source are formatted with vi-VN. Only convert the gaps
  // between phrases, as translated sentences already use English punctuation.
  let start=0, out='';
  for(const match of source.matchAll(pattern)){
    out+=source.slice(start,match.index).replace(number,decimal)+english[match[0]];
    start=match.index+match[0].length;
  }
  return out+source.slice(start).replace(number,decimal);
}
export const confirmTest=source=>window.confirm(isEnglish()?testEnglish(source):source);

// Only the rendered test panel is localised. Keep the original text of live
// nodes so language changes never restart the session or alter exported data.
const originals=new WeakMap();
export function setTestText(element,value){
  const text=String(value), child=element.firstChild;
  if(child && child===element.lastChild && (originals.get(child)??child.data)===text)return;
  if(text||child)element.textContent=text;
}
export function localizeTests(root) {
  const attrs=['aria-label','title','placeholder'];
  const attributes=new WeakMap();
  function translate(node){
    if(node.nodeType===Node.TEXT_NODE){
      const source=originals.get(node)??node.data;
      const result=isEnglish()?testEnglish(source):source;
      if(node.data!==result){
        if(isEnglish())originals.set(node,source);
        else originals.delete(node);
        node.data=result;
      }
      return;
    }
    if(node.nodeType!==Node.ELEMENT_NODE || node.id==='qaEpc')return;
    for(const attr of attrs){
      if(!node.hasAttribute(attr))continue;
      const map=attributes.get(node)??{};
      const source=map[attr]??node.getAttribute(attr);
      const result=isEnglish()?testEnglish(source):source;
      if(result!==node.getAttribute(attr)){
        map[attr]=source;attributes.set(node,map);
        node.setAttribute(attr,result);
      }
    }
    for(const child of node.childNodes)translate(child);
  }
  // Test controls, history and replay are mounted after initPreferences().
  // Process additions once per batch, including tables built asynchronously.
  const observer=new MutationObserver(refresh);
  function refresh(records=[]){
    observer.disconnect();
    try{
      for(const m of records){
        if(m.type==='characterData')originals.delete(m.target);
        if(m.type==='attributes' && attributes.has(m.target))
          delete attributes.get(m.target)[m.attributeName];
      }
      if(!records.length||records.some(m=>m.target===document.documentElement))translate(root);
      else if(isEnglish())for(const m of records){
        if(m.target.id==='qaEpc')continue;
        if(m.type==='childList')for(const node of m.addedNodes)translate(node);
        else translate(m.target);
      }
    }finally{
      observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
      observer.observe(root,{subtree:true,childList:true,characterData:true,attributeFilter:attrs});
    }
  }
  refresh();
}
