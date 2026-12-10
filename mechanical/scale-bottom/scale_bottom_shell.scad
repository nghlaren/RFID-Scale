// ============================================================================
// BỘ VỎ ĐÁY IN 3D TỐI GIẢN - CÂN 30 x 25 CM (CAO 19 MM, DÀY 1.5 MM)
// - Lòng trong: 250.4 x 300.4 mm (dung sai 0.4 mm), thành & đáy dày 1.5 mm
// - Giữ nguyên các góc cắt vát 45 độ trên mặt phẳng, thành dựng thẳng 90 độ
// - Cạnh trước (có lỗ 26x11): phần khoét vát ở giữa rộng 60 mm
// - 4 lỗ loadcell 42 x 33 mm (cách cạnh 25cm: 13mm, cách cạnh 30cm: 9mm)
// - 1 lỗ 26 x 11 mm vát 4 góc 45 độ trên thành trước bên phải, cách mép ngoài 23 mm
// - Chia 4 mảnh vừa bàn in 220 x 220 mm
// ============================================================================

/* [Chế độ hiển thị / Xuất STL] */
// "assembled": Tổng thể | "exploded": Tách 4 mảnh | "q1": 1 mảnh góc
part_view = "assembled"; // [assembled, exploded, q1]

/* [1. Kích thước vỏ cân thực tế & Độ dày (mm)] */
plate_w  = 250;      // Cạnh 25 cm (trục X)
plate_l  = 300;      // Cạnh 30 cm (trục Y)
fit_tol  = 0.4;      // Dung sai lòng trong (+0.2 mm mỗi bên)
wall_t   = 1.5;      // Độ dày thành bên: 1.5 mm
cover_t  = 1.5;      // Độ dày mặt đáy: 1.5 mm
lip_h    = 19.0;     // Chiều cao thành ôm cạnh vỏ cân: 19 mm
chamfer  = 0.8;      // Vát nhẹ mép đáy ngoài (chống elephant's foot khi in 3D)
corner_c = 2.5;      // Vát 4 góc ngoài trên mặt phẳng XY (45 độ)

/* [2. Cắt vát 45 độ tạo điểm nhấn ở giữa 4 thành bên] */
side_cut_w_front = 60;  // Riêng cạnh trước (phía lỗ 26x11): 60 mm
side_cut_w_back  = 110; // Cạnh sau (25 cm): 110 mm
side_cut_w_long  = 140; // Hai cạnh bên (30 cm): 140 mm
side_rim_keep    = 2.0; // Gờ thấp còn lại ở đoạn cắt

/* [3. 4 lỗ Loadcell 42 x 33 mm (vát 4 góc 45 độ, thành dựng thẳng)] */
lc_w_x       = 42.0; // Cạnh 42 mm hướng theo cạnh 25 cm (trục X)
lc_l_y       = 33.0; // Cạnh 33 mm hướng theo cạnh 30 cm (trục Y)
lc_corner_c  = 2.5;  // Vát 4 góc lỗ trên mặt phẳng XY (45 độ)
lc_gap_to_30 = 9.0;  // Mép lỗ cách cạnh 30 cm: 9 mm
lc_gap_to_25 = 13.0; // Mép lỗ cách cạnh 25 cm: 13 mm

/* [4. Lỗ 26 x 11 mm trên thành trước bên phải (vát 4 góc 45 độ, thành dựng thẳng)] */
port_w         = 26.0; // Chiều dài lỗ: 26 mm
port_h         = 11.0; // Chiều rộng (cao) lỗ: 11 mm
port_corner_c  = 1.5;  // Vát 4 góc lỗ (45 độ)
port_from_edge = 23.0; // Mép ngoài lỗ cách mép ngoài cùng của vỏ: 23 mm
port_side      = "front_right"; // [front_right, right_bottom]

inner_w = plate_w + fit_tol;          // 250.4 mm
inner_l = plate_l + fit_tol;          // 300.4 mm
outer_w = inner_w + 2 * wall_t;       // 253.4 mm
outer_l = inner_l + 2 * wall_t;       // 303.4 mm

lc_x = plate_w/2 - lc_gap_to_30 - lc_w_x/2; // 95.0 mm
lc_y = plate_l/2 - lc_gap_to_25 - lc_l_y/2; // 120.5 mm

// ============================================================================
// HÌNH HỌC VÁT GÓC 45 ĐỘ TRÊN MẶT PHẲNG, THÀNH DỰNG THẲNG
// ============================================================================
module chamfer_rect_2d(w, l, c=0) {
    if (c <= 0.01) {
        square([w, l], center=true);
    } else {
        cc = min(c, min(w, l)/2 - 0.1);
        polygon([
            [-w/2 + cc, -l/2], [ w/2 - cc, -l/2],
            [ w/2, -l/2 + cc], [ w/2,  l/2 - cc],
            [ w/2 - cc,  l/2], [-w/2 + cc,  l/2],
            [-w/2,  l/2 - cc], [-w/2, -l/2 + cc]
        ]);
    }
}

module chamfer_box(w, l, h, c_xy=2.5, c_bot=0.8, c_top=0) {
    z1 = max(0.01, c_bot);
    z2 = max(z1 + 0.01, h - c_top);
    hull() {
        linear_extrude(0.01)
            chamfer_rect_2d(w - 2*c_bot, l - 2*c_bot, max(0, c_xy - c_bot*0.5));
        if (c_bot > 0)
            translate([0, 0, z1]) linear_extrude(0.01) chamfer_rect_2d(w, l, c_xy);
        if (c_top > 0) {
            translate([0, 0, z2]) linear_extrude(0.01) chamfer_rect_2d(w, l, c_xy);
            translate([0, 0, h - 0.01]) linear_extrude(0.01)
                chamfer_rect_2d(w - 2*c_top, l - 2*c_top, max(0, c_xy - c_top*0.5));
        } else {
            translate([0, 0, h - 0.01]) linear_extrude(0.01) chamfer_rect_2d(w, l, c_xy);
        }
    }
}

module side_wall_cutout(cut_w, wall_h, depth_y) {
    slope = wall_h;
    w_top = cut_w;
    w_bot = max(4, cut_w - 2 * slope);
    rotate([90, 0, 0])
        linear_extrude(depth_y, center=true)
            polygon([
                [-w_bot/2, 0], [ w_bot/2, 0],
                [ w_top/2, wall_h + 1], [-w_top/2, wall_h + 1]
            ]);
}

module straight_chamfer_hole(w, l, corner_c, h) {
    translate([0, 0, -0.5])
        linear_extrude(h + 2)
            chamfer_rect_2d(w, l, corner_c);
}

module trapezoid_window_straight(w_out, w_in, depth, h) {
    translate([0, 0, -0.5])
        linear_extrude(h + 2)
            polygon([
                [-w_out/2, -depth/2], [ w_out/2, -depth/2],
                [ w_in/2,   depth/2], [-w_in/2,   depth/2]
            ]);
}

// ============================================================================
// BỘ VỎ ĐÁY PHẲNG HOÀN TOÀN
// ============================================================================
module full_bottom_shell() {
    color([0.16, 0.16, 0.17])
    difference() {
        // 1. Khối vỏ ngoài: giữ 4 góc vát 45 độ, mép trên dựng thẳng
        chamfer_box(outer_w, outer_l, cover_t + lip_h, c_xy=corner_c, c_bot=chamfer, c_top=0);

        // 2. Khoét lòng trong 250.4 x 300.4 mm ôm trọn vỏ cân
        translate([0, 0, cover_t])
            linear_extrude(lip_h + 2)
                chamfer_rect_2d(inner_w, inner_l, 1.5);

        // 3. Cắt đoạn giữa 4 thành bên vát 45 độ tạo điểm nhấn
        cut_z = cover_t + side_rim_keep;
        cut_h = lip_h - side_rim_keep;
        // Cạnh trước (sy = -1): 60 mm
        translate([0, -(outer_l/2 - wall_t/2), cut_z])
            side_wall_cutout(side_cut_w_front, cut_h, wall_t + 4);
        // Cạnh sau (sy = +1): giữ 110 mm
        translate([0, +(outer_l/2 - wall_t/2), cut_z])
            side_wall_cutout(side_cut_w_back, cut_h, wall_t + 4);

        // Hai cạnh dài 30 cm: giữ 140 mm
        for (sx = [-1, 1])
            translate([sx * (outer_w/2 - wall_t/2), 0, cut_z])
                rotate([0, 0, 90])
                    side_wall_cutout(side_cut_w_long, cut_h, wall_t + 4);

        // 4. Cắt 4 ô cửa sổ hình thang ở mặt đáy (thành lỗ thẳng đứng)
        for (sy = [-1, 1])
            translate([0, sy * (plate_l/2 - 22), 0])
                rotate([0, 0, sy > 0 ? 180 : 0])
                    trapezoid_window_straight(100, 68, 20, cover_t + 2);

        for (sx = [-1, 1])
            translate([sx * (plate_w/2 - 22), 0, 0])
                rotate([0, 0, sx > 0 ? 90 : -90])
                    trapezoid_window_straight(130, 94, 20, cover_t + 2);

        // 5. Khoét 4 lỗ loadcell 42 x 33 mm
        for (sx = [-1, 1], sy = [-1, 1])
            translate([sx * lc_x, sy * lc_y, 0])
                straight_chamfer_hole(lc_w_x, lc_l_y, lc_corner_c, cover_t + 2);

        // 6. Khoét lỗ 26 x 11 mm trên thành trước bên phải
        port_z = cover_t + lip_h / 2;
        if (port_side == "front_right") {
            port_cx = outer_w/2 - port_from_edge - port_w/2;
            translate([port_cx, -outer_l/2 + wall_t/2, port_z])
                rotate([90, 0, 0])
                    linear_extrude(wall_t + 6, center=true)
                        chamfer_rect_2d(port_w, port_h, port_corner_c);
        } else {
            port_cy = -outer_l/2 + port_from_edge + port_w/2;
            translate([outer_w/2 - wall_t/2, port_cy, port_z])
                rotate([90, 0, 90])
                    linear_extrude(wall_t + 6, center=true)
                        chamfer_rect_2d(port_w, port_h, port_corner_c);
        }
    }
}

// ============================================================================
// CHIA 4 MẢNH GHÉP MỘNG VỪA BÀN IN 220 x 220 MM
// ============================================================================
module quadrant_cutter(qx=1, qy=1) {
    big = 400;
    tab_w = 18;
    tab_d = 7;

    intersection() {
        full_bottom_shell();
        union() {
            translate([qx > 0 ? 0 : -big, qy > 0 ? 0 : -big, -30])
                cube([big, big, 80]);
            if (qx > 0)
                translate([0, qy * 62, 0]) linear_extrude(80, center=true)
                    polygon([[0,-tab_w/2],[0,tab_w/2],[-tab_d,tab_w/2-3],[-tab_d,-tab_w/2+3]]);
            if (qy > 0)
                translate([qx * 52, 0, 0]) linear_extrude(80, center=true)
                    polygon([[-tab_w/2,0],[tab_w/2,0],[tab_w/2-3,-tab_d],[-tab_w/2+3,-tab_d]]);
        }
    }
}

if (part_view == "assembled") {
    full_bottom_shell();
} else if (part_view == "exploded") {
    gap = 18;
    for (qx = [-1, 1], qy = [-1, 1])
        translate([qx * gap, qy * gap, 0]) quadrant_cutter(qx, qy);
} else if (part_view == "q1") {
    quadrant_cutter(1, 1);
}
