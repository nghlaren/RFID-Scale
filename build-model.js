const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, 'outputs');
fs.mkdirSync(out, {recursive:true});
// All geometry in millimetres. Front is -Y, antenna front is -Y, up is +Z.
const parts=[];
const faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
function box(name,x,y,z,w,d,h,color){
  parts.push({name,color,v:[[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]],faces});
}
box('01_Base_enclosure',-190,-200,15,380,435,55,'#354451');
// Sloped front console rises 30 mm over 60 mm depth.
parts.push({name:'02_Sloped_console',color:'#455865',v:[[-190,-200,70],[190,-200,70],[190,-140,70],[-190,-140,70],[-190,-200,72],[190,-200,72],[190,-140,102],[-190,-140,102]],faces});
box('03_Platform_support',-135,-100,70,270,245,20,'#182630');
box('04_Weighing_platform_340x320',-170,-130,90,340,320,12,'#c5cdd2');
box('05_Rear_left_mount',-130,205,70,24,24,65,'#455865');
box('06_Rear_right_mount',106,205,70,24,24,65,'#455865');
box('07_Antenna_300x250x25',-150,200,120,300,25,250,'#f2f0e8');
// Thin decorative front inset is contained within the 300 x 250 mm antenna envelope.
box('08_Antenna_face',-144,199.5,126,288,0.5,238,'#e5e9e9');
for(const x of [-160,136]) for(const y of [-170,190]) box('Foot_'+x+'_'+y,x,y,0,24,24,15,'#16232a');
function slopePlate(name,x,y,w,d,color,offset){
 const z=yy=>72+(yy+200)*0.5+offset;
 parts.push({name,color,v:[[x,y,z(y)],[x+w,y,z(y)],[x+w,y+d,z(y+d)],[x,y+d,z(y+d)]],faces:[[0,1,2,3]]});
}
slopePlate('09_Display_bezel',-63,-191,126,43,'#142730',0.8);
slopePlate('10_Display_glass',-55,-187,110,35,'#58c4ce',1);
for(let i=0;i<3;i++) slopePlate('Button_'+i,90+i*24,-179,15,15,i===2?'#45b8a7':'#a6b2b8',1);
// A seven-segment sample readout: 0.000. Visual placeholder only.
const segs={0:['a','b','c','d','e','f']};
function digit(x,y){
 const s={a:[2,20,8,2],b:[10,12,2,9],c:[10,2,2,9],d:[2,0,8,2],e:[0,2,2,9],f:[0,12,2,9]};
 for(const k of segs[0]){const [dx,dy,w,d]=s[k];slopePlate('LCD_segment',x+dx,y+dy,w,d,'#123c49',1.2);}
}
[-40,-20,0,20].forEach(x=>digit(x,-181));
slopePlate('LCD_decimal',-25,-181,2,2,'#123c49',1.2);
const colors=[...new Set(parts.map(p=>p.color))];
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).join(' ');
let xml=`<?xml version="1.0" encoding="utf-8"?><COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><contributor><authoring_tool>RFID Scale concept generator</authoring_tool></contributor><created>2026-11-05T00:00:00Z</created><modified>2026-11-05T00:00:00Z</modified><unit name="millimeter" meter="0.001"/><up_axis>Z_UP</up_axis></asset>`;
xml+='<library_effects>'+colors.map((c,i)=>`<effect id="fx${i}"><profile_COMMON><technique sid="common"><lambert><diffuse><color>${rgb(c)} 1</color></diffuse></lambert></technique></profile_COMMON></effect>`).join('')+'</library_effects>';
xml+='<library_materials>'+colors.map((c,i)=>`<material id="mat${i}" name="Color${i}"><instance_effect url="#fx${i}"/></material>`).join('')+'</library_materials>';
xml+='<library_geometries>'+parts.map((p,i)=>{let tri=p.faces.flatMap(f=>f.length===4?[f[0],f[1],f[2],f[0],f[2],f[3]]:f);return `<geometry id="g${i}" name="${p.name}"><mesh><source id="s${i}"><float_array id="a${i}" count="${p.v.length*3}">${p.v.flat().join(' ')}</float_array><technique_common><accessor source="#a${i}" count="${p.v.length}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source><vertices id="v${i}"><input semantic="POSITION" source="#s${i}"/></vertices><triangles material="surface" count="${tri.length/3}"><input semantic="VERTEX" source="#v${i}" offset="0"/><p>${tri.join(' ')}</p></triangles></mesh></geometry>`;}).join('')+'</library_geometries>';
xml+='<library_visual_scenes><visual_scene id="Scene" name="RFID_Scale">'+parts.map((p,i)=>`<node id="n${i}" name="${p.name}"><instance_geometry url="#g${i}"><bind_material><technique_common><instance_material symbol="surface" target="#mat${colors.indexOf(p.color)}"/></technique_common></bind_material></instance_geometry></node>`).join('')+'</visual_scene></library_visual_scenes><scene><instance_visual_scene url="#Scene"/></scene></COLLADA>';
fs.writeFileSync(path.join(out,'RFID_Scale_Concept.dae'),xml);
fs.writeFileSync(path.join(out,'geometry.json'),JSON.stringify(parts,null,2));
// Native SketchUp Desktop creator, with separate groups, scene and dimensions.
let rb=`# encoding: UTF-8\n# Load from SketchUp Desktop Ruby Console. Dimensions in mm.\nmodule RFIDScaleConcept\n def self.build\n model=Sketchup.active_model\n model.start_operation('Create RFID Scale Concept',true)\n root=model.entities.add_group\n root.name='RFID Scale Concept - antenna 300 x 250 mm'\n`;
parts.forEach((p,i)=>{
 rb+=` g=root.entities.add_group\n g.name=${JSON.stringify(p.name)}\n mat=model.materials.add('RFID_${i}')\n mat.color=Sketchup::Color.new(${[1,3,5].map(j=>parseInt(p.color.slice(j,j+2),16)).join(',')})\n pts=${JSON.stringify(p.v)}.map{|a| Geom::Point3d.new(*a.map{|v| v.mm})}\n`;
 p.faces.forEach(f=>{rb+=` f=g.entities.add_face(${f.map(j=>`pts[${j}]`).join(',')})\n f.material=mat; f.back_material=mat if f\n`;});
});
rb+=` dims=root.entities.add_group\n dims.name='Dimensions - mm'\n [[[ -150,200,370],[150,200,370],[0,0,45]],[[150,200,120],[150,200,370],[55,0,0]],[[-170,-130,102],[170,-130,102],[0,-40,0]]].each do |a,b,o|\n dims.entities.add_dimension_linear(Geom::Point3d.new(*a.map{|v|v.mm}),Geom::Point3d.new(*b.map{|v|v.mm}),Geom::Vector3d.new(*o.map{|v|v.mm}))\n end\n model.options['UnitsOptions']['LengthUnit']=2\n model.options['UnitsOptions']['LengthFormat']=0\n model.active_view.camera=Sketchup::Camera.new([800.mm,-1100.mm,800.mm],[0,0,180.mm],[0,0,1])\n model.active_view.zoom_extents\n model.pages.add('RFID - Perspective')\n model.commit_operation\n root\n rescue => e\n model.abort_operation\n raise e\n end\nend\nRFIDScaleConcept.build\n`;
fs.writeFileSync(path.join(out,'RFID_Scale_SketchUp.rb'),rb);
// Vector orthographic isometric preview from exactly the exported geometry.
const project=([x,y,z])=>[480+0.85*(x+0.60*y),635+0.85*(0.34*x-0.55*y-z)];
const normal=(a,b,c)=>{let u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
let surfaces=[];
parts.forEach(p=>p.faces.forEach(f=>{const vs=f.map(i=>p.v[i]),n=normal(...vs);if(n[0]*0.6-n[1]+n[2]*0.75<=0)return;surfaces.push({vs,color:p.color,depth:vs.reduce((s,v)=>s+v[0]*0.6-v[1]+v[2]*0.75,0)/vs.length});}));
surfaces.sort((a,b)=>a.depth-b.depth);
let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="850" viewBox="0 0 1100 850"><rect width="1100" height="850" fill="#f5f7fa"/><text x="54" y="57" font-family="Arial" font-size="30" font-weight="bold" fill="#203746">RFID SCALE / CONCEPT 01</text><text x="54" y="88" font-family="Arial" font-size="17" fill="#5a6e7b">Antenna 300 × 250 mm · vertical · small front display</text>`;
svg+=surfaces.map(s=>`<polygon points="${s.vs.map(project).map(p=>p.join(',')).join(' ')}" fill="${s.color}" stroke="#52616a" stroke-width="0.8" stroke-linejoin="round"/>`).join('');
svg+=`<g font-family="Arial" fill="#203746"><text x="800" y="240" font-size="20">300 × 250 mm</text><text x="800" y="268" font-size="16">Antenna face at 90°</text><path d="M 795 275 L 710 295" fill="none" stroke="#203746"/><text x="60" y="395" font-size="20">340 × 320 mm</text><text x="60" y="422" font-size="16">Weighing platform</text><path d="M 215 430 L 295 470" fill="none" stroke="#203746"/><text x="735" y="635" font-size="20">Small tilted display</text><path d="M 730 640 L 485 648" fill="none" stroke="#203746"/><text x="54" y="780" font-size="16">Overall: 380 W × 435 D × 370 H mm. Antenna thickness assumed: 25 mm.</text><text x="54" y="809" font-size="15">Concept geometry only. Internal electronics and weighing mechanism are not detailed.</text></g></svg>`;
fs.writeFileSync(path.join(out,'RFID_Scale_Preview.svg'),svg);
console.log(JSON.stringify({parts:parts.length,output:out,antenna_mm:[300,25,250],overall_mm:[380,435,370]},null,2));

