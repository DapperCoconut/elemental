import puppeteer from '/home/kids/dev/elemental/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
// Screenshots of every menu, on a stepped clock against the dev server on :5173.
//   OUT=/some/dir ONLY=title,fork,setup node .shot-menus.mjs      (run two or three ONLY groups at once: each is its own browser)
// FRAMES is how long to let a screen play (x4); 13 catches the challenger splash, 25 is everything landed.
import {mkdirSync} from 'fs';
const S=process.env.OUT;mkdirSync(S+'/shots',{recursive:true});
const b=await puppeteer.launch({executablePath:process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'],defaultViewport:{width:960,height:640},protocolTimeout:120000});
const page=await b.newPage(); let errs=[];
page.on('pageerror',e=>errs.push(e.message));
await page.goto('http://localhost:5173',{waitUntil:'domcontentloaded',timeout:60000});
await page.waitForFunction(()=>window.game?.scene.getScenes(true).some(s=>s.scene.key==='TitleScene'),{timeout:90000});
await page.evaluate(async()=>{const c=await import('/src/data/CheatSave.ts');c.createCheatSave();const k=await import('/src/data/Cheats.ts');k.setCheatMode?.(true);
 window.game.loop.raf.stop();window.game.loop.smoothStep=false;window.__t=window.game.loop.now;const t0=window.__t,d0=Date.now();Date.now=()=>d0+(window.__t-t0);});
const T0=Date.now(),lap=(m)=>process.env.TIMES&&console.log('  ',m,((Date.now()-T0)/1000).toFixed(1));
lap('boot');
await page.evaluate(()=>{const sm=window.game.scene,r=sm.render.bind(sm);window.__draw=true;sm.render=(x)=>{if(window.__draw)r(x);};});
const step=(n,draw=true)=>page.evaluate((n,draw)=>{for(let i=0;i<n;i++){window.__draw=draw&&i===n-1;window.__t+=16;try{window.game.loop.step(window.__t);}catch(e){throw new Error(e.message+' @@ '+(e.stack||'').split('\n').slice(1,7).map(l=>l.trim().replace(/http.*?5173/,'')).join(' < '));}}window.__draw=true;},n,draw);
const J=JSON.stringify;
const live=(f)=>`import(performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('${f}')).pop())`;
const bag=live('/src/potions/PotionSave.ts')+".then(m=>{for(const k of ['damage:l','damage:b','damage:g','damage:x','heal:b','speed:g','clock:b','burning:b','sea:b','growth:b','swift:b','brawler:g','charge:b','vile:b','gamble:x','harmony:b','respite:b','angler:b','mining:b','economy:g','progression:b','slayer:l','cure:b','nightmare:b','damage+heal:b'])m.givePotion(k);for(const k of ['damage:b','heal:x','speed:l','clock:b','burning:g'])m.drink(k);for(const c of ['treasure-common','treasure-rare','treasure-epic','treasure-legend','item-common','item-rare','item-epic','item-legend','vile'])m.giveCrate(c,2);SC});";
const camp=live('/src/isles/IslesSave.ts')+".then(m=>{if(!m.hasActive()){m.createSlot(0,'W','fire');m.setActive(0);}m.gainRod('rod-iron');m.gainRod('rod-delver');for(const f of ['fish-minnow','fish-eel','fish-kingscale','fish-cinder-sprat'])m.give(f,3);m.giveCup('a');m.giveCup('b');m.S().quests={'emberport-first-catch':{stage:0,n:0,took:[],vile:2}};SC});";
const list=[['bagp','QuestLogScene',{tab:'inventory',place:'hub'},bag.replace('SC','sc.render()')],
['bagc','QuestLogScene',{tab:'inventory',place:'menu'},bag.replace('SC',"sc.children.list.filter(o=>o.type==='Rectangle'&&o.input&&o.height===26)[1].emit('pointerdown')")],
['bagq','QuestLogScene',{tab:'quests',place:'hub'}],
...['quests','satchel','chalices','log','journal','element'].map((p,i)=>['camp'+p,'QuestLogScene',{tab:'inventory',place:'campaign',campaign:true},camp.replace('SC',"sc.tab='campaign';sc.render();setTimeout(()=>{const t=sc.children.list.filter(o=>o.type==='Rectangle'&&o.input&&o.height===26);if("+i+")t["+i+"].emit('pointerdown')},0)")]),
...[['crate1','treasure-common',12],['crate2','treasure-legend',26],['crate3','item-legend',60]].map(([t,id])=>[t,'CrateScene',{id,campaign:false}]),
['bossd','MenuScene',{mode:'boss'},"sc.playerChoice='fire';sc.selectionPhase='difficulty';sc.renderPhase(960,640,480)"],
['contract','MenuScene',{mode:'bounty',bounty:{key:'k',name:'Old Scorch',elementId:'fire',emoji:'',color:0xff5511,difficulty:4,mutationIds:[],reward:2}},"sc.playerChoice='water';sc.selectionPhase='difficulty';sc.renderPhase(960,640,480)"],
['bench','MenuScene',{},"sc.playerChoice='fire';sc.enemyChoice='water';sc.secretModeId='tagteam';sc.selectionPhase='teamPlayer';sc.renderPhase(960,640,480)"],
['wanted','MenuScene',{},"sc.playerChoice='fire';sc.selectionPhase='questBounty';sc.renderPhase(960,640,480)"],
['mut','MenuScene',{},"sc.playerChoice='fire';sc.enemyChoice='water';sc.selectionPhase='difficulty';import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/data/MutationTree.ts'))).then(m=>{for(const id of m.rollMutations(14))m.chosenMutations.add(id);sc.renderPhase(960,640,480)})"],['rflow','RankedBanScene',{},"sc.fillRandom();sc.confirm();window.__adv=()=>{const h=[];const walk=o=>{if(o.list)o.list.forEach(walk);else if(o.type==='Rectangle'&&o.input&&o.width===470)h.push(o);};sc.children.list.forEach(walk);h[0].emit('pointerdown');}"],
['room','OnlineLobbyScene',{},"sc.showRoom();sc.others.set(1,{elementId:'water',focusId:null,upgrades:[],masteryBinds:{},masteryOn:true,skin:null,bond:null,ready:true,inLobby:true});sc.refreshRoomWidgets()"],
['hosting','OnlineLobbyScene',{},"sc.showJoining()"],
['strongp','StrongholdSetupScene',{picks:['fire','water','ice']},"sc.showTower('ice')"],
['islesf','IslesSlotScene',{},"import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/isles/IslesSave.ts'))).then(m=>{m.createSlot(0,'Wanderer 1','fire');m.createSlot(1,'Wanderer 2','ice');sc.render()})"],
['islep','IslesSlotScene',{},"sc.mode='pick';sc.render()"],
['legf','LegendsScene',{},"import('/src/legends/LegendsRun.ts').then(m=>{m.newRun(0,'fire',0);m.newRun(1,'hunt',0);sc.render()})"],
['legt','LegendsScene',{},"sc.element='fire';sc.phase='tier';sc.render()"],
['lege','LegendsScene',{},"sc.phase='element';sc.render()"],['splash','EncounterScene',{playerElement:'fire',difficulty:4,mutationLevel:12}],['win','GameOverScene',{playerWon:true,difficulty:3,rewardMult:1.5,playerElementId:'fire',enemyElementId:'water'}],['loss','GameOverScene',{playerWon:false,difficulty:3,playerElementId:'fire',enemyElementId:'justice'}],['encwin','GameOverScene',{playerWon:true,difficulty:3,rewardMult:1.35,playerElementId:'fire',encounter:{playerElement:'fire',foe:{elementId:'water',difficulty:3,mutationLevel:5,mutations:[],upgrades:[],masteryOn:false,binds:{},charms:[],focus:null}}}],['lost','GameOverScene',{playerWon:false,difficulty:0,mode:'invasion',playerElementId:'fire'}],['banned','RankedBanScene',{},'sc.fillRandom();sc.confirm()'],['rsel','RankedSelectScene',{playerBans:['water','life'],botBans:['earth','oil']}],['inter','RankedIntermissionScene',{ranked:{step:4,wins:0,losses:0,playerElement:'fire',enemyElement:'justice',playerBans:[],botBans:[],npcFocus:null},playerWon:true}],['series','RankedIntermissionScene',{ranked:{step:4,wins:1,losses:1,playerElement:'fire',enemyElement:'justice',playerBans:[],botBans:[],npcFocus:null},playerWon:true}],['enc','EncounterScene',{playerElement:'fire',difficulty:2,mutationLevel:8}],['ban','RankedBanScene',{}],['reality','RealityPickScene',{kind:'trials'}],['title','TitleScene',{}],['battle','TitleScene',{},"sc.openCategory(sc.categories()[1])"],['adv','TitleScene',{},"sc.openCategory(sc.categories()[2])"],['foe','MenuScene',{},"sc.playerChoice='fire';sc.selectionPhase='enemy';sc.renderPhase(960,640,480);const h=sc.children.list.filter(o=>o.type==='Zone'&&o.input&&o.width<110&&o.depth===14||o.type==='Zone'&&o.input&&o.width<110);h[30].emit('pointerdown')"],['pick','MenuScene',{}],
['fork','MenuScene',{},"sc.playerChoice='fire';sc.selectionPhase='encounterChoice';sc.renderPhase(960,640,480)"],
['setup','MenuScene',{encounterWith:'fire'}],
['difficulty','MenuScene',{},"sc.playerChoice='fire';sc.enemyChoice='water';sc.selectionPhase='difficulty';sc.renderPhase(960,640,480)"],
['map','MenuScene',{},"sc.playerChoice='fire';sc.enemyChoice='water';sc.selectionPhase='mapSelect';sc.renderPhase(960,640,480)"],
['invasion','MenuScene',{mode:'invasion'},"sc.playerChoice='fire';sc.selectionPhase='difficulty';sc.renderPhase(960,640,480)"],
['ranked','RankedScene',{}],['legends','LegendsScene',{}],['online','OnlineLobbyScene',{}],['strong','StrongholdSetupScene',{}],
['isleslots','IslesSlotScene',{}],['shop','ShopScene',{}],['lab','LabScene',{}],['trophies','AchievementsScene',{}],['quests','QuestScene',{}],['crest','CrestScene',{}],['shop2','ShopScene',{page:1}],['lab2','LabScene',{}],['mix','PotionBenchScene',{},bag.replace('SC',"sc.pair=['damage:b','speed:b'].filter(k=>m.countOf(k));sc.pair[1]??='heal:b';sc.render()")],['hubpool','HubScene',{},"sc.me.x=1190;sc.me.y=70"],['angler','HubScene',{},""+bag.replace('SC',"m.givePotion('sea@fire:b',2);m.givePotion('sea@sound:b',1);sc.scene.get('HubUiScene').openAngler()")],
['gameover','GameOverScene',{winner:'player',playerElementId:'fire',npcElementId:'water',difficultyId:'normal'}],['audio','AudioSettingsScene',{parentSceneKey:'TitleScene'}],['pause','PauseMenuScene',{}]];
for(const [tag,key,data,js] of list.filter(l=>!process.env.ONLY||process.env.ONLY.split(',').includes(l[0]))){errs=[];try{
 await page.evaluate((key,data)=>{const m=window.game.scene;const a=m.getScenes(true);for(const s of a.slice(1))m.stop(s.scene.key);a[0].scene.start(key,data);},key,data);
 await step(6); if(js)await page.evaluate((k,js)=>new Function('sc',js)(window.game.scene.getScene(k)),key,js);
 for(let i=0;i<4;i++){await step(+(process.env.FRAMES??25),i===3);await new Promise(r=>setTimeout(r,30));} lap(tag);
 await page.screenshot({path:`${S}/shots/${tag}.png`});}catch(e){errs.push('H '+(process.env.STACK?e.stack.slice(0,900):e.message.slice(0,150)));}
 console.log(tag,errs.slice(0,2).join(' | ')||'ok');}
await b.close();
