// Checkpoint a session as separate blocks. A reopened tab can export the data,
// but cannot resume an interrupted measurement with a different device.
function request(r){
  return new Promise((resolve,reject)=>{
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
}
export async function openCache(){
  const r=indexedDB.open('rfid-tests-v1',1);
  r.onupgradeneeded=()=>{
    r.result.createObjectStore('sessions',{keyPath:'id'});
    r.result.createObjectStore('blocks');
  };
  const db=await request(r);
  const range=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
  let id=null,f=0,h=0,block=0;
  return {
    async list(){
      const rows=await request(db.transaction('sessions').objectStore('sessions').getAll());
      return rows.sort((a,b)=>b.start.localeCompare(a.start));
    },
    write(d){
      if(d.id!==id){id=d.id;f=h=block=0;}
      const tx=db.transaction(['sessions','blocks'],'readwrite');
      const {frames,tags,...meta}=d;
      tx.objectStore('sessions').put(meta);
      if(f<frames.length||h<tags.length){
        tx.objectStore('blocks').put({frames:frames.slice(f),tags:tags.slice(h)},[id,block++]);
        f=frames.length;h=tags.length;
      }
      return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
    },
    async read(id){
      const tx=db.transaction(['sessions','blocks']);
      const [d,pieces]=await Promise.all([request(tx.objectStore('sessions').get(id)),request(tx.objectStore('blocks').getAll(range(id)))]);
      if(!d)throw Error('Không còn dữ liệu phiên.');
      if(d.status==='running'){d.status='stopped';d.reason='Bản lưu tạm. Chưa nhận kết quả cuối phiên.';}
      d.frames=pieces.flatMap(p=>p.frames);d.tags=pieces.flatMap(p=>p.tags);
      return d;
    },
    async remove(id){
      const tx=db.transaction(['sessions','blocks'],'readwrite');
      await Promise.all([request(tx.objectStore('sessions').delete(id)),request(tx.objectStore('blocks').delete(range(id)))]);
    }
  };
}
