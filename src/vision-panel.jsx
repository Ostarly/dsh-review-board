import {useEffect,useRef,useState} from 'react';
import {measurements,parseFindings,preview,semanticIssues} from './vision.js';

export function VisionPanel({vision,design,actual,issues,setIssues,lang,ready,notify}) {
  const tr=(zh,en)=>lang==='zh'?zh:en;
  const [routes,setRoutes]=useState(null);
  const [choice,setChoice]=useState('');
  const [progress,setProgress]=useState('');
  const active=useRef(null);
  const local=issues.filter(i=>i.source==='diff' && i.status!=='ignored').slice(0,80);
  const fallback=tr('AI 走查不可用，已保留本地结果。','AI unavailable. Local results retained.');
  function cancel() {
    active.current?.abort();active.current=null;
    setChoice('');setProgress('');setRoutes(null);
  }
  useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
  useEffect(()=>{if(!ready) cancel();},[ready]);
  async function request(send) {
    if(active.current || !ready) return;
    const controller=new AbortController();
    active.current=controller;
    const {signal}=controller;
    const timer=setTimeout(()=>{if(active.current===controller){cancel();notify(tr('AI 请求超时，已保留本地结果。','AI timed out. Local results retained.'));}},send?60000:15000);
    setProgress(send?tr('分析中…','Reviewing…'):tr('查询视觉模型…','Loading models…'));
    try {
      if(!send) {
        const models=await vision('models',{},signal);
        signal.throwIfAborted();
        if(!Array.isArray(models) || !models.length) throw new Error('No models');
        setRoutes(models);
        return;
      }
      const {provider,model}=routes[Number(choice)];
      const review={confirmed:true,provider,model,images:[preview(design),preview(actual)],local:measurements(local)};
      const rows=await vision('inspect',{review},signal);
      signal.throwIfAborted();
      const results=semanticIssues(parseFindings(JSON.stringify(rows),local.length),local,lang,`${provider} / ${model}`);
      setIssues(old=>{
        const kept=old.filter(i=>i.source!=='ai'||i.status!=='pending');
        return [...kept,...results.filter(r=>!kept.some(i=>i.id===r.id))];
      });
      notify(tr(`AI 返回 ${results.length} 条语义候选`,`${results.length} AI suggestions`));
      cancel();
    } catch {
      if(!signal.aborted) {cancel();notify(fallback);}
    } finally {
      clearTimeout(timer);
      if(active.current===controller) {active.current=null;setProgress('');}
    }
  }
  return <>
    <button className="pver-btn pver-btn-sm" data-action="vision" disabled={!ready} onClick={()=>request(false)}>{tr('本地 · 切换 AI','Local · Try AI')}</button>
    {(routes || progress) && <div className="pver-vision" role="dialog" aria-modal="true" onKeyDown={e=>{if(e.key==='Escape') cancel();}}>
      <strong>{progress||tr('单次 AI 走查','One-time AI review')}</strong>
      {routes && !progress && <>
        <select className="pver-input" data-field="model" aria-label={tr('视觉模型','Vision model')} value={choice} onChange={e=>setChoice(e.target.value)}>
          <option value="">{tr('选择接收方和模型','Choose provider and model')}</option>
          {routes.map(({model,provider},i)=><option value={i} key={i}>{provider} / {model}</option>)}
        </select>
        <div><img src={design.url} alt={tr('设计稿','Design')}/><img src={actual.url} alt={tr('实现稿','Implementation')}/></div>
        <p>{tr(`DSH 将保存两张整图预览为附件（最长边 960px），并向所选模型发送预览和 ${local.length} 组测量的类别与区域。请确认图片获准外发。发送后取消无法撤回。`,`DSH stores both full previews as attachments (up to 960px) and sends them and ${local.length} local categories and regions to the selected model. Only share authorized images. Cancel cannot recall sent data.`)}</p>
        <button className="pver-btn" data-action="send-vision" disabled={choice===''} onClick={()=>request(true)}>{tr('确认并发送一次','Confirm and send once')}</button>
      </>}
      <button autoFocus className="pver-btn" data-action="cancel-vision" onClick={cancel}>{tr('取消，返回本地','Cancel and return to local')}</button>
    </div>}
  </>;
}
