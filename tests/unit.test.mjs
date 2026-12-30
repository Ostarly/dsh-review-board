import test from 'node:test';
import assert from 'node:assert/strict';

import {
  suggestLogicalWidth,
  getLogicalSize,
  getCompareLayout,
  getFitZoom,
  getDiffGridSize,
  placeBadge,
  cmpRegionToImageRegion,
  imageRegionToCmpRect,
  measureTwoPoints,
  sampleRgba,
  rgbToHex,
} from '../src/geometry.js';
import { computeDiff } from '../src/diff.js';
import {VisionService} from '../index.js';
import {parseFindings,semanticIssues,validMeasurements} from '../src/vision.js';
import { groupIssues, mergeResults, verifyVersion } from '../src/review.js';
import { annotate } from '../src/annotations.js';
import {
  buildIssueNumberMap,
  buildMarkdownReport,
  buildExportFilename,
  countIssuesByStatus,
  formatReportDate,
  selectExportIssues,
} from '../src/report.js';
import { zh, en } from '../src/locales.js';

function makeRgba(width, height, fill = [240, 240, 240, 255]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return data;
}

function paintRect(data, width, x, y, w, h, color = [220, 30, 40, 255]) {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      const i = (py * width + px) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = color[3];
    }
  }
}

test('logical width suggestion covers common export sizes and can be overridden', () => {
  assert.equal(suggestLogicalWidth(1125), 375);
  assert.equal(suggestLogicalWidth(1179), 393);
  assert.equal(suggestLogicalWidth(750), 375);
  assert.equal(suggestLogicalWidth(390), 390);
  assert.equal(suggestLogicalWidth(999), 333);
  assert.equal(suggestLogicalWidth(0), 375);
  assert.equal(suggestLogicalWidth('bad'), 375);
});

test('logical dimensions derive from native width and scale', () => {
  const logical = getLogicalSize({ width: 1179, height: 2556 }, 393);
  assert.equal(logical.width, 393);
  assert.equal(logical.height, 852);
  assert.equal(logical.scale, 3);
});

test('compare layout keeps logical sizes by default and uniformly scales when align-by-width is on', () => {
  const design = { width: 375, height: 812 };
  const actual = { width: 393, height: 852 };
  const plain = getCompareLayout(design, actual, false);
  assert.equal(plain.width, 393);
  assert.equal(plain.height, 852);
  assert.deepEqual(plain.designRect, { x: 0, y: 0, width: 375, height: 812 });
  assert.deepEqual(plain.actualRect, { x: 0, y: 0, width: 393, height: 852 });

  const aligned = getCompareLayout(design, actual, true);
  assert.equal(aligned.width, 393);
  assert.equal(aligned.designRect.width, 393);
  assert.ok(Math.abs(aligned.designRect.height - 812 * 393 / 375) < 1e-6);
  assert.equal(aligned.actualRect.width, 393);
  assert.equal(aligned.actualRect.height, 852);
});

test('fit zoom fits both images in side-by-side and comparison layout in single view', () => {
  const design = { width: 375, height: 812 };
  const actual = { width: 393, height: 852 };
  const layout = getCompareLayout(design, actual, false);
  const side = getFitZoom('side', 800, 700, layout, 24, 16);
  assert.ok((800 - 16) / 2 - 48 >= actual.width * side);
  assert.ok(700 - 48 >= actual.height * side);
  const single = getFitZoom('overlay', 800, 700, layout, 24, 16);
  assert.ok(800 - 48 >= layout.width * single);
  assert.ok(700 - 48 >= layout.height * single);
});

test('side-by-side fit zoom respects align-by-width layout rects', () => {
  const design = { width: 300, height: 600 };
  const actual = { width: 400, height: 600 };
  const aligned = getCompareLayout(design, actual, true);
  assert.equal(aligned.designRect.width, 400);
  assert.ok(Math.abs(aligned.designRect.height - 800) < 1e-6);
  const side = getFitZoom('side', 1000, 900, aligned, 24, 16);
  const pane = (1000 - 16) / 2;
  const expected = Math.min((pane - 48) / 400, (900 - 48) / 800);
  assert.ok(Math.abs(side - expected) < 1e-9);
});

test('diff grid caps the longest dimension', () => {
  const grid = getDiffGridSize({ width: 390, height: 844 });
  assert.equal(grid.width, 390);
  assert.equal(grid.height, 844);
  const capped = getDiffGridSize({ width: 2400, height: 1200 }, 1200);
  assert.equal(capped.width, 1200);
  assert.equal(capped.height, 600);
});

test('pixel diff finds the changed block and ignores identical pixels', () => {
  const width = 40;
  const height = 40;
  const design = makeRgba(width, height);
  const actual = makeRgba(width, height);
  paintRect(actual, width, 10, 12, 10, 8);
  const result = computeDiff(design, actual, width, height, { threshold: 20, blockSize: 4, minBlockPixels: 2, minRegionPixels: 8 });
  assert.equal(result.regions.length, 1);
  const region = result.regions[0];
  assert.ok(region.x <= 10 / width);
  assert.ok(region.y <= 12 / height);
  assert.ok(region.x + region.width >= 20 / width);
  assert.ok(region.y + region.height >= 20 / height);
  assert.equal(result.changedPixels, 80);
  assert.ok(result.heat.some((v, i) => i % 4 === 3 && v > 0));

  const identical = computeDiff(design, design, width, height, { threshold: 20 });
  assert.equal(identical.changedPixels, 0);
  assert.equal(identical.regions.length, 0);
});

test('measure both full boxes, not the two disjoint strips of a moved button', () => {
  const a=makeRgba(160,120), b=a.slice();
  paintRect(a,160,20,40,120,40);
  paintRect(b,160,20,32,120,40);
  const {regions}=computeDiff(a,b,160,120);
  assert.equal(regions.length,1);
  assert.deepEqual(regions[0].design,{x:20/160,y:40/120,width:120/160,height:40/120});
  assert.deepEqual(regions[0].actual,{x:20/160,y:32/120,width:120/160,height:40/120});
  const note=annotate(regions[0],getCompareLayout({width:320,height:240},{width:320,height:240}));
  assert.match(note.description,/向上16/);
  assert.match(note.suggestion,/向下16/);
});

test('report size and fill color together, ignore non-overlapping padding', () => {
  const a=makeRgba(160,120), b=a.slice();
  paintRect(a,160,20,40,120,40,[37,39,47]);
  paintRect(b,160,20,40,114,26,[22,24,33]);
  paintRect(b,160,150,0,10,120);
  const {regions}=computeDiff(a,b,160,120,{threshold:12,overlapWidth:150});
  assert.equal(regions.length,1);
  const note=annotate(regions[0],getCompareLayout({width:160,height:120},{width:160,height:120}));
  assert.match(note.description,/120×40 → 114×26/);
  assert.match(note.description,/#25272F → #161821/);
});

test('unpaired additions do not invent a corresponding design box', () => {
  const a=makeRgba(80,100), b=a.slice();
  paintRect(b,80,25,10,25,20);
  const {regions}=computeDiff(a,b,80,100);
  assert.equal(regions[0].design,null);
  assert.equal(regions[0].changed[0],'added');
  assert.equal(computeDiff(b,a,80,100).regions[0].actual,null);
});

test('recolored thin rounded outline retains both full bounds and a separate interior change', () => {
  const a=makeRgba(160,100), b=makeRgba(160,100);
  for (const image of [a,b]) {
    const color=image===a?[210,210,210,255]:[186,40,69,255];
    for(let y=0;y<40;y++) {
      const inset=[8,5,3,2,1,1,1,0][Math.min(y,39-y)] ?? 0;
      const stroke=[112,3,2,1][Math.min(y,39-y)] ?? 1;
      paintRect(image,160,16+inset,20+y,stroke,1,color);
      paintRect(image,160,144-inset-stroke,20+y,stroke,1,color);
    }
  }
  paintRect(b,160,60,32,35,14);
  const {regions,heat}=computeDiff(a,b,160,100,{threshold:12});
  assert.equal(regions.length,2);
  const outline=regions.find(r=>r.kind==='border');
  assert.deepEqual(outline.design,{x:0.1,y:0.2,width:0.8,height:0.4});
  assert.deepEqual(outline.actual,outline.design);
  assert.deepEqual(outline.changed,['color']);
  assert.deepEqual(outline.colors,[0xd2d2d2,0xba2845]);
  assert.ok(regions.some(r=>r.changed?.includes('added')));
  assert.ok(heat[(20*160+80)*4+3]);
});

test('parallel rules with no sides are not combined into an outline',()=>{
  const a=makeRgba(160,100), b=makeRgba(160,100);
  for(const y of [20,59]) {
    paintRect(a,160,24,y,112,1,[210,210,210,255]);
    paintRect(b,160,24,y,112,1);
  }
  const {regions}=computeDiff(a,b,160,100,{threshold:12});
  assert.equal(regions.length,2);
  assert.ok(regions.every(r=>r.kind!=='border'));
});

test('adjacent badges stay disjoint and inside their respective panes',()=>{
  const taken=[],bounds={left:10,right:200,top:0,bottom:160};
  for(const y of [30,34,39]) {
    const pos=placeBadge({x:5,y,width:120,height:14},20,16,bounds,taken);
    assert.ok(pos && pos.x>=10 && pos.x+20<=200 && pos.y>=0 && pos.y+16<=160);
  }
  for(const a of taken) for(const b of taken) if(a!==b) assert.ok(Math.abs(a.x-b.x)>=20 || Math.abs(a.y-b.y)>=16);
});

test('a dense texture is not a full-width text row',()=>{
  const w=375,h=360,a=makeRgba(w,h);
  let seed=0;
  for(let i=0;i<w*h;i++) {
    seed=(seed*1664525+1013904223)>>>0;
    const c=seed%256;
    a.set([c,c,c,255],4*i);
  }
  const b=a.slice();
  paintRect(a,w,30,150,315,50);
  paintRect(b,w,30,158,315,50);
  const {regions}=computeDiff(a,b,w,h,{threshold:12});
  assert.equal(regions.length,1);
  assert.equal(regions[0].kind,'fill');
  assert.equal(regions[0].actual.height,50/h);
});

test('ignored top region removes candidates in that band', () => {
  const width = 30;
  const height = 40;
  const design = makeRgba(width, height);
  const actual = makeRgba(width, height);
  paintRect(actual, width, 4, 2, 12, 6);
  const full = computeDiff(design, actual, width, height, { threshold: 20, blockSize: 4, minBlockPixels: 1, minRegionPixels: 4 });
  assert.equal(full.regions.length, 1);
  const ignored = computeDiff(design, actual, width, height, { threshold: 20, ignoreTop: 12, blockSize: 4, minBlockPixels: 1, minRegionPixels: 4 });
  assert.equal(ignored.regions.length, 0);
  assert.equal(ignored.changedPixels, 0);
});

test('comparison region maps back and forth to image normalized space', () => {
  const design = { width: 375, height: 812 };
  const actual = { width: 393, height: 852 };
  const layout = getCompareLayout(design, actual, true);
  const norm = { x: 0.25, y: 0.5, width: 0.5, height: 0.25 };
  const designRegion = cmpRegionToImageRegion(norm, layout, layout.designRect);
  const rect = imageRegionToCmpRect(designRegion, layout.designRect);
  const original = {
    x: norm.x * layout.width,
    y: norm.y * layout.height,
    width: norm.width * layout.width,
    height: norm.height * layout.height,
  };
  assert.ok(Math.abs(rect.x - original.x) < 1e-6);
  assert.ok(Math.abs(rect.width - original.width) < 1e-6);
  // region entirely below the shorter image is not mapped onto that image
  const bottom = cmpRegionToImageRegion({ x: 0, y: 0.999, width: 1, height: 0.001 }, layout, layout.designRect);
  assert.equal(bottom, null);
});

test('measurement and 3x3 color sampling', () => {
  const m = measureTwoPoints({ x: 10, y: 10 }, { x: 13, y: 14 }, 3);
  assert.equal(m.dx, 3);
  assert.equal(m.dy, 4);
  assert.equal(m.dist, 5);
  assert.equal(m.nativeDist, 15);

  const data = makeRgba(3, 3, [255, 77, 103, 255]);
  const sample = sampleRgba(data, 3, 3, 1, 1, 1);
  assert.equal(sample.hex, '#FF4D67');
  assert.deepEqual(sample.rgb, [255, 77, 103]);
  assert.equal(sampleRgba(data, 3, 3, 9, 9, 1), null);
  assert.equal(rgbToHex(0, 8, 255), '#0008FF');
});

test('markdown report includes confirmed issues by default and can include pending', () => {
  const issues = [
    {
      id: 'UI-001',
      source: 'diff',
      category: 'visual',
      severity: 'P2',
      title: '邀请按钮边距不足',
      description: '像素差异候选区域',
      suggestion: '人工复核',
      designRegion: { x: 0.1, y: 0.2, width: 0.3, height: 0.1 },
      actualRegion: { x: 0.1, y: 0.2, width: 0.3, height: 0.1 },
      status: 'confirmed',
    },
    { id: 'UI-002', source: 'manual', title: '待确认项', status: 'pending' },
    { id: 'UI-003', source: 'diff', title: '忽略项', status: 'ignored' },
  ];
  const md = buildMarkdownReport({
    taskName: '邀请好友页',
    platform: 'ios',
    createdAt: new Date(2026, 11, 22, 21, 30).getTime(),
    designLogicalWidth: 375,
    actualLogicalWidth: 393,
    issues,
    lang: 'zh',
  });
  assert.match(md, /# UI 走查报告 — 邀请好友页/);
  assert.match(md, /邀请按钮边距不足/);
  assert.doesNotMatch(md, /待确认项/);
  assert.doesNotMatch(md, /忽略项/);
  assert.match(md, /- 优先级: P2/);
  assert.equal(selectExportIssues(issues, false).length, 1);
  assert.equal(selectExportIssues(issues, true).length, 2);
  const mdPending = buildMarkdownReport({ taskName: 'A', issues, includePending: true, lang: 'en' });
  assert.match(mdPending, /UI Review Report — A/);
  assert.match(mdPending, /Pending item|待确认项/);
});

test('report filename is sanitized', () => {
  assert.equal(buildExportFilename('邀请/好友:页*', 'md'), '邀请_好友_页_.md');
  assert.equal(buildExportFilename('   ', 'png', 'en'), 'ui-review.png');
});

test('report helpers share status counts, issue numbering and date fallback', () => {
  const a = { id: 'a', status: 'confirmed' };
  const b = { id: 'b', status: 'pending' };
  const c = { id: 'c', status: 'ignored' };
  assert.deepEqual(countIssuesByStatus([a, b, c]), { confirmed: 1, pending: 1, ignored: 1 });
  const numbers = buildIssueNumberMap([a, b, c]);
  assert.equal(numbers.get(a), '01');
  assert.equal(numbers.get(c), '03');
  assert.equal(formatReportDate(null), '—');
  assert.equal(formatReportDate('not-a-date'), '—');
  assert.equal(formatReportDate(new Date(2026, 11, 22, 21, 30).getTime()), '2026-12-22 21:30');
});

test('zh and en dictionaries stay in sync', () => {
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
  for (const key of Object.keys(zh)) {
    assert.ok(zh[key].trim().length > 0, `empty zh value for ${key}`);
    assert.ok(en[key].trim().length > 0, `empty en value for ${key}`);
  }
});

const frame=getCompareLayout({width:400,height:800},{width:400,height:800});
function moving(kind,x,y,w,h,dx=0,color=false) {
  const design={x:x/400,y:y/800,width:w/400,height:h/800};
  const actual={...design,x:(x+dx)/400,y:(y-10)/800};
  return {...actual,design,actual,kind,pixels:100,colors:[0xAAB3CF,0xFFBC56],changed:color?['position','color']:['position']};
}
test('one aligned card move, separate color and relative offset, independent adjacent card',()=>{
  const card=[moving('border',20,100,350,120),moving('fill',21,101,348,118),moving('line',36,120,120,20)];
  const groups=groupIssues(card,frame,'zh');
  assert.equal(groups.length,1);
  assert.equal(groups[0].count,1);
  const combined=groupIssues([...card,moving('line',36,170,180,14,0,true)],frame,'zh');
  assert.equal(combined[0].count,2);
  assert.equal(combined[0].description.match(/向上10/g).length,1);
  assert.match(combined[0].description,/#AAB3CF → #FFBC56/);
  const other=groupIssues([...card,moving('detail',200,160,12,12,6),moving('fill',20,252,350,120)],frame,'zh');
  assert.equal(other.length,2);
  assert.match(other[0].description,/向右6/);
  assert.equal(other[0].description.match(/向上10/g).length,1);
  assert.equal(verifyVersion(combined,groups).changed.length,1);
  assert.equal(verifyVersion(groups,[]).absent.length,1);
  assert.equal(verifyVersion(groups,[...groups,...groups]).added.length,1);
});

test('group identity survives language changes, but not changed color evidence',()=>{
  const region=moving('line',50,200,100,20,0,true);
  const [zhIssue]=groupIssues([region],frame,'zh');
  const enIssues=groupIssues([region],frame,'en');
  const edited={...zhIssue,status:'confirmed',title:'Reviewed'};
  assert.equal(mergeResults([edited],enIssues)[0],edited);
  assert.equal(verifyVersion([zhIssue],enIssues).same.length,1);
  const changed=groupIssues([{...region,colors:[0xAAB3CF,0x001122]}],frame);
  assert.equal(mergeResults([edited],changed)[0].status,'pending');
});

test('a thin independent interior line is retained, including when a card moves',()=>{
  const line={x:100/400,y:130/800,width:150/400,height:1/800,pixels:45};
  const [issue]=groupIssues([moving('fill',20,100,350,120),line],frame);
  assert.equal(issue.count,2);
});

test('only bounded, typed semantic findings can be displayed',()=>{
  const row={role:'title',kind:'copy',ref:1};
  for(const invalid of [{...row,ref:0},{...row,ref:2},{...row,role:'constructor'},{...row,kind:'CSS'},
    {...row,html:'<b>'},{kind:'icon',role:'icon',box:[0,0,2,1]},{kind:'icon',role:'icon',box:[0,0,0,1]}]) {
    assert.throws(()=>parseFindings(JSON.stringify([invalid]),1));
  }
  assert.throws(()=>parseFindings(JSON.stringify(Array(17).fill(row)),1));
  const [base]=groupIssues([moving('line',10,10,80,20)],frame);
  const rows=parseFindings(JSON.stringify([row,row]),1);
  assert.equal(rows.length,1);
  const [issue]=semanticIssues(rows,[base],'zh','Stub');
  assert.equal(issue.relatedId,base.id);assert.equal(issue.status,'pending');assert.equal(issue.source,'ai');
  assert.equal(validMeasurements([{ref:1,category:'layout',design:null,actual:[0,0,1,1],text:'edited'}]),false);
});

test('Host refuses unconfirmed, cancelled, non-owner and text routes before storing attachments',async()=>{
  let saved=0,calls=0;
  const ctx={invocation:{peer:{principal:{kind:'owner'}}},attachments:{async admitPromptContent(parts){saved++;return parts;}},
    llm:{listProviders:()=>[{id:'p'}],listModels:async()=>[{id:'vision'},{id:'text'}],
      resolveModelInfo:async(_,id)=>({inputModalities:id==='vision'?['image']:['text']}),
      prepareCall:async config=>({config,inputModalities:['image'],async *stream(options){
        calls++;assert.equal(options.messages[0].content.length,3);assert.equal(options.tools,undefined);
        yield {type:'text-delta',text:'['};yield {type:'text-delta',text:']'};
      }})}};
  const service=new VisionService(ctx),signal=new AbortController().signal;
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRfcAAAAASUVORK5CYII=';
  const req={provider:'p',model:'vision',images:[png,png],local:[],confirmed:true};
  assert.deepEqual(await service.models(signal),[{provider:'p',model:'vision'}]);
  await assert.rejects(service.inspect({...req,confirmed:false},signal));
  await assert.rejects(service.inspect({...req,model:'text'},signal));
  await assert.rejects(service.inspect(req,AbortSignal.abort()));
  ctx.invocation.peer.principal.kind='guest';await assert.rejects(service.inspect(req,signal));
  assert.equal(saved,0);assert.equal(calls,0);
  ctx.invocation.peer.principal.kind='owner';assert.deepEqual(await service.inspect(req,signal),[]);
  assert.equal(saved,1);assert.equal(calls,1);
});

test('nested button and text share the inner move without double billing it',()=>{
  const [issue]=groupIssues([moving('border',20,100,350,120),moving('fill',40,130,200,55,6),
    moving('line',60,140,100,18,6,true)],frame);
  assert.equal(issue.count,3);
  assert.equal(issue.description.match(/向右6/g).length,1);
  assert.equal(issue.description.match(/向上10/g).length,1);
  assert.match(issue.description,/#FFBC56/);
});
