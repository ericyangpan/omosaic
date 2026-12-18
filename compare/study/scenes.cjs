// Render the existing fictional templates in an isolated page.
const path = require("node:path"), fs = require('node:fs');
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const page = await browser.newPage();
    await page.addScriptTag({path:path.join(__dirname, '../../samples.js')});
    const scenes=[['chat','林知夏','Q7H2NK6A'],['ticket','林知夏','Q7H2NK6A'],['digits'],
                  ['chat-1','陈星宇','R5KL8W76'],['chat-2','江云舟','H3V6Z2TL']];
    for (const [kind,name,code] of scenes) {
      const result=await page.evaluate(({kind,name,code}) => {
        const {canvas, masks}=sampleImage(kind.split('-')[0],{name,code,route:0,digits:'703926'});
        return {data:canvas.toDataURL().split(',')[1], masks};
      },{kind,name,code});
      fs.writeFileSync(path.join(process.argv[2],kind+'.png'),Buffer.from(result.data,'base64'));
      console.log(kind,result.masks);
    }
  } finally {await browser.close();}
})();
