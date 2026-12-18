const {labels,random}=require('./fixtures.cjs');
const old=labels('name',128,random(337921));
const held=labels('name',256,random(425776)).filter(x=>!old.includes(x)).slice(0,128);
const newNames=labels('name',320,random(392549)).filter(s=>!old.includes(s)&&!held.includes(s)).slice(0,64);
const finalNames=labels('name',384,random(616749)).filter(s=>!old.includes(s)&&!held.includes(s)&&!newNames.includes(s)).slice(0,64);
module.exports={old,held,newNames,finalNames};
