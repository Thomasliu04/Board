// 导出小屏贴图与主看板：node shots.js mon | screen
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});const p=await b.newPage();
const grab=async f=>fs.writeFileSync(f,Buffer.from((await p.evaluate(()=>c.toDataURL('image/png'))).split(',')[1],'base64'));
if(process.argv[2]=='mon'){await p.goto('file:///tmp/bl/r/monitors.html');await p.waitForFunction(()=>document.title=='ok');for(const i of[0,1,2,3,4,5,6,'decal']){await p.evaluate(i=>render(i),i);await grab(`/tmp/bl/r/mon-${i}.png`)}}
else{await p.goto('file:///tmp/bl/r/screen.html');await p.waitForFunction(()=>document.title=='ok',{timeout:120000});await grab('/tmp/bl/r/screen2.png')}
await b.close()})()
