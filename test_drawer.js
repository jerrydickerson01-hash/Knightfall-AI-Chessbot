const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('Knightfall_Strategist.html','utf8');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
class Element {
 constructor(){this.events={};this.attrs={};this.hidden=true;this.open=false;this.textContent='';}
 addEventListener(k,f){this.events[k]=f}
 setAttribute(k,v){this.attrs[k]=v}
 showModal(){this.open=true}
 close(){this.open=false;this.events.close?.()}
 focus(){this.focused=true}
 scrollIntoView(){this.scrolled=true}
 getBoundingClientRect(){return {left:900,right:1300,top:0,bottom:800}}
}
const elements={};
for(const id of ['settingsDrawer','openSettings','closeSettings','settingsReview','feedback','settingsFeedback','commit'])elements[id]=new Element();
const el=id=>elements[id];
const observers=[];
vm.runInNewContext(scripts.at(-1),{document:{getElementById:el},MutationObserver:class{constructor(f){this.fn=f;observers.push(this)} observe(){}}});
el('openSettings').events.click();
assert(el('settingsDrawer').open);
assert.equal(el('openSettings').attrs['aria-expanded'],'true');
el('closeSettings').events.click();
assert(!el('settingsDrawer').open);
assert.equal(el('openSettings').attrs['aria-expanded'],'false');
el('openSettings').events.click();
el('feedback').textContent='Review changes';
el('commit').hidden=false;
observers.forEach(o=>o.fn());
assert.equal(el('settingsFeedback').textContent,'Review changes');
assert(!el('settingsReview').hidden);
el('settingsReview').events.click();
assert(!el('settingsDrawer').open);
assert(el('commit').focused);
assert(el('commit').scrolled);
el('openSettings').events.click();
el('settingsDrawer').events.click({target:el('settingsDrawer'),clientX:600,clientY:100});
assert(!el('settingsDrawer').open);
let stopped=false;el('settingsDrawer').events.keydown({stopPropagation(){stopped=true}});assert(stopped);
console.log('PASS: drawer open, close, backdrop, pending preview, focus and keyboard isolation');
