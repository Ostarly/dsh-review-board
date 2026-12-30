import {annotate} from './annotations.js';
import {formatNumber as fmt} from './geometry.js';

const area=r=>r.width*r.height;
const delta=r=>r.design && r.actual ? [r.actual.x-r.design.x,r.actual.y-r.design.y] : [0,0];
const container=r=>r.kind==='fill' || r.kind==='border';
const contains=(a,b,w,h,pad=1)=>a && b && (a.x-b.x)*w<=pad && (a.y-b.y)*h<=pad &&
  (b.x+b.width-a.x-a.width)*w<=pad && (b.y+b.height-a.y-a.height)*h<=pad;
const union=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),
  width:Math.max(a.x+a.width,b.x+b.width)-Math.min(a.x,b.x),
  height:Math.max(a.y+a.height,b.y+b.height)-Math.min(a.y,b.y)});

export function coordinates(box,rect,lang) {
  if(!box || !rect) return '—';
  return `${lang==='zh'?'左':'x '}${fmt(box.x*rect.width)} · ${lang==='zh'?'顶':'y '}${fmt(box.y*rect.height)} · ${fmt(box.width*rect.width)}×${fmt(box.height*rect.height)} px`;
}

function sameTextRun(a,b,w,h) {
  if(!a.design || !a.actual || !b.design || !b.actual || !a.changed.includes('position') || !b.changed.includes('position')) return false;
  if(![a,b].every(r=>r.kind==='line' || r.kind==='detail') || (a.kind!=='line' && b.kind!=='line')) return false;
  const [dx,dy]=delta(a), [ex,ey]=delta(b);
  if(Math.abs(dx-ex)*w>0.5 || Math.abs(dy-ey)*h>0.5 || a.colors.some((c,i)=>c!==b.colors[i])) return false;
  const gapX=Math.max(a.x-b.x-b.width,b.x-a.x-a.width)*w;
  const gapY=Math.max(a.y-b.y-b.height,b.y-a.y-a.height)*h;
  return (gapY< -Math.min(a.height,b.height)*h*0.35 && gapX<=Math.max(10,Math.min(a.height,b.height)*h*0.6)) ||
    (gapY>=0 && gapY<=Math.max(a.height,b.height)*h+1 && Math.abs(a.x-b.x)*w<=3 && a.kind===b.kind);
}

function groupRegions(regions,w,h) {
  const groups=[];
  for(const region of regions.filter(r=>r.kind).sort((a,b)=>area(b)-area(a))) {
    const parent=groups.find(({root})=>container(root) && root.height*h>=10 && root.width*w>=16 && area(root)<0.85 &&
      (!region.design || contains(root.design,region.design,w,h)) && (!region.actual || contains(root.actual,region.actual,w,h)));
    if(parent) {parent.parts.push(region);continue;}
    const row=groups.find(({root})=>sameTextRun(root,region,w,h));
    if(row) {
      const a=row.root;
      row.root={...a,...union(a,region),kind:'line',design:union(a.design,region.design),actual:union(a.actual,region.actual),
        pixels:a.pixels+region.pixels,changed:[...new Set([...a.changed,...region.changed])]};
      continue;
    }
    groups.push({root:region,parts:[]});
  }
  for(const r of regions.filter(r=>!r.kind)) {
    // Keep unexplained pixels available for inspection. Thin fringe samples often straddle two positions.
    const parent=groups.find(({root})=>{
      if(root.design && root.actual) return contains(union(root.design,root.actual),r,w,h,2.01);
      return container(root) && contains(root.design||root.actual,r,w,h,1.01);
    });
    if(parent) parent.parts.push(r);
    else groups.push({root:r,parts:[]});
  }
  return groups;
}

export function groupIssues(regions,layout,lang='zh') {
  const {width:w,height:h}=layout;
  const text=(zh,en)=>lang==='zh'?zh:en;
  return groupRegions(regions,w,h).map(({root,parts})=>{
    const base=annotate(root,layout,lang);
    const bounds=note=>({design:coordinates(note.designRegion,layout.designRect,lang),
      actual:coordinates(note.actualRegion,layout.actualRect,lang)});
    const [dx,dy]=delta(root);
    const tags=new Set(), details=[];
    const lines=parts.filter(r=>r.kind==='line').sort((a,b)=>a.y-b.y);
    const paired=root.design && root.actual;
    const parents=[];
    let count=0;
    for(const r of [root,...parts]) {
      const child=r!==root;
      const parent=child && paired && r.design && r.actual && parents.find(p=>
        contains(p.design,r.design,w,h) && contains(p.actual,r.actual,w,h));
      const relative=!!parent;
      const [px,py]=parent?delta(parent):[0,0];
      if(container(r) && r.design && r.actual) parents.unshift(r);
      const [x,y]=delta(r);
      let changes=[...(r.changed || ['visual'])];
      if(relative && parent.changed.includes('position')) {
        changes=changes.filter(c=>c!=='position');
        if(Math.abs(x-px)*w>0.5 || Math.abs(y-py)*h>0.5) changes.unshift('position');
      }
      if(relative && container(r) && parent.changed.includes('size') &&
        Math.abs((r.actual.width-r.design.width)-(parent.actual.width-parent.design.width))*w<0.5 &&
        Math.abs((r.actual.height-r.design.height)-(parent.actual.height-parent.design.height))*h<0.5) changes=changes.filter(c=>c!=='size');
      if(child && !r.kind && r.pixels<80) {
        const edge=paired?union(root.design,root.actual):root.design||root.actual;
        const nearX=Math.min(Math.abs(r.x-edge.x),Math.abs(r.x+r.width-edge.x-edge.width))*w;
        const nearY=Math.min(Math.abs(r.y-edge.y),Math.abs(r.y+r.height-edge.y-edge.height))*h;
        if((r.width*w<=4.01 && nearX<=2.01) || (r.height*h<=2.01 && nearY<=2.01)) continue;
      }
      if(child && !paired && r.changed?.length===1 && root.changed.includes(r.changed[0])) continue;
      if(!changes.length) continue;
      const note=annotate({...r,changed:changes},layout,lang,relative?[px,py]:undefined);
      const role=r.kind==='line' && child ? (lines.length>1 && r===lines[0]?text('首行文字','First line'):text('辅助文字','Supporting text')) :
        r.kind==='detail'?text('图标或图形','Icon or graphic') : r.kind==='border'?text('边框','Outline') :
        r.kind==='fill'?text('填充区域','Fill'):r.kind==='line'?text('文字行','Text row'):text('局部差异','Local change');
      for(const c of changes) tags.add(c==='position'?'layout':c==='added'||c==='missing'?'content':c);
      if(r.kind==='line') tags.add('typography');
      if(r.kind==='detail') tags.add('icon');
      if(r.kind==='border') tags.add('border');
      count+=changes.length;
      const label=!child && parts.length && container(root)?text('整体容器','Container'):role;
      details.push({...note,bounds:bounds(note),role:label,changes,colors:r.colors,relative});
    }
    const grouped=parts.length>0 && container(root);
    const title=grouped && paired?text(`组件区域 · ${count} 项差异`,`Component · ${count} changes`):base.title;
    const combined=details.length>1;
    const signature=JSON.stringify(details.map(d=>[d.designRegion,d.actualRegion,d.changes,d.colors]));
    return {...base,id:`diff-${root.kind||'residual'}-${JSON.stringify([base.designRegion,base.actualRegion])}`,
      source:'diff',bounds:bounds(base),title,details,count,tags:[...tags],signature,status:'pending',evidenceLevel:'C',pixels:root.pixels,
      severity:tags.has('content') || Math.max(Math.abs(dx*w),Math.abs(dy*h))>=9.999?'P1':base.severity,
      description:combined?details.map(d=>`${d.role}  ${d.description}`).join('\n'):base.description,
      suggestion:combined?[...new Set(details.map(d=>d.suggestion))].join('\n'):base.suggestion};
  });
}

export function mergeResults(previous,fresh) {
  const byId=new Map(fresh.map(item=>[item.id,item]));
  const kept=[];
  for(const item of previous) {
    if(item.source!=='diff') {kept.push(item);continue;}
    const next=byId.get(item.id);
    if(next) {
      kept.push(item.signature===next.signature || (!item.signature && item.status!=='pending') ? item : next);
      byId.delete(item.id);
    } else if(item.status!=='pending' && !item.signature) {
      // A legacy child can now belong to a larger group. Keep its human review as a manual note.
      kept.push({...item,source:'manual'});
    }
  }
  return [...kept,...byId.values()];
}

export function verifyVersion(previous,current) {
  const open=items=>items.filter(i=>i.source==='diff' && i.status!=='ignored');
  const remaining=open(current);
  const result={same:[],changed:[],absent:[],added:[]};
  for(const before of open(previous)) {
    const a=before.designRegion||before.actualRegion;
    let best=null,score=0.55;
    for(const after of remaining) {
      const b=after.designRegion||after.actualRegion;
      if(!a || !b || !!before.designRegion!==!!after.designRegion) continue;
      const intersection=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*
        Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
      const overlap=intersection/(area(a)+area(b)-intersection);
      if(overlap>score && (before.category===after.category || before.tags?.some(t=>after.tags?.includes(t)))) {best=after;score=overlap;}
    }
    if(!best) {result.absent.push(before);continue;}
    remaining.splice(remaining.indexOf(best),1);
    result[before.signature && before.signature===best.signature?'same':'changed'].push(best);
  }
  result.added=[...remaining];
  return result;
}
