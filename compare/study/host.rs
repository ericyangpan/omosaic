// SPDX-FileCopyrightText: 2026 overpolish
// SPDX-FileCopyrightText: 2026 OMosaic contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// 2026-12-19: Adapted Screenwide's redact.wgsl to Rust for CPU-only benchmark rendering.
// Distributed without warranty. See licenses/Screenwide-GPL-3.0.txt.
#![allow(dead_code)]
mod surface;
mod palette;

// CPU evaluation of the Screenwide grid shader for opaque, square-corner masks.
fn pcg(v:u32)->u32 {
    let s=v.wrapping_mul(747796405).wrapping_add(2891336453);
    let t=(s^(s>>((s>>28)+4))).wrapping_mul(277803737);
    t^(t>>22)
}
#[no_mangle]
pub unsafe extern "C" fn zones(p:*mut u8,w:u32,h:u32,x:u32,y:u32,rw:u32,rh:u32,step:u32,seed:u32) {
    let data=std::slice::from_raw_parts_mut(p,(w*h*4) as usize);
    let bounds=[x,y,x+rw,y+rh];
    let bg=surface::surrounding_colour(data,w,h,bounds).unwrap();
    let z=palette::zones(data,w,bounds,bg,step as f32);
    for by in 0..rh.div_ceil(step) {
        for bx in 0..rw.div_ceil(step) {
            let mut rgb=bg;
            let pair=z.inks[((by/z.blocks)*z.columns+bx/z.blocks) as usize];
            let count=pair.iter().filter(|v| **v>=0.).count();
            let k=pcg(seed^pcg(bx^pcg(by)));
            if count>0 && (k>>24) as f32/255.>=0.3 {
                let ink=pair[((k>>16)&255) as usize%count] as u32;
                let opacity=((k&65535) as f32/65535.).powf(1.5);
                for (i,v) in rgb.iter_mut().enumerate() {
                    let c=(ink>>(16-8*i))&255;
                    *v=((1.-opacity)*(*v as f32)+opacity*c as f32).round() as u8;
                }
            }
            for j in by*step..rh.min((by+1)*step) {
                for i in bx*step..rw.min((bx+1)*step) {
                    let at=(((j+y)*w+x+i)*4) as usize;
                    data[at..at+3].copy_from_slice(&rgb);
                }
            }
        }
    }
}
