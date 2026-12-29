// Geometry is measured in the shared raster. Never use a diff stripe as a component boundary.
const rgb = (data, i) => (data[i*4] << 16) | (data[i*4+1] << 8) | data[i*4+2];
export function contrast(a, b) {
  return Math.max(Math.abs((a >> 16) - (b >> 16)), Math.abs(((a >> 8)&255) - ((b >> 8)&255)), Math.abs((a&255) - (b&255)));
}

// Flat fills and outlines can enclose text. Keep their pixel ownership separate.
function extract(data, w, h, clip) {
  const {right, top, bottom} = clip;
  const owner = new Int32Array(w*h), queue = new Int32Array(w*h);
  const elements = [], glyphs = [];
  // Reject dense texture locally before sorting strokes; retain real components outside it.
  const cols=Math.ceil(w/32), density=new Uint16Array(cols*Math.ceil(h/32));
  const tile=(x,y)=>Math.floor(y/32)*cols+Math.floor(x/32);
  let label = 0;
  for (let y=top; y<bottom; y++) for (let x=0; x<right; x++) {
    const start = y*w+x;
    if (owner[start]) continue;
    const color = rgb(data,start);
    owner[start] = ++label;
    let n=1, left=x, end=x, last=y;
    queue[0]=start;
    function add(i) {
      if (!owner[i] && contrast(color,rgb(data,i)) <= 8) {
        queue[n++]=i;
        owner[i]=label;
      }
    }
    for (let k=0; k<n; k++) {
      const i=queue[k], col=i%w, row=Math.floor(i/w);
      left=Math.min(left,col); end=Math.max(end,col); last=Math.max(last,row);
      if (col>0) add(i-1);
      if (col+1<right) add(i+1);
      if (row>top) add(i-w);
      if (row+1<bottom) add(i+w);
    }
    const width=end-left+1, height=last-y+1;
    if (n<2 || (width>=right*0.96 && height>=(bottom-top)*0.96)) continue;
    const fill=n/(width*height);
    const part={x:left,y,width,height,color,labels:[label],n};
    if (width>=5 && height>=5 && fill<0.5 && n>=1.6*(width+height)) {
      let sides=0;
      for(let xx=left;xx<=end;xx++) sides+=Number(owner[y*w+xx]===label)+Number(owner[last*w+xx]===label);
      for(let yy=y;yy<=last;yy++) sides+=Number(owner[yy*w+left]===label)+Number(owner[yy*w+end]===label);
      if (sides>1.35*(width+height)) { elements.push({...part,kind:'border'}); continue; }
    }
    if (fill>=0.64 && (width>=24 || height>=36 || (width>=14 && height>=14))) {
      elements.push({...part,kind:'fill'});
    } else if (height<=40 && width<=38 && ++density[tile(left,y)]<=140) glyphs.push(part);
  }
  // Merge glyph cores on a common line. Avoid merging neighbouring rows or separate columns.
  const lines=[];
  for (const part of glyphs.sort((a,b)=>a.x-b.x || a.y-b.y)) {
    if(density[tile(part.x,part.y)]>140) continue;
    let line;
    for(let k=lines.length-1;k>=0 && k>=lines.length-80;k--) {
      const l=lines[k];
      const overlap=Math.min(l.y+l.height,part.y+part.height)-Math.max(l.y,part.y);
      const gap=Math.max(l.x-part.x-part.width,part.x-l.x-l.width);
      if(Math.max(l.y+l.height,part.y+part.height)-Math.min(l.y,part.y)>40) continue;
      if (overlap>=0.45*Math.min(l.height,part.height) && gap<=Math.max(9,l.height*0.7)) {line=l;break;}
    }
    if (!line) { lines.push({...part,kind:'detail'}); continue; }
    const x=Math.min(line.x,part.x);
    line.width=Math.max(line.x+line.width,part.x+part.width)-x;
    line.x=x;
    const top=Math.min(line.y,part.y);
    line.height=Math.max(line.y+line.height,part.y+part.height)-top;
    line.y=top;
    line.n+=part.n;
    line.labels.push(...part.labels);
    if (line.labels.length>=3) line.kind='line';
  }
  // Dots and disconnected strokes can start a second run before a tall glyph bridges it.
  for(let i=0;i<lines.length;i++) {
    const a=lines[i];
    for(let j=i+1;j<lines.length && lines[j].x<=a.x+a.width+9;) {
      const b=lines[j];
      const gap=Math.max(a.y-b.y-b.height,b.y-a.y-a.height);
      if(Math.max(a.y+a.height,b.y+b.height)-Math.min(a.y,b.y)>40 ||
        (gap>=0 && !(gap<=3 && Math.min(a.height,b.height)<=3 && b.x<a.x+a.width))) { j++; continue; }
      const top=Math.min(a.y,b.y);
      a.height=Math.max(a.y+a.height,b.y+b.height)-top;
      a.y=top;
      a.width=Math.max(a.width,b.x+b.width-a.x);
      a.labels.push(...b.labels); a.n+=b.n;
      if(a.labels.length>=3) a.kind='line';
      lines.splice(j,1);
    }
  }
  for(const line of lines) {
    if(line.n<12 || line.width<3 || line.height<3) continue;
    const labels=new Set(line.labels), counts=new Map();
    const bg=rgb(data,line.y*w+Math.max(0,line.x-2));
    let best=0, inkLeft=right, inkRight=-1, inkTop=bottom, inkBottom=-1;
    for(let y=line.y;y<line.y+line.height;y++) for(let x=line.x;x<line.x+line.width;x++) {
      const i=y*w+x;
      if(!labels.has(owner[i])) continue;
      const color=rgb(data,i), count=(counts.get(color)||0)+1;
      const delta=contrast(color,bg);
      if(delta<36) continue;
      inkLeft=Math.min(inkLeft,x); inkRight=Math.max(inkRight,x);
      inkTop=Math.min(inkTop,y); inkBottom=Math.max(inkBottom,y);
      counts.set(color,count);
      const weight=delta*delta*Math.sqrt(count);
      if(weight>best) {line.color=color;best=weight;}
    }
    if(line.kind==='line' && inkRight>=inkLeft) Object.assign(line,{x:inkLeft,y:inkTop,width:inkRight-inkLeft+1,height:inkBottom-inkTop+1});
    elements.push(line);
  }
  return {owner,elements};
}

function score(a,b) {
  if(a.kind!==b.kind) return Infinity;
  const dx=Math.abs(a.x-b.x), dy=Math.abs(a.y-b.y);
  const dw=Math.abs(a.width-b.width)/Math.max(a.width,b.width);
  const dh=Math.abs(a.height-b.height)/Math.max(a.height,b.height);
  if(dx>Math.max(40,a.width/2)||dy>Math.max(40,a.height/2)||dw>0.6||dh>0.6) return Infinity;
  return (dx+dy)/40 + dw + dh + contrast(a.color,b.color)/360;
}

export function matchElements(design, actual, w, h, clip, heat, threshold) {
  const a=extract(design,w,h,clip), b=extract(actual,w,h,clip);
  // On noisy photographic pages avoid quadratic matching; leave the heatmap available.
  if (a.elements.length+b.elements.length>1800) return {regions:[],residual:heat};
  const pairs=[];
  for (const left of a.elements) for (const right of b.elements) {
    const cost=score(left,right);
    if(cost<1.6) pairs.push({left,right,cost});
  }
  pairs.sort((p,q)=>p.cost-q.cost);
  const used=new Set(), groups=[];
  for (const {left,right} of pairs) {
    if(used.has(left)||used.has(right)) continue;
    used.add(left); used.add(right); groups.push([left,right]);
  }
  for(const left of a.elements) if(!used.has(left)) groups.push([left,null]);
  for(const right of b.elements) if(!used.has(right)) groups.push([null,right]);
  const residual=heat.slice(), regions=[];
  const seen=new Uint8Array(w*h), indices=new Int32Array(w*h);
  let count=0;
  const norm=r=>r && ({x:r.x/w,y:r.y/h,width:r.width/w,height:r.height/h});
  function measure(el, side) {
    if(!el) return;
    const labels=new Set(el.labels);
    for(let y=el.y;y<el.y+el.height;y++) for(let x=el.x;x<el.x+el.width;x++) {
      const i=y*w+x;
      if(!seen[i] && residual[4*i+3] && labels.has(side.owner[i])) {
        seen[i]=1;
        indices[count++]=i;
      }
    }
  }
  for(const [left,right] of groups) {
    const el=right||left;
    const changed=[];
    if(!left || !right) changed.push(left?'missing':'added');
    else {
      if(left.x!==right.x || left.y!==right.y) changed.push('position');
      if(left.width!==right.width || left.height!==right.height) changed.push('size');
      const colorTolerance=clip.resampled && el.kind==='line' ? Math.max(32,threshold) : threshold;
      if(contrast(left.color,right.color)>colorTolerance) changed.push('color');
    }
    if(!changed.length) continue;
    count=0;
    measure(left,a); measure(right,b);
    for(let k=0;k<count;k++) seen[indices[k]]=0;
    if(count<Math.min(12,Math.ceil(el.n*0.4))) continue;
    for(let k=0;k<count;k++) residual[4*indices[k]+3]=0;
    if(el.kind==='line') for(const box of [left,right]) {
      if(!box) continue;
      for(let y=box.y;y<box.y+box.height;y++) {
        for(let x=box.x;x<box.x+box.width;x++) residual[4*(y*w+x)+3]=0;
      }
    }
    const region={...norm(el),kind:el.kind,design:norm(left),actual:norm(right),
      colors:[left?.color,right?.color],changed,pixels:count};
    regions.push(region);
  }
  return {regions,residual};
}
