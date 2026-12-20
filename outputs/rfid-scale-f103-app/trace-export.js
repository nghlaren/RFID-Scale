import {V1,filterSummary,replayTrace,compareSteps,maskName,eventName} from './trace-v0.js';

// B is the selected offline run. The board's original B is retained separately.
const steps=['Bước','Tải (g)','Thao tác','Tay rời · PC (ms)','Đầu giữ F103 (ms)','Cuối giữ F103 (ms)',
  'Từ thứ tự','Đến thứ tự','Số mẫu','TB ADC','SD ADC','P–P ADC','TB V0 (g)','SD V0 (g)','P–P V0 (g)',
  'Khóa V0 (ms)','Số lần mở V0','TB B (g)','SD B (g)','P–P B (g)','Khóa B (ms)','Số lần mở B','Khác cờ (mẫu)'];
const frames=['Bước','PC (ms)','F103 (ms)','Mẫu ADC','Thứ tự','Lượt giữ','ADC thô','Nền (ADC)','K (count/g)',
  'TB 8 (ADC)','Dốc TB (ADC/s)','V0 (g)','P–P (g)','Khóa V0','V0 lúc khóa (g)','Sự kiện V0',
  'V0 phát lại (g)','Cờ phát lại','B phát lại (g)','Khóa B','B lúc khóa (g)','Sự kiện B','Đối chiếu',
  'B F103 (g)','Cờ B F103','B chốt F103 (g)','Sự kiện B F103','Cờ gốc','Ô vòng','Lần TARE','Lần CAL','CAL','Mã luồng','Mã thử F103'];
export function traceSheets(d,mask){
  const source=replayTrace(d,mask);
  let lastMean;
  const records=source.rows.map(({x,result:q,fault},i)=>{
    const mean=i>=7&&!fault?d.frames.slice(i-7,i+1).reduce((s,p)=>s+p.raw,0)/8:null;
    const rate=mean==null||lastMean==null?null:(mean-lastMean)*1000/((x.ms-d.frames[i-1].ms)>>>0);
    lastMean=mean;
    return [x.step,x.t,x.ms,x.sample,x.ordinal,x.hold,x.raw,x.zero,x.factor,
      mean,rate,x.mean,x.pp,+!!(x.flags&4),x.flags&4?x.lockValue:null,eventName(x.event),
      q?.a.value,q?+q.a.locked:null,q?.b.value,q?+q.b.locked:null,q?.b.locked?q.b.held:null,
      q?eventName(q.b.event):null,fault||(q?'Khớp':'Khởi tạo'),
      x.trialValue,+!!(x.flags&8),x.flags&8?x.trialLock:null,eventName(x.trialEvent),x.flags,x.slot,x.tare,x.revision,x.calState,x.token,x.mask];
  });
  const pairs=compareSteps(d,source);
  const rows=pairs.map(({r,a,b,raw,diff})=>[r.step,r.g,r.title,r.confirmedAt,r.beginMs,r.endMs,
    r.first,r.last,r.n,raw.mean,raw.sd,raw.pp,a.mean,a.sd,a.pp,a.locked,a.releases,b.mean,b.sd,b.pp,b.locked,b.releases,diff]);
  const headers=steps.slice(),notes=[];
  if(mask===V1){
    headers.push('Δ V0 (ADC)','Δ V1 (ADC)','Mở giữ V0','Mở giữ V1','TB V1 − V0 (ADC tải)');
    for(const [i,{a,b}] of pairs.entries()){
      rows[i].push(a.jitter,b.jitter,a.during,b.during,(b.mean-a.mean)*Math.abs(d.frames[0].factor));
    }
    const m=filterSummary(pairs);
    notes.push(['V1','Chỉ nhánh B','Trung bình ba số đọc V0 khi P–P dưới 2,5 g. Giữ nguyên thuật toán vận hành.'],
      ['Δ (ADC)','Sau giây đầu','SD mẫu của chênh lệch hai số đọc liên tiếp trong lúc giữ, quy về số đếm ADC.'],
      ['Mở giữ','Số lần','Chỉ khi giữ. Chênh TB 5 s cuối quy về ADC, dương theo chiều tăng tải.']);
    if(d.status==='pass'&&!source.error&&m&&pairs.length===d.total){
      notes.push(['Đánh giá lọc','Thử nghiệm',m.message],
        ['Trung vị Δ V0 (ADC)',m.a],['Trung vị Δ V1 (ADC)',m.b],
        ['Mức giảm Δ (%)',m.change,'100 × (1 − trung vị V1 / trung vị V0). Âm nghĩa là tăng.'],
        ['Bước giảm Δ',m.better+'/'+pairs.length],['Số mở giữ V0 / V1',m.holdA+' / '+m.holdB],
        ['Bước chậm / mất khóa',m.late],['Bước mở thêm',m.extra]);
    }
  }
  return {steps:headers,frames,records,rows,notes:[
    ...notes,
    ['B phát lại trên PC',mask,maskName(mask)],
    ['Đối chiếu phát lại',source.error?'Lỗi':d.status==='pass'?'Khớp':'Một phần',source.error||'Kiểm tra V0 và B gốc với firmware. B phát lại tùy chọn không đổi dữ liệu gốc.'],
    ['Dốc TB','ADC/s','Chênh trung bình 8 mẫu ADC liên tiếp chia cho khoảng thời gian, chỉ để phân tích.'],
    ['Mở khóa','Lệch / dao động','Lệch so với số đã khóa hoặc P–P vượt dải giữ. Không tính mẫu khởi tạo.'],
    ['Thời gian PC','ms từ đầu phiên','Tay rời là lúc bấm xác nhận. Dùng thời gian F103 để tính khoảng đo.']
  ]};
}
