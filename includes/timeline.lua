-- All text is data. Render the complete route at build time, even without JS.
local icons={[[<svg class="ico" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="#ac4915" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="3" width="14" height="14" rx="3"/><path d="M7 10h6m-3-3v6"/></svg>]],
[[<svg class="ico" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="#a1366e" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 2h7l4 4v12H5zM12 2v5h4M8 10h5m-5 4h5"/></svg>]],
[[<svg class="ico" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="#15736c" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M10 2l8 8-8 8-8-8z"/></svg>]],
[[<svg class="ico" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="#515bc1" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><circle cx="7" cy="7" r="3"/><path d="M2 17v-2a5 5 0 0 1 10 0v2M13 4a3 3 0 0 1 0 6m1 1a5 5 0 0 1 4 5"/></svg>]]}
local kinds={'project','post','milestone','community'}
local months={'Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'}
local function text(x) return x and pandoc.utils.stringify(x) or '' end
local function esc(x) return (text(x):gsub('&','&amp;'):gsub('<','&lt;'):gsub('>','&gt;'):gsub('"','&quot;')) end
local function need(x,label) assert(text(x)~='', 'timeline.yml: missing '..label);return esc(x) end
local function date(x)
 local s=text(x);local y,m,d=s:match('^(%d%d%d%d)%-(%d%d)%-(%d%d)$')
 if not y then y,m=s:match('^(%d%d%d%d)%-(%d%d)$') end
 if not y then y=s:match('^(%d%d%d%d)$') end
 local yy,mm,dd=tonumber(y),tonumber(m or '1'),tonumber(d or '1')
 assert(yy and mm>=1 and mm<=12 and dd>=1 and os.date('%d',os.time{year=yy,month=mm,day=dd})==string.format('%02d',dd),'timeline.yml: invalid date '..s)
 return {key=yy*10000+mm*100+dd,month=yy*12+mm,label=(d and dd..' ' or '')..(m and months[mm]..' ' or '')..y}
end
local function note(x)
 local url=text(x.url);local link=''
 if url~='' then
  assert(url:match('^/[^/]') or url:match('^https://'),'timeline.yml: use a /path or https URL')
  link='<a href="'..esc(x.url)..'">'..(x.label and esc(x.label) or 'Read more')..' ↗</a>'
 end
 return '<div class="stopnote">'..(x.note and '<p>'..esc(x.note)..'</p>' or '')..link..'</div>'
end
local function asset(path) local f=assert(io.open(path,'r'));local s=f:read('*a');f:close();return s end
local function build(meta)
 local jobs,events={},{}
 for _,j in ipairs(meta.jobs or {}) do table.insert(jobs,{name=need(j.name,'job name'),role=need(j.role,'role'),date=date(j.start),note=note(j),stops={}}) end
 assert(#jobs>0,'timeline.yml: no jobs');table.sort(jobs,function(a,b)return a.date.key<b.date.key end)
 for n,e in ipairs(meta.events or {}) do
  local k;for i,t in ipairs(kinds) do if text(e.kind)==t then k=i end end
  assert(k,'timeline.yml: invalid kind '..text(e.kind));local start=date(e.date);local label=start.label
  if e['until'] then local finish=date(e['until']);assert(finish.key>=start.key,'timeline.yml: end before start');label=label..'–'..finish.label end
  local tag=(e.note or e.url) and 'button' or 'div'
  local row=string.format('<div class="stoprow" data-type="%s"><%s class="event"><time>%s</time><span class="kind">%s%s</span><span>%s</span>%s</%s>%s</div>',kinds[k],tag,label,icons[k],kinds[k],need(e.title,'event title'),tag=='button' and '<b aria-hidden="true">+</b>' or '',tag,tag=='button' and note(e) or '')
  table.insert(events,{date=start,html=row,n=n})
 end
 table.sort(events,function(a,b) if a.date.key==b.date.key then return a.n<b.n end;return a.date.key<b.date.key end)
 local prior={};for _,e in ipairs(events) do local list=prior;for _,j in ipairs(jobs) do if e.date.key>=j.date.key then list=j.stops end end;table.insert(list,e.html) end
 local html={};local function add(s)table.insert(html,s)end
 add('<style>'..asset('includes/timeline.css')..'</style><section id="timeline" tabindex="-1" aria-label="Career timeline"><div class="mast"><span><i class="roundel"></i>London · Career map</span><button class="motion" hidden>Motion on</button></div><h2>Through services</h2>')
 add('<div class="overview"><div class="dates"><span>'..jobs[1].date.label..'</span><span>Time in each role</span><span>Now</span></div><div class="strip">')
 local labels={};local now=date(os.date('%Y-%m-%d'))
 for i,j in ipairs(jobs) do
  local finish=jobs[i+1] and jobs[i+1].date or {label='Now',month=now.month+1}
  assert(finish.month>j.date.month,'timeline.yml: jobs need distinct starting months and cannot begin in the future')
  j.period=j.date.label..' → '..finish.label;j.color='var(--l'..((i-1)%6+1)..')';j.finish=finish.label
  add(string.format('<button class="seg" data-route="%d" style="--length:%d;--c:%s" aria-label="%s: %s"><i></i></button>',i-1,finish.month-j.date.month,j.color,j.name,j.period))
  table.insert(labels,'<button data-route="'..(i-1)..'" style="--c:'..j.color..'">'..j.name..'</button>')
 end
 add('</div><div class="range">'..table.concat(labels)..'</div><div class="fly" hidden></div></div><p class="guide">Choose a line to jump to a role, or open a stop for the story.</p><div class="filters"><button data-filter="all" class="all" aria-pressed="true">All stops</button>')
 for k,name in ipairs(kinds) do add('<button aria-pressed="false" data-filter="'..name..'">'..icons[k]..({'Projects','Posts','Milestones','Community'})[k]..'</button>') end
 add('</div><div class="prior">'..table.concat(prior)..'</div><div class="network">')
 for i,j in ipairs(jobs) do
  local x=i%2==1 and 24 or 54;local prev=78-x
  local bend=i==1 and '' or string.format('<path class="bend" d="M%d 0 V9 L%d 39 V43" fill="none" stroke="%s" stroke-width="10" stroke-linejoin="round"/>',prev,x,jobs[i-1].color)
  add(string.format([[<section class="leg" style="--c:%s" aria-label="%s"><button class="track" aria-label="Highlight %s" aria-pressed="false"><i class="pole"></i><svg aria-hidden="true" class="elbow" viewBox="0 0 80 58">%s<circle cx="%d" cy="43" r="11" fill="var(--paper)" stroke="var(--navy)" stroke-width="3"/><circle cx="%d" cy="43" r="5" fill="%s"/></svg></button><button class="linehead"><span><strong>%s</strong><small>%s</small></span><span class="period">%s</span><b aria-hidden="true">+</b></button>%s%s<div class="tail">Until %s ↓</div></section>]],j.color,j.name,j.name,bend,x,x,j.color,j.name,j.role,j.period,j.note,table.concat(j.stops),j.finish))
 end
 local last=jobs[#jobs];local x=#jobs%2==1 and 24 or 54
 add('<div class="traveller" aria-hidden="true"></div></div><div class="end" style="color:'..last.color..'"><svg viewBox="0 0 80 43"><path d="M'..x..' 0v28m-10-8 10 10 10-10" stroke="currentColor" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><span><i class="current"></i>Now · '..last.name..'</span></div><p class="caption">The strip shows approximate time in each job. Stops below it are spaced for reading. Personal projects are dated by their write-ups.</p></section>')
 add('<script>'..asset('includes/timeline.js')..'</script>');return table.concat(html,'\n')
end
local markup
return {{Meta=function(m) markup=build(m);m.jobs=nil;m.events=nil;return m end},{Div=function(d) if d.identifier=='career-map' then return pandoc.RawBlock('html',markup) end end}}
