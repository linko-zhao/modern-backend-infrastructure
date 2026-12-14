import fs from 'node:fs';
import path from 'node:path';

// The public catalog is the source of stage/component labels and formal
// publication status. It is read-only; a preview never links to formal files.
export function resolveLessonNavigation({root,output,meta}) {
  const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const read=id=>{
    const raw=index.match(new RegExp('<script\\b[^>]*\\bid="'+id+'"[^>]*>([\\s\\S]*?)<\\/script>'))?.[1];
    return raw?JSON.parse(raw):null;
  };
  const result={stage:null,projects:null,adjacent:[]};
  const lesson=/^(0[1-9]|[12][0-9]|3[0-2])([ABC])$/.exec(meta.id);
  if(!lesson||lesson[2]!==meta.type)return result; // template demo is not a course
  const catalog=read('course-catalog')||[];
  for(const stage of catalog){
    const week=stage.weeks.find(w=>w.week===lesson[1]);
    if(week){result.stage=stage.title;result.projects=week.projects;break;}
  }
  const published=meta.preview?null:read('published-lessons')||{};
  const ordinal=(Number(lesson[1])-1)*3+'ABC'.indexOf(lesson[2]);
  const kind=meta.preview?'preview':'formal';
  for(const [direction,delta] of [['prev',-1],['next',1]]){
    const candidate=ordinal+delta;
    if(candidate<0||candidate>=96)continue;
    const w=String(Math.floor(candidate/3)+1).padStart(2,'0'),id=w+'ABC'[candidate%3];
    const relative=(meta.preview?'samples/v2/':'lessons/')+'week-'+w+'/'+id.toLowerCase()+'.html';
    if(!meta.preview&&published[id]?.path!==relative)continue;
    const filename=path.join(root,relative);
    if(!fs.existsSync(filename)||!fs.statSync(filename).isFile()||path.resolve(filename)===path.resolve(output))continue;
    // Require the builder marker and explicit matching identity/scope, not an
    // arbitrary file with a plausible name or an older V1 formal lesson.
    const source=fs.readFileSync(filename,'utf8');
    if(!source.includes('content="mbi-lesson-builder-v2"')||
       !source.includes('<html lang="zh-CN" data-lesson-id="'+id+'" data-lesson-kind="'+kind+'">'))continue;
    const href=path.relative(path.dirname(output),filename).split(path.sep).map(encodeURIComponent).join('/');
    result.adjacent.push({direction,id,href});
  }
  return result;
}
