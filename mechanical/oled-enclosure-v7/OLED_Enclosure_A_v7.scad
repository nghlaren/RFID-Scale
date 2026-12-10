/* RFID SCALE - OLED enclosure A / preliminary mechanical prototype
   Units: mm. Open with OpenSCAD, F5 preview, F6 render, then export STL.
   Source is parametric. Dimensions measured by user; not a production fit.
   Fixed existing PCB / Nation module are NOT moved or represented as new parts.
   Coordinates: X across front; Y toward scale; Z up from scale body bottom.
   Default view shows assembled enclosure on 250 x 300 x 20 scale reference.
   Reference objects use % and are excluded from STL export.
*/

/* [Display / Export] */
part = "assembly"; // [assembly,exploded,body,lid,button_cap,button_retainer,print_layout]
show_scale = true;
show_components = true;
$fn = 48;

/* [Enclosure] */
width = 104;
depth = 33;
angle = 35;
front_height = 8;
edge_radius = 2; // outer edge fillet, inside original bounding wedge
wall = 2.4;
lid_thickness = 2.4;
fit_clearance = 0.3;

/* [OLED - user's measurements] */
oled_pcb_w = 24.8;
oled_pcb_h = 26.9;
oled_active_w = 24.8;
oled_active_h = 16.6;
oled_top_margin = 4.8;
oled_cable_envelope = 9; // total rearward allowance, not board thickness
oled_x = -27;
oled_v = 17;
window_extra = 0.3; // extra on EACH side; check real lit display before final print
oled_front_gap = 0.3;
oled_module_thickness = 3.0; // ASSUMED physical module stack. Measure and adjust!
// V3: THROUGH HOLES ONLY. Provisional pitch, NOT measured on user's module.
oled_hole_pitch_x = 20.8;
oled_hole_pitch_y = 22.9;
oled_hole_d = 2.4; // provisional M2 clearance; verify PCB hole diameter
oled_hole_offset_x = 0;
oled_hole_offset_y = 0;

/* [Buttons - B3F-4055, no daughter PCB] */
button_x1 = 7;
button_x2 = 35;
button_v = 17;
switch_body = 12;
switch_total_height = 7.3; // from seating plane to actuator tip
switch_seat_depth = 12; // behind sloped panel outer plane
button_cap_d = 10;
button_guide_d = 10.6;
cap_flange_d = 13;
cap_flange_thickness = 1.0;
cap_flange_top = -2.8; // 0.4 gap below 2.4-thick panel, before cap lifts
cap_contact_z = -4.5; // 0.2 gap to nominal actuator at -4.7
cap_top_z = 1.2;
button_retainer_offset = 10.5;
retainer_thickness = 2;

/* [Scale / tentative attachment] */
scale_w = 250;
scale_d = 300;
scale_h = 20;
scale_metal_wall = 2.4;
mount_z = 10; // PROVISIONAL: actual 17 mm flat strip location not yet measured
mount_screw_d = 3.4; // M3 clearance, through bolt into scale with washer/nut
ear_width = 12;
ear_thickness = 4; // rounded tip thickness
ear_root_reach = 8; // shallow rear shoulder, matching reference silhouette
ear_blend_steps = 24;
wire_hole_d = 6; // adjust to chosen grommet; do not drill scale from this alone
wire_hole_z = 10;
wire_hole_x = 0;
m2_pilot = 1.7; // tune using print coupon; for plastic-thread screw
m2_clearance = 2.4;

eps = 0.02;
back_height = front_height + depth*tan(angle);
panel_length = depth/cos(angle);
oled_back_z = -wall-oled_front_gap-oled_module_thickness;
active_v = oled_v + oled_pcb_h/2-oled_top_margin-oled_active_h/2;
lid_screw_x = width/2-5;
lid_screw_y1 = 5;
lid_screw_y2 = depth-5;

assert(width>90 && depth>30, "Housing too small for current internal layout");
assert(angle>0 && angle<60, "Unsupported panel angle");
assert(oled_module_thickness+oled_front_gap+wall < oled_cable_envelope,
       "OLED mechanical stack exceeds reserved rear envelope");
assert(oled_top_margin+oled_active_h<=oled_pcb_h, "OLED window outside PCB vertically");
echo("Theoretical back height",back_height,"Rounded maximum height",back_height-edge_radius*(tan(angle)+1/cos(angle)-1),"Panel length",panel_length);
echo("OLED derived bottom margin",oled_pcb_h-oled_top_margin-oled_active_h);
echo("Mount screw centers X",[-width/2-ear_width/2,width/2+ear_width/2],"Z",mount_z);

// Panel-local coordinates: u=X, v=up the slope, n=outward normal.
module on_panel() { translate([0,0,front_height]) rotate([angle,0,0]) children(); }
module box_at(x,y,z,sx,sy,sz) { translate([x-sx/2,y-sy/2,z]) cube([sx,sy,sz]); }
module zhole(x,y,z,d,h) { translate([x,y,z]) cylinder(d=d,h=h); }

// Closed six-face wedge, clockwise from outside (OpenSCAD convention).
module wedge(w,d,h0) {
    h1=h0+d*tan(angle);
    polyhedron(points=[[-w/2,0,0],[w/2,0,0],[w/2,d,0],[-w/2,d,0],
                       [-w/2,0,h0],[w/2,0,h0],[w/2,d,h1],[-w/2,d,h1]],
               faces=[[1,2,3,0],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3],[7,6,5,4]],convexity=10);
}

// Rounded external solid: inward-offset core dilated by radius.
// Full height = theoretical back_height - r*(tan(a)+1/cos(a)-1).
module rounded_outer() {
    r=edge_radius;
    minkowski() {
        translate([0,r,r]) wedge(width-2*r,depth-2*r,
          front_height+r*tan(angle)-r/cos(angle)-r);
        sphere(r=r,$fn=24);
    }
}

module raw_shell() {
    difference() {
        rounded_outer();
        // Open bottom; preserve constant normal thickness at sloping roof.
        translate([0,wall,-eps])
            wedge(width-2*wall,depth-2*wall,
                  front_height+wall*tan(angle)-wall/cos(angle)+eps);
        // Flat bottom lid sits inside shell outline, no projection below Z=0.
        box_at(0,depth/2,-eps,width-2*wall+2*fit_clearance,
               depth-2*wall+2*fit_clearance,lid_thickness+eps);
    }
}

module button_socket(x) {
    // Square sleeve stops at switch seating plane, leaving leads behind free.
    difference() {
        box_at(x,button_v,-switch_seat_depth,15.6,15.6,switch_seat_depth-wall+0.7);
        box_at(x,button_v,-switch_seat_depth-eps,
               switch_body+2*fit_clearance,switch_body+2*fit_clearance,switch_seat_depth-wall+1);
        // Wider upper pocket clears cap flange during its full short travel.
        box_at(x,button_v,-4.4,cap_flange_d+0.6,cap_flange_d+0.6,3);
    }
    for(s=[-1,1]) translate([x+s*button_retainer_offset,button_v,-switch_seat_depth])
        difference() {
            cylinder(d=5.6,h=switch_seat_depth-wall+0.7);
            translate([0,0,-eps]) cylinder(d=m2_pilot,h=16);
        }
}

// V6: shallow, gently flared rear lug. No large triangular side gusset.
// Sampled rounded YZ sections give a smooth outline without expensive hull chains.
function ease(t) = t*t*(3-2*t);
function ear_profile(x) =
    let(x0=width/2-2, xc=width/2+ear_width/2,
        t=min(1,max(0,(x-x0)/(xc-x0))), q=ease(t),
        rr=ear_width/2,
        hh=sqrt(max(0.0001,rr*rr-pow(max(0,x-xc),2))))
    x<=xc ? [depth-ear_root_reach+(ear_root_reach-ear_thickness)*q,
             depth,2+(mount_z-rr-2)*q,24+(mount_z+rr-24)*q]
          : [depth-ear_thickness,depth,mount_z-hh,mount_z+hh];
function ear_ring(x) =
    let(p=ear_profile(x),r=min(0.9,(p[3]-p[2])/2-0.001),
        centers=[[p[0]+r,p[2]+r],[p[1]-r,p[2]+r],
                 [p[1]-r,p[3]-r],[p[0]+r,p[3]-r]])
    [for(c=[0:3],j=[0:5])
       let(a=180+c*90+j*15)
       [x,centers[c][0]+r*cos(a),centers[c][1]+r*sin(a)]];
module gentle_ear() {
    x0=width/2-2;
    xend=width/2+ear_width-0.001;
    ns=ear_blend_steps;
    nr=24;
    pts=[for(i=[0:ns]) each ear_ring(x0+(xend-x0)*i/ns)];
    faces=concat(
       [[for(k=[0:nr-1]) k]],
       [[for(k=[nr-1:-1:0]) ns*nr+k]],
       [for(i=[0:ns-1],k=[0:nr-1]) each
         [[i*nr+k,(i+1)*nr+k,(i+1)*nr+(k+1)%nr],
          [i*nr+k,(i+1)*nr+(k+1)%nr,i*nr+(k+1)%nr]]]);
    polyhedron(points=pts,faces=faces,convexity=10);
}
module mounting_ears() {
    for(side=[-1,1]) difference() {
        if(side==1) gentle_ear();
        else mirror([1,0,0]) gentle_ear();
        translate([side*(width/2+ear_width/2),depth+1,mount_z])
            rotate([90,0,0]) cylinder(d=mount_screw_d,h=ear_root_reach+3);
    }
}

module lid_bosses() {
    // Close tiny enclosed corner slivers where rounded back meets ear roots.
    for(s=[-1,1]) box_at(s*(width/2-wall),depth-wall,lid_thickness,
                         1,1,back_height);
    for(x=[-lid_screw_x,lid_screw_x],y=[lid_screw_y1,lid_screw_y2])
        translate([x,y,lid_thickness]) difference() {
            // Joins side wall; top is limited by overall wedge intersection.
            cylinder(d=7,h=back_height);
            translate([0,0,-eps]) cylinder(d=m2_pilot,h=back_height+1);
        }
}

module body() {
    difference() {
        union() {
            raw_shell();
            intersection() { rounded_outer(); lid_bosses(); }
            on_panel() {
                button_socket(button_x1);
                button_socket(button_x2);
            }
            mounting_ears();
        }
        on_panel() {
            // Screw axes normal to face. No boss or retainer in OLED pocket.
            for(s=[-1,1],t=[-1,1])
                zhole(oled_x+oled_hole_offset_x+s*oled_hole_pitch_x/2,
                      oled_v+oled_hole_offset_y+t*oled_hole_pitch_y/2,
                      -wall-1,oled_hole_d,wall+3);
            box_at(oled_x,active_v,-wall-1,
                   oled_active_w+2*window_extra,oled_active_h+2*window_extra,wall+3);
            for(x=[button_x1,button_x2])
                zhole(x,button_v,-wall-1,button_guide_d,wall+3);
        }
        translate([wire_hole_x,depth+eps,wire_hole_z]) rotate([90,0,0])
            cylinder(d=wire_hole_d,h=wall+2*eps);
    }
}

module lid() {
    difference() {
        translate([0,depth/2,0]) linear_extrude(height=lid_thickness)
            offset(r=1.5) square([width-2*wall-fit_clearance-3,depth-2*wall-fit_clearance-3],center=true);
        for(x=[-lid_screw_x,lid_screw_x],y=[lid_screw_y1,lid_screw_y2]) {
            zhole(x,y,-eps,m2_clearance,lid_thickness+2*eps);
            // Recessed head: select actual screw head <=4.4 dia x 1.5 high.
            zhole(x,y,-eps,4.4,1.5+eps);
        }
    }
}

module cap() {
    union() {
        translate([0,0,cap_contact_z]) cylinder(d=button_cap_d,h=cap_top_z-cap_contact_z);
        translate([0,0,cap_flange_top-cap_flange_thickness])
            cylinder(d=cap_flange_d,h=cap_flange_thickness);
    }
}

module button_retainer() {
    // Horizontal narrow bridge; terminal lanes at Y=+-2.5 remain free.
    difference() {
        union() {
            box_at(0,0,0,2*button_retainer_offset,3,retainer_thickness);
            for(s=[-1,1]) zhole(s*button_retainer_offset,0,0,5.6,retainer_thickness);
        }
        for(s=[-1,1]) zhole(s*button_retainer_offset,0,-eps,m2_clearance,retainer_thickness+2*eps);
    }
}

module reference_scale() {
    %color("Ivory") translate([-scale_w/2,depth,0]) cube([scale_w,scale_d,scale_h]);
    %color([0.08,0.08,0.08]) translate([-scale_w/2+2,depth+2,scale_h])
        cube([scale_w-4,scale_d-4,0.5]);
}

module component_references() {
    // Bounding envelopes only, not exact supplier STEP models.
    %color("DarkGreen") box_at(oled_x,oled_v,oled_back_z,oled_pcb_w,oled_pcb_h,oled_module_thickness);
    %color("Cyan") box_at(oled_x,active_v,-wall+0.1,oled_active_w,oled_active_h,0.2);
    for(x=[button_x1,button_x2]) {
        %color("DimGray") box_at(x,button_v,-switch_seat_depth,12,12,3.5);
        %color("Gold") zhole(x,button_v,-switch_seat_depth+3.5,3.8,switch_total_height-3.5);
    }
}

module assembled(explode=0) {
    color([0.16,0.16,0.17]) body();
    color([0.16,0.16,0.17]) translate([0,0,-explode]) lid();
    on_panel() {
        for(x=[button_x1,button_x2]) {
            color("White") translate([x,button_v,explode]) cap();
            color("Orange") translate([x,button_v,-switch_seat_depth-retainer_thickness-explode]) button_retainer();
        }
        if(show_components) component_references();
    }
    if(show_scale) reference_scale();
}

if(part=="assembly") assembled();
else if(part=="exploded") assembled(16);
else if(part=="body") body();
else if(part=="lid") lid();
else if(part=="button_cap") translate([0,0,-cap_contact_z]) cap();
else if(part=="button_retainer") button_retainer();
else if(part=="print_layout") {
    body();
    translate([0,depth+10,0]) lid();
    for(x=[-15,15]) translate([x,-18,-cap_contact_z]) cap();
    for(x=[-25,25]) translate([x,-55,0]) button_retainer();
}
else assert(false,"Unknown part selector");
