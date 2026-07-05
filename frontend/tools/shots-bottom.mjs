import { createServer } from "http";
import { readFile } from "fs/promises";
import { existsSync, mkdirSync } from "fs";
import { extname, join } from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const DIST = join(process.cwd(), "dist");
const OUT = join(process.cwd(), process.env.OUT_DIR || "screenshots");
const PORT = 4611;
const TYPES = { ".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".svg":"image/svg+xml",".ttf":"font/ttf",".woff":"font/woff",".woff2":"font/woff2",".map":"application/json" };
function serve(){return createServer(async(req,res)=>{try{const url=decodeURIComponent((req.url||"/").split("?")[0]);let f=join(DIST,url);if(!existsSync(f)||url==="/")f=join(DIST,"index.html");if(!existsSync(f))f=join(DIST,"index.html");const b=await readFile(f);res.writeHead(200,{"Content-Type":TYPES[extname(f)]||"application/octet-stream"});res.end(b);}catch(e){res.writeHead(500);res.end(String(e));}});}
const SHOTS=[
  {name:"cerbere-landing-bottom",path:"/?product=cerbere"},
  {name:"chronos-landing-bottom",path:"/?product=chronos"},
  {name:"cerbere-dashboard-bottom",path:"/?product=cerbere&demo=1"},
  {name:"chronos-dashboard-bottom",path:"/?product=chronos&demo=1"},
];
async function main(){
  mkdirSync(OUT,{recursive:true});
  const server=serve(); await new Promise(r=>server.listen(PORT,r));
  const browser=await chromium.launch({headless:true});
  for(const s of SHOTS){
    const ctx=await browser.newContext({viewport:{width:390,height:760},deviceScaleFactor:2});
    const page=await ctx.newPage();
    await page.goto(`http://localhost:${PORT}${s.path}`,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.body&&document.body.innerText.trim().length>30,{timeout:15000}).catch(()=>{});
    await page.waitForTimeout(1400);
    await page.evaluate(()=>{
      document.querySelectorAll("*").forEach(el=>{
        if(el.scrollHeight>el.clientHeight+20) el.scrollTop=el.scrollHeight;
      });
      const el=document.scrollingElement||document.body;el.scrollTop=el.scrollHeight;
      window.scrollTo(0,document.body.scrollHeight);
    });
    await page.waitForTimeout(900);
    await page.screenshot({path:join(OUT,`${s.name}.png`)});
    console.log("✓",s.name);
    await ctx.close();
  }
  await browser.close(); server.close();
}
main();
