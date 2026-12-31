// Verify the actual Glass v2 build on its local, disposable Yondo backend.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { auditCapture } from './capture.mjs';
import { demoLogin, demoNumber } from './login.mjs';
import { localBrowser } from './local.mjs';

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const output = resolve(process.env.YONDO_AUDIT_DIR || 'e2e/shots/designer-glass');
mkdirSync(output, { recursive: true });
const results = [];
let fail = 0;
for (const theme of ['yondo', 'yondo-tun']) for (const width of [360, 1440]) {
  await localBrowser(async (env) => {
    const { client, go, shot, step, failures } = auditCapture(env,{theme,width,output});
    const page = await client('public');
    const checks = [];
    const ok = async (name, fn) => {
      try { const evidence = await fn(); checks.push({ name, ok:true, evidence }); }
      catch(e) { checks.push({name,ok:false,error:String(e.message).split('\n')[0]}); fail++; }
    };
    const material = (page, selector) => page.locator(selector).first().evaluate(el => {
      const style = getComputedStyle(el);
      const probe = document.createElement('span');
      probe.style.cssText='position:absolute;opacity:0;pointer-events:none;background-color:var(--dp-glass-top)';
      el.append(probe);
      const canvas=document.createElement('canvas'); canvas.width=canvas.height=1;
      const ctx=canvas.getContext('2d'); ctx.clearRect(0,0,1,1);
      ctx.fillStyle=getComputedStyle(probe).backgroundColor; ctx.fillRect(0,0,1,1);
      const alpha=ctx.getImageData(0,0,1,1).data[3]/255;
      probe.remove();
      return {filter:style.backdropFilter, bg:style.backgroundImage||style.backgroundColor, alpha};
    });
    const verifyMaterial = async (p, selector) => {
      const v = await material(p,selector);
      assert.ok(v.filter.includes('blur('), 'missing blur: '+selector);
      assert.ok(v.alpha > .40 && v.alpha < .95, 'nontranslucent token: '+selector);
      return v;
    };
    const axe = async p => {
      await p.addScriptTag({content:AXE});
      const list=await p.evaluate(async()=> {
        const a=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}});
        return a.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}));
      });
      assert.deepEqual(list,[]);return list;
    };
    await step('public',async()=>{
      await go(page,'/');
      await page.getByRole('link',{name:/DEMO Madina profilini oçiş/}).waitFor();
      await shot(page,'discovery');
      await ok('hero material',()=>verifyMaterial(page,'.discover-head'));
      await ok('nav material',()=>verifyMaterial(page,'.topbar'));
      await ok('card material',()=>verifyMaterial(page,'.companion-card-frame .card'));
      await ok('brand palette unchanged',async()=>{
        const v=await page.evaluate(()=>['--c-bg','--c-fg','--c-glow'].map(x=>getComputedStyle(document.documentElement).getPropertyValue(x).trim().toLowerCase()));
        assert.deepEqual(v,theme==='yondo'?['#f5f2ec','#111','#e8501a']:['#111','#f5f2ec','#e8501a']);return v;
      });
      if (width===360) await ok('complete first card above dock',async()=>{
        const r=await page.evaluate(()=>({cardBottom:document.querySelector('.companion-card-frame').getBoundingClientRect().bottom,dockTop:document.querySelector('.dock').getBoundingClientRect().top}));
        assert.ok(r.cardBottom<=r.dockTop,JSON.stringify(r));return r;
      });
      await ok('filter CTA keyboard target',async()=>{
        const b=page.getByRole('button',{name:'Filtrlar',exact:true});await b.focus();
        const v=await b.evaluate(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {w:r.width,h:r.height,focused:document.activeElement===el,outline:s.outlineStyle,hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};});
        assert.ok(v.w>=44&&v.h>=44&&v.focused&&v.hit&&v.outline!=='none');return v;
      });
      await ok('reduced motion',async()=>{
        const r=await page.locator('.companion-card-frame .card').first().evaluate(el=>({reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,duration:getComputedStyle(el).transitionDuration}));
        assert.ok(r.reduced&&r.duration.split(',').every(x=>Number.parseFloat(x)<=0.00001));return r;
      });
      await ok('discovery axe',()=>axe(page));
      await page.getByRole('button',{name:'Filtrlar',exact:true}).click();
      await page.getByRole('dialog').waitFor();
      await shot(page,'filters');
      await ok('opaque dialog over glass overlay',async()=>{
        const r=await page.locator('.glass.dialog').evaluate(el=>{
          const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
          const ctx=canvas.getContext('2d');ctx.fillStyle=getComputedStyle(el).backgroundColor;ctx.fillRect(0,0,1,1);
          return {alpha:ctx.getImageData(0,0,1,1).data[3],sheetFilter:getComputedStyle(el).backdropFilter,overlayFilter:getComputedStyle(el.parentElement).backdropFilter};
        });
        assert.equal(r.alpha,255);assert.equal(r.sheetFilter,'none');assert.ok(r.overlayFilter.includes('blur('));return r;
      });
      await ok('dialog CTA reachable',async()=>{
        const b=page.getByRole('button',{name:'Natijalarni körsatiş'}),r=await b.evaluate(el=>{const rect=el.getBoundingClientRect();return {h:rect.height,bottom:rect.bottom,viewport:innerHeight,hit:el.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))};});
        assert.ok(r.h>=44&&r.bottom<=r.viewport&&r.hit);return r;
      });
      await ok('dialog axe',()=>axe(page));
      await page.keyboard.press('Escape');
      await ok('opaque fallback',async()=>{
        const cdp=await page.context().newCDPSession(page);
        try{
          await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]});
          const r=await page.locator('.discover-head').evaluate(el=>({matches:matchMedia('(prefers-reduced-transparency: reduce)').matches,filter:getComputedStyle(el).backdropFilter,bg:getComputedStyle(el).backgroundColor}));
          if (!r.matches) return {...r,unsupported:'browser does not emulate this media query'};
          assert.equal(r.filter,'none');assert.ok(r.bg!=='rgba(0, 0, 0, 0)');return r;
        }finally{await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await cdp.detach();}
      });
    });
    await step('settings',async()=>{
      await go(page,'/settings');
      for(const id of ['lang-h','look-h']) {
        await ok(id+' sheet opaque and keyboard navigation',async()=>{
          const trigger=page.locator('#'+id);
          await trigger.focus();
          await page.keyboard.press('Enter');
          const d=page.getByRole('dialog');
          await d.waitFor();
          await page.waitForFunction(()=>document.activeElement?.closest('[role=dialog]'));
          assert.equal(await d.getByRole('button',{pressed:true}).count(),1);
          const r=await d.evaluate(el=>{
            const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const c=canvas.getContext('2d');
            c.fillStyle=getComputedStyle(el).backgroundColor;c.fillRect(0,0,1,1);return c.getImageData(0,0,1,1).data[3];
          });
          assert.equal(r,255);
          await page.keyboard.press('Shift+Tab');
          assert.ok(await d.getByRole('button',{name:'Bekor qiliş'}).evaluate(el=>el===document.activeElement));
          await page.keyboard.press('Tab');
          assert.ok(await d.getByRole('button').first().evaluate(el=>el===document.activeElement));
          await axe(page);
          await page.keyboard.press('Escape');
          await d.waitFor({state:'detached'});
          assert.ok(await trigger.evaluate(el=>el===document.activeElement));
          return {alpha:r};
        });
      }
    });
    const admin = await client('admin');
    await step('admin',async()=>{
      await demoLogin(env.web).otpLogin(admin,demoNumber('WELL_KNOWN_ADMIN'));
      await go(admin,'/admin');
      await admin.locator('.admin-totals .stat').first().waitFor();
      await shot(admin,'dashboard');
      await ok('admin material',()=>verifyMaterial(admin,'.admin-totals .stat'));
      await ok('admin axe',()=>axe(admin));
    });
    fail+=failures.length;
    results.push({theme,width,checks,failures});
    writeFileSync(join(output,'glass-results.json'),JSON.stringify(results,null,2));
    console.log('GLASS',theme,width,checks.filter(x=>x.ok).length+'/'+checks.length,JSON.stringify(checks.filter(x=>!x.ok)), 'capture failures:',failures.length);
  },{dist:process.env.DESIGNER_DIST || 'dist-glass-final'});
}
process.exitCode=fail?1:0;
