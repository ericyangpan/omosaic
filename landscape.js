// Hand-defined pixel landscape. Each run of the same color becomes a single SVG path segment.
(() => {
  const w=240,h=84;
  const rows=Array.from({length:h},()=>Array(w).fill(''));
  let seed=8112;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function box(x,y,dx,dy,color){
    for(let j=Math.max(0,y);j<Math.min(h,y+dy);j++)rows[j].fill(color,Math.max(0,x),Math.min(w,x+dx));
  }
  const sky=['#bfdcff','#cde4ff','#dcecff','#e9f3ff','#f4f9ff','#fff7ea','#ffeddb'];
  for(let y=0;y<56;y++)box(0,y,w,1,sky[Math.floor(y/8)]);
  // Backlit clouds, sun and a flock of birds.
  for(const [x,y,n] of [[27,12,26],[69,5,19],[94,19,31],[142,10,17],[189,16,39],[118,36,24],[32,30,33],[206,31,24]]){
    for(let i=0;i<7;i++){
      const length=Math.round(n*(.3+rnd()*.75));
      box(x+Math.floor((n-length)*rnd()),y+Math.floor(rnd()*5),length,1+Math.floor(rnd()*2),'#ffffff');
    }
  }
  for(let i=-12;i<=12;i++){
    const radius=Math.floor(Math.sqrt(155-i*i));
    box(156-radius,32+i,radius*2,1,i<-5?'#ffab53':i<4?'#ff8a43':'#ff6b3b');
  }
  box(142,39,29,1,'#ffab67');
  box(150,35,26,1,'#ffb572');
  for(const [x,y] of [[97,13],[104,10],[111,16],[180,21]]){
    box(x,y,2,1,'#4762b5');box(x+2,y+1,1,1,'#4762b5');box(x+3,y,2,1,'#4762b5');
  }
  function ridge(points,fill,shade,snow){
    for(let k=1;k<points.length;k++){
      const [x0,y0]=points[k-1],[x1,y1]=points[k];
      for(let x=x0;x<x1;x++){
        const y=Math.round(y0+(x-x0)*(y1-y0)/(x1-x0)+rnd()*1.4);
        box(x,y,1,h,fill);
        if(y0<y1)box(x,y,1,Math.floor((x-x0)*.6+rnd()*3),shade);
        if(snow&&y<31)box(x,y,1,Math.max(1,Math.round((31-y)*.46+rnd()*3)),y0>y1?'#fbfcff':'#bbd9ff');
      }
    }
  }
  ridge([[0,38],[54,32],[89,48],[119,32],[147,46],[159,40],[172,42],[195,24],[218,36],[240,19]],'#bdd7ff','#a4c6ff');
  ridge([[0,39],[46,47],[66,29],[76,34],[92,21],[104,32],[109,30],[129,46],[140,52],[169,48],[184,37],[189,40],[206,28],[210,31],[224,19],[240,32]],'#80abff','#5389f7',true);
  ridge([[0,53],[46,42],[68,47],[80,39],[105,49],[121,54],[143,53],[162,57],[193,44],[203,48],[233,32],[240,35]],'#497ce9','#3565cf');
  ridge([[0,43],[47,37],[79,49],[102,52],[126,58],[170,58],[185,53],[197,54],[221,44],[240,45]],'#2d58bf','#305ed5');
  for(let y=58;y<h;y++){
    box(0,y,w,1,y<62?'#bfdcff':y<69?'#8ec1ff':'#6aa6f6');
    for(let i=0;i<11;i++)box(Math.round(rnd()*w),y,Math.round(2+rnd()*13),1,rnd()<.5?'#dbefff':'#599bf1');
    const d=2+Math.floor(rnd()*(y-52)*.67);
    box(156-d+Math.floor(rnd()*6),y,d*2,1,rnd()<.4?'#ffe6af':'#fffcdf');
  }
  function pine(x,y,n,tint){
    box(x,y-n,1,n,tint);
    for(let j=2;j<n-1;j++){
      const d=Math.floor(j*.26*(j%4===0?.5:1)+rnd()*.7);
      box(x-d,y-n+j,2*d+1,1,tint);
    }
  }
  for(const [start,end,slope,color] of [[0,117,.22,'#1d49b9'],[174,240,-.25,'#1e43a7'],[0,91,.28,'#122e85'],[194,240,-.34,'#10296d']]){
    for(let x=start;x<end;x++){
      const y=Math.round((start?68:65)+(x-(start?start:end))*slope+(color.startsWith('#1e')||color.startsWith('#1d')?0:15)+Math.sin(x*.2));
      const shore=Math.min(1,(start?x-start:end-x)/32);
      const base=y+Math.round(17*(1-shore)**3);
      box(x,base,1,h,color);
      if(rnd()<.58)pine(x,base+2,Math.floor(3+rnd()*(start?22:13)*shore),color);
    }
  }
  // Break the silhouette into larger sample squares at its left edge.
  for(let y=0;y<h;y+=4)for(let x=0;x<100;x+=4){
    const edge=66-y*.28+8*Math.cos(y*.12);
    const t=(x-edge)/32;
    if(rnd()>.5+t){
      box(x,y,4,4,'');
      if(t>-.98&&rnd()<.3)box(x,y,3,3,['#dae8ff','#a9caff','#6494ff','#3365fa'][Math.floor(rnd()*4)]);
    }else if(t<.55&&rnd()<.75)box(x,y,4,4,rows[y][x]);
  }
  const paths=new Map();
  rows.forEach((row,y)=>{
    for(let x=0;x<w;){
      const color=row[x];
      let j=x+1;
      while(j<w&&row[j]===color)j++;
      if(color)paths.set(color,(paths.get(color)||'')+'M'+x+' '+y+'h'+(j-x)+'v1H'+x+'z');
      x=j;
    }
  });
  const svg=document.getElementById('landscape');
  for(const [color,d] of paths){
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('fill',color);
    path.setAttribute('d',d);
    svg.append(path);
  }
  // Keep stray tiles clear of the copy and dissolve the far shore on wide displays.
  const edge=document.createElementNS(svg.namespaceURI,'path');
  let cutouts='M0 0H24V40H32V56H0Z';
  for(let y=0;y<h;y+=4){
    const end=206+y*.15+5*Math.sin(y*.14);
    for(let x=188;x<w;x+=4){
      if(rnd()<.5+(x-end)/24){
        cutouts+='M'+x+' '+y+'h4v4h-4z';
        // Reverse the winding to leave a smaller square inside the cutout.
        if(x>end+8&&x<236&&rnd()<.24)cutouts+='M'+x+' '+y+'v3h3v-3z';
      }
    }
  }
  edge.setAttribute('class','wideEdges');
  edge.setAttribute('fill','#fff');
  edge.setAttribute('d',cutouts);
  svg.append(edge);
})();
