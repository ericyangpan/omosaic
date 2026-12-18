const routes=[
  ['SHA','上海  Shanghai','TYO','东京  Tokyo'],
  ['PEK','北京  Beijing','KIX','大阪  Osaka'],
  ['SZX','深圳  Shenzhen','SEL','首尔  Seoul'],
  ['CAN','广州  Guangzhou','HKG','香港  Hong Kong'],
  ['HGH','杭州  Hangzhou','NRT','成田  Narita']
];
// Keep only the fictional strings in undo history, not a canvas per change.
function sampleValues(kind,previous={}) {
  const pick=(alphabet,n,prior)=>{
    const indices=crypto.getRandomValues(new Uint32Array(n));
    const value=Array.from(indices,x=>alphabet[x%alphabet.length]).join('');
    if(value!==prior)return value;
    return value.slice(0,-1)+alphabet[(indices[n-1]%alphabet.length+1)%alphabet.length];
  };
  if(kind==='digits')return {digits:pick('0123456789',6,previous.digits)};
  const family=pick('陈赵孙周林唐江张杨徐陆秦李王谢叶',1);
  const given=pick('青云白晨轩宇夏澄晓亚雪怡雨岚之程川可宁安知语一然禾远舟',2,
    previous.name?.startsWith(family)?previous.name.slice(1):undefined);
  const values={name:family+given,code:pick('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',8,previous.code)};
  const names=['Ava','Eli','Kai','Ivy','Sam','Max','Leo','Mia','Ana','Ben','Jay','Lou','Ada','Zoe','Ian','Kim'];
  const i=crypto.getRandomValues(new Uint8Array(1))[0]%names.length;
  values.englishName=names[i]===previous.englishName?names[(i+1)%names.length]:names[i];
  if(kind==='ticket'){
    const i=crypto.getRandomValues(new Uint32Array(1))[0]%routes.length;
    values.route=i===previous.route?(i+1)%routes.length:i;
  }
  return values;
}

function sampleNameText(values,lang){
  return lang==='en'?values.englishName:values.name;
}
function sampleImage(kind,values=sampleValues(kind),lang=typeof uiLanguage==='undefined'?'zh-Hans':uiLanguage.current) {
  const canvas = document.createElement('canvas');
  canvas.width = 1100;
  canvas.height = 640;
  const c = canvas.getContext('2d',{willReadFrequently:true});
  const {code,digits}=values;
  const en=lang==='en',name=sampleNameText(values,lang);
  function box(x,y,w,h,color,r=0) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fill();
  }
  function text(value,x,y,size,color='#172e4c',bold=500,font='Arial') {
    c.font = bold+' '+size+'px '+font+', "PingFang SC", sans-serif';
    c.fillStyle=color;
    c.fillText(value,x,y);
  }
  function path(d,fill) { c.fillStyle=fill; c.fill(new Path2D(d)); }
  function circle(x,y,r,color) {
    c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fillStyle=color; c.fill();
  }
  let masks;
  if (kind==='ticket') {
    box(0,0,1100,640,'white');
    const sky=c.createLinearGradient(0,0,0,308);
    sky.addColorStop(0,'#94c9ef'); sky.addColorStop(.68,'#e2f3f8'); sky.addColorStop(1,'#ffe2bf');
    box(0,0,1100,310,sky);
    circle(919,108,69,'#ff7554');
    path('M720 73h205l-44-7 -28-9 -34 4 -35-8 -28 10z M898 121h213v-21l-40-5 -35 9 -13-3 -32 7z M414 87h203l-57-7 -22-9 -44 2z', '#fff9eea8');
    path('M458 287L671 194 766 119 785 104 851 104 952 182 1100 225V310H458Z','#5f8cbf');
    path('M818 113L856 135 916 213 1003 260 902 225 799 177 755 230 665 249Z','#4272a9');
    path('M818 131L842 190 862 198 892 246 850 217 811 171 796 177Z','#315d9b');
    path('M768 120L785 104 851 104 884 132 943 180 895 159 909 175 866 147 875 168 844 142 840 161 821 136 804 157 811 128 771 165 783 142 733 166 759 140 695 177Z','#fffcf6');
    path('M0 286L108 270 167 274 290 252 399 262 510 232 574 226 656 244 749 226 815 248 978 200 1100 194V310H0Z','#80aecb');
    path('M0 298L234 274 374 289 580 263 638 274 757 246 822 252 950 212 1100 230V310H0Z','#3e76a4');
    path('M0 296L163 285 291 298 398 281 496 287 624 276 685 281 867 262 969 230 1100 242V310H0Z','#205583');
    path('M650 310L770 286 805 291 983 245 1100 238V310Z M0 310V291L142 310Z','#133d63');
    for(let i=0;i<57;i++){
      const x=779+i*6, y=302-i*1.14, h=(i*i*31%43)+14;
      path('M'+x+' '+(y-h)+'l-7 '+h+'h14Z','#173f63');
    }
    const navy='#10395f';
    text('SKYLINE   /   BOARDING PASS',52,58,22,navy,700);
    const [from,origin,to,destination]=routes[values.route??0];
    text(from,48,176,96,navy,750); text(to,365,176,96,navy,750);
    path('M256 137l8-3 13 7 15-1 -18-32 9 0 27 31 18 0q20 6 0 12h-18l-27 31h-9l18-31 -15-1 -13 7 -8-3 7-9z',navy);
    const city=s=>en?s.split('  ')[1]:s;
    text(city(origin),53,212,27,navy,550); text(city(destination),373,212,27,navy,550);
    const label=(s,x,y)=>text(en?s.split('  /  ')[1]:s,x,y,22,'#6d8097',500);
    label('旅客姓名  /  NAME',50,366);label('航班  /  FLIGHT',491,366);label('日期  /  DATE',805,366);
    text(name,51,428,44,navy,600);text('SK 218',491,428,42,navy,650);text('18 OCT',805,428,42,navy,650);
    for(let i=0;i<1100;i+=19) box(i,466,10,2,'#b8c9dc');
    label('预订编号  /  BOOKING REF',50,525);label('座位  /  SEAT',491,525);
    text(code,51,591,45,navy,650,'Menlo, monospace');text('12A',491,591,45,navy,650);
    for(let x=760,i=1;x<1048;i++){
      const width=2+((i*17+i*i)%9);
      box(x,510,width,85,'#19364e');x+=width+2+i%5;
    }
    masks=[{x:44,y:378,w:208,h:64},{x:44,y:538,w:288,h:66}];
  } else if(kind==='chat'){
    box(0,0,1100,640,'#eeeff2');
    box(0,0,1100,96,'#f9fafb');box(0,95,1100,1,'#d4d8de');
    text('‹',40,65,56); text(en?'Trip plans':'旅行计划',478,62,35,'#171b21',600); text('•••',1000,62,28);
    text(en?'10:26 AM':'上午 10:26',469,147,26,'#878e97');
    function message(y,s,right,width){
      const x=right?952-width:148, avatar=right?980:35;
      box(avatar,y,86,86,right?'#487fa8':'#f8c87e',16);
      circle(avatar+44,y+34,19,'#ffefda');
      box(avatar+15,y+56,56,26,'#ffefda',[30,30,4,4]);
      const bg=right?'#a4ec77':'white';
      box(x,y,width,86,bg,14);
      const tip=right?x+width:x;
      path('M'+tip+' '+(y+28)+'l'+(right?15:-15)+' 14 '+(right?-15:15)+' 14Z',bg);
      text(s,x+26,y+56,36,'#161a22');
    }
    if(en){
      message(189,'Our flights are booked!',false,454);
      message(311,'Is it for',true,488);
      text(name,652,367,36,'#161a22');
      text('or me?',771,367,36,'#161a22');
      message(433,'Ref.',false,468);
      text(code,304,489,36,'#161a22',500,'Menlo, monospace');
      message(541,'See you there!',true,310);
    }else{
      message(189,'明天的机票已经订好啦！',false,454);
      message(311,'乘机人是 '+name+' 对吗？',true,488);
      message(433,'编号是 '+code,false,468);
      message(541,'谢谢，机场见！',true,310);
    }
    masks=[{x:638,y:325,w:122,h:58},{x:285,y:447,w:303,h:58}];
  } else {
    box(0,0,1100,640,'#ecf2fc');box(126,92,848,456,'white',32);
    text(en?'Blind test':'数字盲测',209,202,46,'#1d3456',640);
    text(en?'Six random digits':'随机生成的 6 位数字',210,258,30,'#66758c');
    box(208,306,684,144,'#f1f5fc',16);
    text(digits.split('').join(' '),257,411,88,'#19263c',650,'Menlo, monospace');
    masks=[{x:230,y:320,w:640,h:116}];
  }
  return {canvas,masks,values};
}
