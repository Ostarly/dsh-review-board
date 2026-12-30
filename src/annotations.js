import {cmpRegionToImageRegion,formatNumber} from './geometry.js';

const hex = value => `#${value.toString(16).padStart(6,'0').toUpperCase()}`;

export function annotate(region, layout, lang='zh', parentShift) {
  const text = (zh,en) => lang==='zh' ? zh : en;
  const {kind,changed=[],colors=[]}=region;
  const map = (box,rect) => box && cmpRegionToImageRegion(box,layout,rect);
  const designRegion=map(kind?region.design:region,layout.designRect);
  const actualRegion=map(kind?region.actual:region,layout.actualRect);
  const size = r => `${formatNumber(r.width*layout.width)}×${formatNumber(r.height*layout.height)}`;
  const type = ({line:text('疑似文字行','Text-like row'),border:text('边框','Outline'),
    fill:text('色块','Fill'),detail:text('局部图形','Graphic')})[kind] || text('局部内容','Local detail');
  const notes=[], fixes=[], tags=[];
  const {design:d,actual:a}=region;
  const horizontal = region.x+region.width/2, vertical=region.y+region.height/2;
  const place = (vertical<1/3?text('上','Top '):vertical<2/3?text('中','Middle '):text('下','Bottom '))+
    (horizontal<1/3?text('左','left'):horizontal<2/3?text('部','center'):text('右','right'));
  let category='visual';
  if(!kind) {
    notes.push(text(`左 ${formatNumber(region.x*layout.width)}、顶 ${formatNumber(region.y*layout.height)}，变化范围 ${size(region)}，${region.pixels} 个采样点不同`,
      `Left ${formatNumber(region.x*layout.width)}, top ${formatNumber(region.y*layout.height)} · ${size(region)} · ${region.pixels} differing samples`));
    fixes.push(text('轮廓未可靠配对，请核对图案、文案或渲染差异','Unmatched edges: check imagery, copy and rendering'));
  } else if(!d || !a) {
    category='content';
    tags.push(d?text('疑似缺失','Possibly missing'):text('疑似新增','Possibly added'));
    notes.push(`${d?text('仅设计稿','Design only'):text('仅实现稿','Implementation only')} · ${size(d||a)} · ${hex(colors[d?0:1])}`);
    fixes.push(text('核对可见条件及页面状态','Check visibility and page state'));
  } else {
    if(changed.includes('position')) {
      category='layout'; tags.push(text('位置','Position'));
      const dx=(a.x-d.x-(parentShift?.[0]||0))*layout.width, dy=(a.y-d.y-(parentShift?.[1]||0))*layout.height;
      const direction = (x,y) => [Math.abs(x)>0.01 && `${x>0?text('向右','right '):text('向左','left ')}${formatNumber(Math.abs(x))}px`,
        Math.abs(y)>0.01 && `${y>0?text('向下','down '):text('向上','up ')}${formatNumber(Math.abs(y))}px`].filter(Boolean).join(' · ');
      notes.push((parentShift?text('相对容器偏移 ','Relative to container '):text('实现稿比设计稿','Implementation moved '))+direction(dx,dy));
      fixes.push(text('建议调回 ','Move back ')+direction(-dx,-dy));
    }
    if(changed.includes('size')) {
      category='size'; tags.push(text('尺寸','Size'));
      const dw=(a.width-d.width)*layout.width, dh=(a.height-d.height)*layout.height;
      const diff=[Math.abs(dw)>0.01 && `${dw>0?text('宽','wider '):text('窄','narrower ')}${formatNumber(Math.abs(dw))}px`,
        Math.abs(dh)>0.01 && `${dh>0?text('高','taller '):text('矮','shorter ')}${formatNumber(Math.abs(dh))}px`].filter(Boolean);
      notes.push(text('可见宽高 ','Visible size ')+`${size(d)} → ${size(a)} px (${diff.join(', ')})`);
      fixes.push(text('对齐至 ','Match ')+size(d)+' px');
    }
    if(changed.includes('color')) {
      if(category==='visual') category='color';
      tags.push(text('颜色','Color'));
      notes.push(text('采样色（设计 → 实现）','Sample (design → actual) ')+`${hex(colors[0])} → ${hex(colors[1])}`);
      fixes.push(text('核对设计采样色 ','Check design sample ')+hex(colors[0]));
    }
  }
  return {designRegion,actualRegion,category,title:[place,type,...tags].join(' · '),
    description:notes.join('；'), suggestion:fixes.join('；'),
    severity:!kind?'P3':'P2', confidence:kind&&a&&d?'medium':'low'};
}
