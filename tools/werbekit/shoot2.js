const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,timezoneId:'Europe/Berlin'});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file:///home/user/build/app/live.html#home');await p.waitForTimeout(3000);
const go=async(h,y=0)=>{await p.evaluate(h=>location.hash=h,h);await p.waitForTimeout(1200);await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(700)};
await go('home');await p.screenshot({path:'shots/v-home.png'});
await go('tippen');
const q=await p.$$('[data-qp]');console.log('qp',q.length);
await q[1].click();await p.waitForTimeout(800);let q2=await p.$$('[data-qp]');await q2[5].click();await p.waitForTimeout(5000);await go('home');await p.waitForTimeout(3000);await go('tippen');
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(500);await p.screenshot({path:'shots/v-tippen.png'});
await p.mouse.move(5,5);await p.waitForTimeout(500);await go('rangliste');await p.screenshot({path:'shots/v-rang.png'});
await go('bericht');await p.screenshot({path:'shots/v-bericht.png'});
// sammelkarten section on home
await go('home');const y=await p.evaluate(()=>{const h=[...document.querySelectorAll('h2,h3')].find(e=>/Sammelkarten/i.test(e.textContent));return h?h.getBoundingClientRect().top+scrollY-20:0});await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(600);await p.screenshot({path:'shots/v-karten.png'});
await go('spieler/mock-kalle');await p.screenshot({path:'shots/v-profil.png'});
await b.close()})();
