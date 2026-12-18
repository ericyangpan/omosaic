// Reproducible benchmark on generated labels only. No outside image input.
const fs = require('node:fs');
const path = require('node:path');
const {alphabets, labels, random, withBrowser} = require('./fixtures.cjs');
const revision=process.argv[2]||'v1';
if(!['v1','v2','v3','v4','current'].includes(revision))throw Error('Use v1, v2, v3, v4 or current');
const run=Number(process.argv[3]||1);
if(![1,2,3].includes(run)||run!==1&&!['v4','current'].includes(revision))throw Error('Run number must be 1, 2 or 3 (v4 and later)');
const rng=random(791993);
const train=1024, test=256;
const cases=Object.fromEntries(Object.keys(alphabets).map(k=>[k,labels(k,train+test,rng)]));
const configs=[];
for(const kind of Object.keys(alphabets))
  for(const size of [24,40,64])
    for(const block of [8,16,30,48])configs.push({kind,size,block});
configs.push({kind:'digits',size:88,block:30});

// Character centroids use only the training labels. Whole test strings never
// occur in training. Each position is predicted independently with one vote.
function classifier(examples,alphabet,labels){
  const width=examples[0].length;
  const means=[...alphabet].map(()=>new Float64Array(width));
  const counts=Array(alphabet.length).fill(0);
  for(let i=0;i<examples.length;i++){
    const j=alphabet.indexOf(labels[i]);
    counts[j]++;
    const avg=means[j], obs=examples[i];
    for(let d=0;d<width;d++)avg[d]+=obs[d];
  }
  for(let j=0;j<means.length;j++){
    if(!counts[j])throw Error('Missing training class');
    for(let d=0;d<width;d++)means[j][d]/=counts[j];
  }
  return obs=>{
    let min=Infinity,best=0;
    for(let j=0;j<means.length;j++){
      const avg=means[j];
      let error=0;
      for(let d=0;d<width;d++)error+=(avg[d]-obs[d])**2;
      if(error<min){min=error;best=j;}
    }
    return alphabet[best];
  };
}
function metrics(samples,truth,alphabet,recordHits){
  const reference=samples.slice(0,train);
  const predict=alphabet.map((a,p)=>classifier(reference,a,truth.slice(0,train).map(s=>s[p])));
  function score(obs){
    let whole=0, chars=0;
    const predictions=obs.map(x=>predict.map(f=>f(x)).join(''));
    predictions.forEach((guess,i)=>{
      const answer=truth[train+i];
      if(answer===guess)whole++;
      for(let p=0;p<guess.length;p++)if(guess[p]===answer[p])chars++;
    });
    return {whole,chars};
  }
  const clean=samples.slice(train,train+test);
  // Independent random draws cannot be used as a deterministic lookup table.
  if(['v4','current'].includes(revision)&&recordHits){
    return {...score(clean),shift:score(samples.slice(train+test))};
  }
  // Separate, stronger model: all 256 possible values and exact renderer known.
  const counts=new Map();
  for(const sample of clean) {
    const key=sample.toString('base64');
    counts.set(key,(counts.get(key)||0)+1);
  }
  const result={...score(clean),shift:score(samples.slice(train+test)),distinct:counts.size,
    unique:[...counts.values()].filter(n=>n===1).length,largest:Math.max(...counts.values())};
  if(recordHits && result.whole){
    result.hits=[];
    clean.forEach((x,i)=>{
      const label=truth[train+i];
      if(predict.map(f=>f(x)).join('')===label)result.hits.push({label,matching:counts.get(x.toString('base64'))});
    });
  }
  return result;
}

withBrowser(async(page,chrome)=>{
  const rows=[];
  for(const cfg of configs){
    const truth=cases[cfg.kind],alphabet=alphabets[cfg.kind];
    const observations=await page.evaluate(({cfg,truth,train})=>{
      const {paint,tiles}=fixture(cfg);
      const groups=[[],[]];
      function add(s,dx,dy) {
        paint(s,dx,dy).forEach((img,j)=>{
          const rgb=tiles(img);
          groups[j].push(btoa(String.fromCharCode(...rgb)));
        });
      }
      truth.forEach(s=>add(s,0,0));
      truth.slice(train).forEach(s=>add(s,2,1));
      return groups;
    },{cfg,truth,train});
    const [classic,synthetic]=observations.map((samples,i)=>metrics(samples.map(b=>Buffer.from(b,'base64')),truth,alphabet,revision!=='v1' && i===1));
    const row={...cfg,n:test,length:alphabet.length,classic,synthetic};
    rows.push(row);
    console.log(cfg.kind,cfg.size,cfg.block,'exact',classic.whole,synthetic.whole);
  }
  const report={chrome,platform:process.platform,node:process.version,seed:791993,train,test,alphabets,rows};
  const files={v1:'batch-results.json',v2:'batch-current.json',v3:'batch-v3.json',v4:'batch-v4'+(run===1?'':'-'+run)+'.json',current:'batch-v5'+(run===1?'':'-'+run)+'.json'};
  fs.writeFileSync(path.join(__dirname,files[revision]),JSON.stringify(report,null,2)+'\n');
},revision).catch(e=>{ console.error(e);process.exitCode=1; });
