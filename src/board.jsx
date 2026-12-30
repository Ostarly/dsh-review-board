import {useEffect,useRef,useState} from 'react';
import {ReviewPanel} from './panel.jsx';
import {loadTaskState,saveTask,saveSnapshots} from './storage.js';
import {loadImageFile,loadImageBlob,disposeAsset,downloadBlob} from './image-utils.js';
import {getLogicalSize,getCompareLayout,suggestLogicalWidth} from './geometry.js';
import {createDiffRunner} from './diff-runner.js';
import {analyze} from './analysis.js';
import {mergeResults,verifyVersion} from './review.js';
import {buildMarkdownReport,buildExportFilename,formatIssueNumber} from './report.js';

const uid=()=>crypto.randomUUID();
const count=task=>task?.checked ? task.issues.filter(i=>i.status!=='ignored').reduce((n,i)=>n+(i.count||1),0) : null;
const toggle=(list,id)=>list.includes(id)?list.filter(i=>i!==id):[...list,id];
const decode=image=>loadImageBlob(image.blob,image.name,image.mime);

function Preview({image}) {
  const [url,setUrl]=useState();
  useEffect(()=>{
    if(!image) {setUrl(null);return;}
    const src=URL.createObjectURL(image.blob);
    setUrl(src);
    return ()=>URL.revokeObjectURL(src);
  },[image?.blob]);
  return url?<img src={url} alt=""/>:null;
}

function Tile({record,name,open}) {
  return <figure>
    <figcaption><button onClick={()=>open()}>{name}　{count(record?.task)??'—'}</button></figcaption>
    <div className="pver-tile-image">
      <button className="pver-tile-open" aria-label={name} onClick={()=>open()}><Preview image={record?.actual}/></button>
      {record?.task?.issues.map((issue,index)=>{
        if(issue.status==='ignored') return null;
        let r=issue.actualRegion;
        if(!r && issue.designRegion && record.design && record.actual) {
          const {designLogicalWidth,actualLogicalWidth,alignByWidth}=record.task;
          const layout=getCompareLayout(getLogicalSize(record.design,designLogicalWidth),getLogicalSize(record.actual,actualLogicalWidth),alignByWidth);
          const sx=layout.designRect.width/layout.actualRect.width, sy=layout.designRect.height/layout.actualRect.height;
          const {x,y,width,height}=issue.designRegion;
          if(x*sx>=1 || y*sy>=1) return null;
          r={x:x*sx,y:y*sy,width:Math.min(width*sx,1-x*sx),height:Math.min(height*sy,1-y*sy)};
        }
        if(!r) return null;
        return <button className="pver-tile-mark" key={issue.id} title={issue.title} data-missing={!issue.actualRegion}
          style={{left:`${r.x*100}%`,top:`${r.y*100}%`,width:`${r.width*100}%`,height:`${r.height*100}%`}}
          onClick={()=>open(issue.id)}><span>{formatIssueNumber(index)}</span></button>;
      })}
    </div>
  </figure>;
}

export function Board(props) {
  return <SessionBoard key={props.sessionId} {...props}/>;
}

function SessionBoard(props) {
  const {sessionId,getLang}=props;
  const lang=getLang?.()?.toLowerCase().startsWith('en')?'en':'zh';
  const tr=(zh,en)=>lang==='zh'?zh:en;
  const indexKey=JSON.stringify(['ui-review-board',sessionId]);
  const key=id=>id==='first'?sessionId:JSON.stringify(['ui-review-version',sessionId,id]);
  const [board,setBoard]=useState(null);
  const [records,setRecords]=useState({});
  const [picked,setPicked]=useState([]);
  const [pages,setPages]=useState([]);
  const [naming,setNaming]=useState(null);
  const [jump,setJump]=useState(null);
  const [theme,setTheme]=useState('host');
  const [overlay,setOverlay]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [ready,setReady]=useState(false);
  const [reload,setReload]=useState(0);
  const controller=useRef(null), uploads=useRef(null), alive=useRef(true);
  const failure=tr('本地保存或读取失败，请检查存储空间和图片格式。','Check local storage space and image format.');
  useEffect(()=>{
    alive.current=true;
    let stopped=false;
    const initial={active:'first',projects:[{id:uid(),name:tr('我的项目','My project'),pages:[{id:uid(),name:tr('页面 01','Page 01'),versions:[{id:'first',name:tr('实现稿 01','Version 01')}]}]}]};
    loadTaskState(indexKey).then(({task})=>{
      if(stopped) return;
      const next=task?.board||initial;
      setBoard(next);setPicked([next.active]);
    }).catch(()=>{if(!stopped){setBoard(initial);setNotice(failure);}});
    return ()=>{stopped=true;alive.current=false;};
  },[]);
  const project=board?.projects.find(p=>p.pages.some(pg=>pg.versions.some(v=>v.id===board.active)));
  const page=project?.pages.find(pg=>pg.versions.some(v=>v.id===board.active));
  const active=board?.active;
  useEffect(()=>{
    if(!page) return;
    let stopped=false;
    Promise.all(page.versions.filter(v=>v.id!==active).map(async v=>[v.id,await loadTaskState(key(v.id))])).then(entries=>{
      if(!stopped) setRecords(old=>({...Object.fromEntries(entries),[active]:old[active]}));
    }).catch(()=>{if(!stopped) setNotice(failure);});
    return ()=>{stopped=true;};
  },[board,reload]);
  useEffect(()=>{
    const button=uploads.current?.parentElement?.querySelector('.pver-version[data-current=true]');
    if(button) button.scrollIntoView({inline:'nearest',block:'nearest'});
  },[active]);
  if(!page) return null;
  const current=records[active];
  const versions=page.versions;
  const selected=versions.filter(v=>picked.includes(v.id));
  const total=versions.reduce((n,v)=>n+(count(records[v.id]?.task)||0),0);
  const branch=next=>next.projects.find(p=>p.id===project.id).pages.find(pg=>pg.id===page.id);
  const previous=versions[versions.findIndex(v=>v.id===active)-1];
  async function perform(action) {
    if(busy || !controller.current) return;
    setBusy(true);setNotice('');
    try {
      const {snapshot,flush}=controller.current;
      await flush();
      if(alive.current) await action(snapshot);
    } catch {setNotice(failure);} finally {setBusy(false);}
  }
  async function persist(next,entries=[]) {
    await saveSnapshots([...entries,{sessionId:indexKey,task:{board:next}}]);
    if(next.active!==active) {
      setReady(false);
      setPicked(versions.some(v=>v.id===next.active)?[...new Set([...picked,next.active])]:[next.active]);
    }
    setBoard(next);setOverlay('');
  }
  function go(id,issueId) {
    setJump(issueId?{id,issueId}:null);
    if(id===active) {setOverlay('');return;}
    perform(()=>persist({...board,active:id}));
  }
  function manage(kind,target) {
    const label=kind==='project'?tr('项目','Project'):kind==='page'?tr('页面','Page'):tr('实现稿','Version');
    setNaming({kind,target,label});setOverlay('name');
  }
  function saveName(event) {
    event.preventDefault();
    const {kind,target}=naming;
    const name=event.currentTarget.elements.reviewName.value.trim();
    if(!name) return;
    const next=structuredClone(board);
    if(target) {
      const all=next.projects.flatMap(p=>[p,...p.pages.flatMap(pg=>[pg,...pg.versions])]);
      all.find(item=>item.id===target.id).name=name.slice(0,80);
    } else {
      const id=uid();
      const pg={id:uid(),name:kind==='page'?name:tr('页面 01','Page 01'),versions:[{id,name:tr('实现稿 01','Version 01')}]};
      if(kind==='page') next.projects.find(p=>p.id===project.id).pages.push(pg);
      else next.projects.push({id:uid(),name,pages:[pg]});
      next.active=id;
    }
    perform(()=>persist(next));
  }
  function add(files) {
    if(!files.length) return;
    perform(async({task,design})=>{
      if(!design) return;
      const next=structuredClone(board), list=branch(next).versions, added=[], entries=[];
      for(const file of files) {
        if(!alive.current) return;
        const id=uid();
        const actual=await loadImageFile(file);
        try {
          const version={...task,issues:[],dismissed:[],checked:false,createdAt:Date.now(),view:'workspace',
            actualLogicalWidth:current.actual?.width===actual.width?task.actualLogicalWidth:suggestLogicalWidth(actual.width)};
          entries.push({sessionId:key(id),task:version,design,actual});
          list.push({id,name:file.name.replace(/\.[^.]+$/,'')||`V${list.length+1}`});added.push(id);
        } finally {disposeAsset(actual);}
      }
      next.active=added[0];await persist(next,entries);setPicked([...new Set([...picked,...added])]);
    });
  }
  function batch() {
    perform(async()=>{
      const runner=createDiffRunner();
      let completed=0;
      try {
        for(const v of selected) {
          if(!alive.current) return;
          const record=await loadTaskState(key(v.id));
          if(!record.design || !record.actual) continue;
          const {task}=record;
          let d,a;
          try {
            d=await decode(record.design);a=await decode(record.actual);
            const layout=getCompareLayout(getLogicalSize(d,task.designLogicalWidth),getLogicalSize(a,task.actualLogicalWidth),task.alignByWidth);
            const {fresh}=await analyze(runner,d,a,layout,task.ignoreTop,task.ignoreBottom,lang);
            task.issues=mergeResults(task.issues,fresh.filter(i=>!task.dismissed?.includes(i.id)));
            task.checked=true;
            await saveTask(key(v.id),task);completed++;
          } finally {disposeAsset(d);disposeAsset(a);}
        }
        setNotice(`${tr('本地走查完成','Checked locally')} ${completed}/${selected.length}`);
      } finally {runner.dispose();setReady(false);setReload(n=>n+1);}
    });
  }
  function exportPages() {
    perform(async()=>{
      const reports=[];
      for(const p of board.projects) for(const pg of p.pages) if(pages.includes(pg.id)) for(const v of pg.versions) {
        const {task}=await loadTaskState(key(v.id));
        if(!task || (!task.checked && !task.issues?.length)) continue;
        reports.push(buildMarkdownReport({...task,lang,includePending:current.task.includePending,taskName:[p.name,pg.name,v.name].join(' / ')}));
      }
      if(reports.length) downloadBlob(new Blob([reports.join('\n\n---\n\n')],{type:'text/markdown;charset=utf-8'}),buildExportFilename(project.name,'md',lang));
      else setNotice(tr('所选页面暂无记录','No saved versions'));
    });
  }
  const directory=<>
    <h4>{tr('项目与页面','Projects and pages')}</h4>
    <button data-action="add-project" onClick={()=>manage('project')}>＋ {tr('新建项目','New project')}</button>
    {board.projects.map(p=><section key={p.id}>
      <div><strong>{p.name}</strong><small>{p.pages.length} {tr('页','pages')}</small><button aria-label={tr('重命名项目','Rename project')} onClick={()=>manage('project',p)}>✎</button></div>
      {p.pages.map(pg=><div key={pg.id} data-current={page.id===pg.id}>
        <input type="checkbox" aria-label={pg.name} checked={pages.includes(pg.id)} onChange={()=>setPages(toggle(pages,pg.id))}/>
        <button className="pver-page" onClick={()=>go(pg.id===page.id?active:pg.versions.at(-1).id)}>{pg.name}</button>
        <button aria-label={tr('重命名页面','Rename page')} onClick={()=>manage('page',pg)}>✎</button>
      </div>)}
      {p.id===project.id && <button data-action="add-page" onClick={()=>manage('page')}>＋ {tr('添加页面','New page')}</button>}
    </section>)}
    <button data-action="export-pages" disabled={!pages.length} onClick={exportPages}>{tr('导出所选页面','Export pages')} ({pages.length})</button>
    <small>{current?.task.includePending?tr('含待确认','With pending'):tr('仅已确认','Confirmed only')}</small>
  </>;
  function verification() {
    const prior=records[previous?.id]?.task, now=current?.task;
    if(!prior?.checked || !now?.checked || ['designId','designLogicalWidth','actualLogicalWidth','alignByWidth','ignoreTop','ignoreBottom'].some(k=>prior[k]!==now[k]))
      return tr('请用相同底稿和校准设置完成两版走查。','Check both versions with the same design and calibration.');
    const results=verifyVersion(prior.issues,now.issues);
    return <><strong>{previous.name} → {versions.find(v=>v.id===active).name}</strong>
      {Object.entries({same:tr('仍存在','Still present'),changed:tr('有变化','Changed'),added:tr('新增','New'),absent:tr('未再检出，需人工复核','Not detected, verify manually')}).map(([kind,title])=><section key={kind}>
        <h4>{title} ({results[kind].length})</h4>
        {results[kind].map(i=><p key={i.id}>{i.title}　{i.description}</p>)}
      </section>)}</>;
  }
  return <div className="pver-board" data-theme={theme} onKeyDown={e=>{
    if(e.target.matches('input,textarea,select,[contenteditable]')) return;
    if(e.key==='?') setOverlay('help');
    if(e.key==='Escape') setOverlay('');
  }}>
    <aside className="pver-directory" inert={!ready||busy||!!overlay}>{directory}</aside>
    <div className="pver-stage" inert={!!overlay}>
      <div className="pver-strip" inert={!ready||busy}>
        <button className="pver-drawer" onClick={()=>setOverlay('directory')}>☰ {page.name}</button>
        <div className="pver-design"><Preview image={current?.design}/>{tr('设计稿','Design')}</div>
        <div className="pver-versions">{versions.map(v=><div key={v.id} className="pver-version" data-current={v.id===active}>
          <input type="checkbox" aria-label={v.name} checked={picked.includes(v.id)} onChange={()=>setPicked(toggle(picked,v.id))}/>
          <button title={v.name} data-version={v.id} onClick={()=>go(v.id)}><Preview image={records[v.id]?.actual}/><span>{v.name}</span><b>{count(records[v.id]?.task)??'—'}</b></button>
        </div>)}</div>
        <button data-action="add-version" disabled={!current?.design} onClick={()=>uploads.current.click()}>＋ {tr('添加实现稿','Add versions')}</button>
        <input hidden ref={uploads} type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={e=>{add([...e.target.files]);e.target.value='';}}/>
        <button onClick={()=>manage('version',versions.find(v=>v.id===active))}>{tr('重命名','Rename')}</button>
        <button disabled={!selected.length} data-action="tile" onClick={()=>setOverlay('tile')}>{tr('平铺','Tile')}</button>
        <button disabled={!selected.length} data-action="batch" onClick={batch}>{tr('批量走查','Check')} ({selected.length})</button>
        <button disabled={!previous} data-action="verify" onClick={()=>setOverlay('verify')}>{tr('复验','Verify')}</button>
        <small>{tr('本页','Page')} {total} {tr('项','changes')}</small>
        <button data-action="theme" onClick={()=>setTheme(theme==='host'?'dark':theme==='dark'?'light':'host')}>{theme==='host'?tr('深色','Dark'):theme==='dark'?tr('浅色','Light'):tr('跟随系统','System')}</button>
        <button data-action="help" title={tr('快捷键','Shortcuts')} onClick={()=>setOverlay('help')}>?</button>
      </div>
      {(notice||busy) && <div className="pver-notice" role="status">{busy?tr('正在处理…','Working…'):notice}{!busy && <button onClick={()=>setNotice('')}>×</button>}</div>}
      <div className="pver-active" inert={busy||!!overlay}>
        <ReviewPanel {...props} key={`${active}-${reload}`} sessionId={key(active)} controller={controller} theme={theme} jump={jump?.id===active?jump:null} onJump={()=>setJump(null)} onSnapshot={snapshot=>{
          setReady(true);setRecords(old=>({...old,[active]:snapshot}));
        }}/>
      </div>
    </div>
    {overlay && <div className="pver-sheet" role="dialog" aria-modal="true">
      {overlay==='tile' && <strong>{page.name}　{tr('平铺对比','Tile comparison')} · {selected.length} {tr('稿，点击标注查看问题','versions. Select a mark to inspect.')}</strong>}
      <button autoFocus={overlay!=='name'} data-action="close-sheet" onClick={()=>setOverlay('')}>{tr('关闭','Close')} ×</button>
      {overlay==='name' && <form className="pver-naming" onSubmit={saveName}>
        <label>{naming.label}<input className="pver-input" name="reviewName" autoFocus required maxLength={80} defaultValue={naming.target?.name||''}/></label>
        <button type="submit" disabled={busy}>{tr('保存','Save')}</button>
      </form>}
      {overlay==='directory' && <div className="pver-directory">{directory}</div>}
      {overlay==='tile' && <div className="pver-tiles"><figure><figcaption>{tr('设计稿','Design')}</figcaption><Preview image={current?.design}/></figure>
        {selected.map(v=><Tile key={v.id} record={records[v.id]} name={v.name} open={issueId=>go(v.id,issueId)}/>)}</div>}
      {overlay==='verify' && verification()}
      {overlay==='help' && <p>{tr('快捷键　? 帮助　0 适应画布　R 重新检测　Esc 取消定位或关闭　⌘ / Ctrl + V 粘贴图片','? Help　0 Fit　R Recheck　Esc Reset or close　⌘ / Ctrl + V Paste')}</p>}
    </div>}
  </div>;
}
