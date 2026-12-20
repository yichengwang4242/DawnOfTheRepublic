// Headless layout check: execute the actual title builder with a recording UI kit.
// This checks controls and callbacks, not Cocos rendering or physical touch input.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
const {loadScenario} = require('../tools/nodeScenario.ts');
const {SaveSystem} = require('../assets/scripts/core/SaveSystem.ts');
const modes = require('../assets/scripts/core/Modes.ts');
const locale = require('../assets/scripts/core/Locale.ts');
const views = require('../assets/scripts/ui/ViewIds.ts');
const index = require('../assets/resources/scenarios/index.json').scenarios;
const src = fs.readFileSync(path.join(__dirname,'../assets/scripts/ui/views/TitleScreen.ts'),'utf8');
const js = ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;

function fixture() {
    const buttons = [];
    const kit = {
        makeNode(name,parent,x,y) {return {parent,x,y,setPosition(l,t){this.x=l;this.y=-t;}};},
        paintOf(){},drawRect(){},
        button(parent,x,y,w,h,caption,click,opts){buttons.push({parent,x,y,w,h,caption,click,opts});},
        text(parent,x,y,str,o){return {node:{}, h:o.lineHeight||o.size+4};},
        scroll(parent,x,y,w,h){return {content:{parent,x,y},setContentHeight(){}};}
    };
    const modules = {'../../core/Locale':require('../assets/scripts/core/Locale.ts'),'../ViewIds':views,'../../core/SaveSystem':{SaveSystem},'../../core/Modes':modes,
        '../UIKit':kit,'../Theme':{Theme:{fs:{tiny:13,small:14,body:16,h3:18}}}};
    const mod = {};
    new Function('exports','require',js)(mod, key=>modules[key]);
    return {buttons, screen:mod.TitleScreen};
}
for(const [layout,W,H] of [['portrait',356,631],['portrait',400,711],['portrait',433,938],['landscape',741,417],['landscape',938,433],['desktop',1280,720]]) {
    test(layout+' '+W+'×'+H+' · 各剧本入口、模式和存档按钮',()=>{
        views.setLayoutMode(layout,{l:0,r:0,t:H===938?48:0,b:H===938?34:0});
        const {buttons,screen}=fixture();
        const ui={scenarioIndex:index, scenario:loadScenario(index[0].id),
            saves:{meta:()=>({label:'短局',turn:2})},
            selectScenario(id){this.scenario=loadScenario(id);this.showTitle();},
            startNewGame(seed,mode){this.started=[this.scenario.meta.id,mode];},
            loadSlot(slot){this.loaded=slot;},
            toggleLanguage(){locale.setEnglish(!locale.isEnglish());this.showTitle();},
            showTitle(){buttons.length=0;screen.build(this,null,W,H);}
        };
        ui.showTitle();
        const tap=label=>{const btn=buttons.find(b=>b.caption.startsWith(label));assert.ok(btn,label);btn.click();};
        tap('English');
        assert.ok(buttons.some(b=>locale.localize(b.caption)==='New game'));
        tap('简体中文');
        assert.equal(locale.isEnglish(),false);
        for(const e of index){
            tap(e.name.split(' ')[0]);
            for(const mode of ['short','full']){
                tap(mode==='short'?'短局':'完整');tap('新的执政');
                assert.deepEqual(ui.started,[e.id,mode]);
                tap('继续执政');assert.equal(ui.loaded,'auto_'+e.id);
                tap(layout==='desktop'?'读取手动':'读手动');assert.equal(ui.loaded,'manual_'+e.id);
                const rects=buttons.map(b=>{
                    let {x,y}=b;
                    for(let p=b.parent;p;p=p.parent){x+=p.x;y+=p.y;}
                    assert.ok(x>=0 && y>=0 && x+b.w<=W+0.01 && y+b.h<=H+0.01,b.caption);
                    return {x,y,r:x+b.w,b:y+b.h};
                });
                rects.forEach((a,i)=>rects.slice(i+1).forEach(b=>assert.ok(a.r<=b.x+0.01||b.r<=a.x+0.01||a.b<=b.y+0.01||b.b<=a.y+0.01)));
            }
        }
    });
}
