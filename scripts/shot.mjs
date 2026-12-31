import { chromium } from 'playwright-core';
const [,, url, out, w='1920', h='1080', wait='1500'] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('console', m => m.type()==='error'&&console.log('ERR', m.text())); p.on('pageerror', e => console.log('PE', e.message));
await p.goto(url); await p.waitForTimeout(+wait); console.log(await p.title()); await p.screenshot({ path: out, fullPage: true }); await b.close();
