// SPDX-License-Identifier: MIT
// This adapter loads Sealpixel code only during the optional research build.
// The generated seal.rs and its compiled copy are subject to Sealpixel's BUSL-1.1.
mod libm {
    pub fn round(v:f64)->f64{v.round()}
    pub fn floor(v:f64)->f64{v.floor()}
    pub fn ceil(v:f64)->f64{v.ceil()}
}
include!("seal.rs");

#[no_mangle]
pub unsafe extern "C" fn exterior(p:*mut u8,w:usize,h:usize,boxes:*const u32,n:usize,step:u32) {
    let data=std::slice::from_raw_parts_mut(p,w*h*4);
    let regions=std::slice::from_raw_parts(boxes,n*4).chunks_exact(4)
        .map(|r| [r[0] as usize,r[1] as usize,r[2] as usize,r[3] as usize]).collect::<Vec<_>>();
    let mut hidden=vec![false;w*h];
    for &[l,t,r,b] in &regions {
        for y in t..b {hidden[y*w+l..y*w+r].fill(true);}
    }
    for bounds in regions {
        let [l,t,r,b]=bounds;
        let result=mosaic(data,&hidden,w,h,bounds,step as f64,1.);
        for y in t..b {
            let i=4*(y-t)*(r-l);
            data[4*(y*w+l)..4*(y*w+r)].copy_from_slice(&result[i..i+4*(r-l)]);
        }
    }
}
