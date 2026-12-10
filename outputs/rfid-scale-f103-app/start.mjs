import http from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync,openSync,closeSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),url='http://127.0.0.1:8766';
function health(){return new Promise(resolve=>{
 const req=http.get(url+'/health',res=>{let text='';res.on('data',b=>{text+=b;if(text.length>1000)res.destroy();});res.on('end',()=>{try{resolve(JSON.parse(text).app==='rfid-scale-f103'?'ready':'occupied');}catch{resolve('occupied');}});res.on('error',()=>resolve('occupied'));});
 req.setTimeout(1000,()=>req.destroy());req.on('error',()=>resolve('offline'));
});}
let state=await health();
if(state==='occupied')throw Error('Cong 8766 dang duoc ung dung khac su dung. App chua duoc mo.');
if(state==='offline'){
 const out=openSync(path.join(root,'server.log'),'a'),err=openSync(path.join(root,'server-error.log'),'a');
 const child=spawn(process.execPath,[path.join(root,'server.mjs')],{cwd:root,detached:true,windowsHide:true,stdio:['ignore',out,err]});
 child.on('error',e=>console.error('Khong khoi dong duoc server:',e.message));child.unref();closeSync(out);closeSync(err);
 for(let i=0;i<30;i++){await new Promise(resolve=>setTimeout(resolve,200));state=await health();if(state==='ready')break;}
 if(state!=='ready')throw Error('Khong khoi dong duoc app. Xem server-error.log trong thu muc nay.');
}
const choices=[
 path.join(process.env.ProgramFiles||'C:/Program Files','Google/Chrome/Application/chrome.exe'),
 path.join(process.env['ProgramFiles(x86)']||'C:/Program Files (x86)','Google/Chrome/Application/chrome.exe'),
 path.join(process.env.LOCALAPPDATA||'','Google/Chrome/Application/chrome.exe'),
];
const browser=choices.find(existsSync);
if(!browser)throw Error('Khong tim thay Google Chrome. Cai Chrome roi chay lai START_APP.cmd. App: '+url);
const child=spawn(browser,['--new-window',url],{detached:true,windowsHide:false,stdio:'ignore'});child.on('error',e=>console.error('Hay tu mo Chrome:',url,e.message));child.unref();
console.log('App san sang:',url);
console.log('Da mo Google Chrome. Dong Hercules va ngat reader tren web Nextwaves truoc khi ket noi.');
