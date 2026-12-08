import path from 'node:path';
import { lstat, mkdir, mkdtemp, writeFile, rm, rename, rmdir } from 'node:fs/promises';
import { need, validate, json, sha, canonical, fingerprint } from './schema.mjs';
import { safeExisting, bounded, limits, parse, tree, within, portable, packagePath, sourcePath, attributesName, attributesBytes, pathKey, inspectPayload, inspectSource, redacted, screen, utf8, external } from './safety.mjs';
import { active, append, assess, checkGraph, latestFiles, scoped, selectProfile, verdict, closedIssue, verifiedReference } from './model.mjs';
import { discover } from './adapters.mjs';
import { render, payloadPath } from './render.mjs';

const docs=['START_HERE.md','COMPACT.md','WORK.md','INDEX.md','TRANSFER_REPORT.md'];
const ledgerPath='records/ledger.json';
const specOf = ({storage,sha256,bytes,...spec})=>spec;
const ident = ({packageId,...body})=>fingerprint(body);
const checkpoint = (m,records)=>fingerprint({project:m.project,scope:m.scope,environment:m.sourceEnvironment,artifacts:m.artifacts.map(({storage,...s})=>s),records});
function safeFields(value) {
  if (typeof value==='string') screen(value);
  else if (value && typeof value==='object') Object.values(value).forEach(safeFields);
}
function checkLinks(files) {
  for(const [file,buf] of files) {
    if(!file.endsWith('.md')) continue;
    const text=utf8(buf);
    need(!/!\[|<(?:img|iframe|script|object|embed|video|audio|link)\b/iu.test(text),'active_content','An embedded resource requires a reviewed inert excerpt.');
    for(const match of text.matchAll(/(?<!\\)\]\((?:<([^>\n]+)>|([^\s)]+))\)/gu)) {
      const target=match[1]??match[2];
      if(target.startsWith('#')) continue;
      if(target.startsWith('https://')) { external(target); continue; }
      const rel=portable(target.split('#')[0]);
      need(files.has(path.posix.join(path.posix.dirname(file),rel)) || file==='START_HERE.md' && rel==='manifest.json','broken_link','A Markdown link has no included target in ' + file);
    }
  }
}
function budgetFiles(files) {
  let total=0;
  const dirs=new Set();
  for(const [name,buf] of files) {
    packagePath(name);
    let dir=path.posix.dirname(name);
    while(dir!=='.') { dirs.add(dir); dir=path.posix.dirname(dir); }
    need(buf.length <= (name===ledgerPath||name==='manifest.json'?limits.json:limits.file),'size_or_type','Generated file exceeds its limit.');
    total+=buf.length;
  }
  need(total<=limits.total && files.size+dirs.size<=limits.files,'package_limit','Package exceeds the byte or entry limit.');
  const names=[...files.keys(),...dirs];
  need(new Set(names.map(pathKey)).size===names.length,'path_collision','File or directory names collide on a portable filesystem.');
}
function quality(m,records) {
  const live=active(records);
  const sensitivity=[...new Set([...m.artifacts.map(s=>s.sensitivity),...records.map(r=>r.sensitivity??'internal')])].sort();
  return {coverage:assess(m,records),dependencies:live.filter(r=>r.kind==='dependency').map(r=>r.id),requiredCapabilities:live.filter(r=>r.kind==='capability').map(r=>r.id),sensitivity};
}
export async function readPackage(folder) {
  const root=await safeExisting(folder,true);
  const names=await tree(root);
  const header=await bounded(path.join(root,'manifest.json'),limits.json), m=parse(header);
  need(['1.0','1.1','1.2'].includes(m?.formatVersion),'unsupported_version','Use a trusted reader for this format version.');
  validate(m.formatVersion==='1.0'?'manifest-1.0':'manifest',m); safeFields(m);
  need(ident(m)===m.packageId,'manifest_integrity','Manifest identity does not match its contents.');
  need(m.parentId===(m.lineage.at(-1)??null) && new Set([...m.lineage,m.packageId]).size===m.lineage.length+1,'bad_lineage','Invalid checkpoint lineage.');
  if(m.packageDirectory!==undefined) {
    need(m.formatVersion==='1.2','invalid_schema','In-project placement requires format 1.2.');
    portable(m.packageDirectory);
    checkSourceBoundary(m.packageDirectory,m.artifacts);
  }
  const entries=new Map(m.files.map(f=>[packagePath(f.path),f]));
  const expected=[...docs,ledgerPath,...(m.formatVersion==='1.2'?[attributesName]:[]),...m.artifacts.filter(s=>s.storage==='included').map(payloadPath)].sort();
  need(entries.size===m.files.length && canonical([...entries.keys()].sort())===canonical(expected) &&
    canonical(names)===canonical([...expected,'manifest.json'].sort()),'inventory_mismatch','Missing or unexpected package file.');
  need(m.files.reduce((sum,f)=>sum+f.bytes,header.length)<=limits.total,'package_limit','Inventory exceeds package size limit.');
  need(m.level!=='incremental' || m.parentId,'bad_lineage','Incremental package requires a parent.');
  const files=new Map(); let total=0;
  for(const [rel,item] of entries) {
    const buf=await bounded(path.join(root,rel),Math.min(item.bytes,rel===ledgerPath?limits.json:limits.file));
    total+=buf.length;
    need(total<=limits.total && sha(buf)===item.sha256 && buf.length===item.bytes,'file_integrity','Checksum or size mismatch for ' + rel);
    files.set(rel,buf);
  }
  const records=parse(files.get(ledgerPath)); validate('ledger',records); safeFields(records);
  if(m.formatVersion==='1.2') need(attributesBytes.equals(files.get(attributesName)),'invalid_attributes','Package Git attributes must match the fixed byte-preservation rule.');
  else {
    need(!records.some(r=>r.status==='resolved'),'invalid_schema','The resolved status requires format 1.2.');
    for(const s of m.artifacts.filter(s=>s.type==='file')) portable(s.locator);
  }
  checkGraph(records,m.artifacts);
  const declared=latestFiles(m.artifacts), sourceIds=new Set(m.artifacts.map(s=>s.id));
  for(const entry of m.sourceEnvironment.git.selectedPaths??[]) {
    need(declared.has(sourcePath(entry.path)),'broken_evidence','Git index observation lies outside the selected file inventory.');
  }
  for(const entry of m.sourceEnvironment.workspaceChecks??[]) need(sourceIds.has(entry.sourceId),'broken_evidence','Workspace observation has no source.');
  for(const s of m.artifacts) {
    need((s.sha256===null)===(s.bytes===null),'artifact_integrity','Digest and size must occur together.');
    need(s.type==='file' || s.storage==='reference' && s.sha256===null,'artifact_integrity','Only a project file can have a payload or local digest.');
    need(s.storage!=='missing' || s.sha256===null,'artifact_integrity','Missing source claims local bytes.');
    if(['parent','included'].includes(s.storage)) {
      need(s.type==='file' && s.clearance==='copy-reviewed' && s.sha256 && (s.storage!=='parent'||m.level==='incremental' && m.parentId) && m.level!=='context-only','artifact_integrity','Invalid payload transfer claim.');
    }
    if (s.storage==='included') {
      const buf=files.get(payloadPath(s));
      need(buf.length===s.bytes && sha(buf)===s.sha256,'artifact_integrity','Artifact differs from its evidence identity.');
      inspectPayload(s.locator,buf);
    }
  }
  need(checkpoint(m,records)===m.checkpoint,'checkpoint_integrity','Checkpoint identity differs.');
  const assessments=quality(m,records);
  for(const [k,v] of Object.entries(assessments)) need(canonical(m[k])===canonical(v),'assessment_mismatch','Derived assessment differs: ' + k);
  need(m.validation===verdict(m.coverage) && canonical(m.entryPoints)===canonical(docs),'assessment_mismatch','Invalid readiness or entry points.');
  for(const [rel,buf] of render(m,records)) need(buf.equals(files.get(rel)),'view_mismatch','Markdown view differs from canonical data: ' + rel);
  checkLinks(files);
  return {m,records,files,root};
}
export function parentBinding(pkg,base) {
  need(pkg.m.parentId===base.m.packageId && pkg.m.project.id===base.m.project.id &&
    canonical(pkg.m.lineage)===canonical([...base.m.lineage,base.m.packageId]),'wrong_parent','Base package is from a different lineage.');
  need(canonical(pkg.records.slice(0,base.records.length))===canonical(base.records),'lost_history','Parent records were lost or altered.');
  for(const s of base.m.artifacts) {
    const next=pkg.m.artifacts.find(a=>a.id===s.id);
    need(next && canonical(specOf(s))===canonical(specOf(next)) && s.sha256===next.sha256 && s.bytes===next.bytes,'lost_evidence','Parent evidence was lost or altered.');
  }
}
export async function loadBases(paths=[]) {
  need(paths.length<=16,'base_limit','Use a consolidated checkpoint for a chain over 16 supplied bases.');
  const bases=new Map(); let sum=0;
  for(const folder of paths) {
    const pkg=await readPackage(folder);
    sum+=pkg.m.files.reduce((v,f)=>v+f.bytes,0);
    need(sum<=2*limits.total,'base_limit','Base packages exceed the combined read budget.');
    bases.set(pkg.m.packageId,pkg);
  }
  for(const p of bases.values()) if(bases.has(p.m.parentId)) parentBinding(p,bases.get(p.m.parentId));
  return bases;
}
export function payload(pkg,s,bases) {
  if (s.storage==='included') return pkg.files.get(payloadPath(s));
  if (s.storage==='parent' && bases.has(pkg.m.parentId)) {
    const base=bases.get(pkg.m.parentId);
    parentBinding(pkg,base);
    const old=base.m.artifacts.find(item=>item.id===s.id);
    return old && payload(base,old,bases);
  }
}
async function capture(root,s,level) {
  inspectSource(s);
  const info={...s,storage:'reference',sha256:null,bytes:null};
  if (s.type!=='file') return {info};
  if (['permission-dependent','unavailable'].includes(s.availability)) return {info:{...info,storage:'missing'}};
  const copy=level!=='context-only' && s.clearance==='copy-reviewed';
  let buf;
  try { buf=await bounded(path.join(root,s.locator)); }
  catch(err) {
    if(err.code==='ENOENT') return {info:{...info,storage:'missing',availability:'unavailable'}};
    if(!copy && err.label==='size_or_type') return {info:{...info,availability:'unverified'}};
    throw err;
  }
  if(copy) inspectPayload(s.locator,buf);
  return {info:{...info,storage:copy?'included':'reference',sha256:sha(buf),bytes:buf.length,availability:'verified'},buf:copy?buf:undefined};
}
function checkSourceBoundary(directory,sources) {
  const base=pathKey(directory);
  for(const s of sources.filter(s=>s.type==='file')) {
    const locator=pathKey(sourcePath(s.locator));
    need(locator!==base && !locator.startsWith(base+'/'),'output_scope','A source points inside the package being created: '+s.id);
  }
}
async function protectPackageAncestors(root,dir) {
  for(let current=dir; within(root,current); current=path.dirname(current)) {
    try {
      await lstat(path.join(current,'START_HERE.md'));
      await lstat(path.join(current,ledgerPath));
      await lstat(path.join(current,'manifest.json'));
      need(false,'output_scope','Choose a sibling of the existing handoff package.');
    } catch(err) { if(err.code!=='ENOENT') throw err; }
    if(current===root || path.dirname(current)===current) break;
  }
}
export async function build(mode,opt) {
  need(opt.project && opt.brief && opt.out,'missing_option','Provide --project, --brief and --out.');
  const root=await safeExisting(opt.project,true), out=path.resolve(opt.out);
  need(path.relative(root,out)!=='','output_scope','Use a new subdirectory such as handoff/ inside the project, or a separate destination.');
  portable(path.basename(out));
  await safeExisting(path.dirname(out),true);
  const packageDirectory=within(root,out)?portable(path.relative(root,out).split(path.sep).join('/')):null;
  if(packageDirectory) await protectPackageAncestors(root,path.dirname(out));
  try { await lstat(out); need(false,'output_exists','Output already exists. Choose a new checkpoint directory.'); }
  catch(err) { if(err.code!=='ENOENT') throw err; }
  let raw=parse(await bounded(opt.brief,limits.json)); validate('brief',raw);
  if(mode==='delegate') raw=scoped(raw,opt.task);
  const brief=redacted(raw); validate('brief',brief); safeFields(brief);
  need(!opt.parent || mode==='update'||mode==='checkpoint','invalid_parent','Use update or checkpoint for a child package.');
  need(mode!=='update'||opt.parent,'missing_parent','Update requires --parent.');
  const parent=opt.parent?await readPackage(opt.parent):null, bases=await loadBases(opt.base);
  const profile=mode==='delegate'?'delegation':selectProfile(opt,brief,parent);
  const needsCopies=['full-migration','archival','cross-machine','cross-os'].includes(profile) || !packageDirectory && brief.sources.some(s=>s.required && s.clearance==='copy-reviewed');
  const level=opt.level??brief.level??(parent?'incremental':needsCopies?'self-contained':'context-only');
  need(level!=='incremental' || parent,'missing_parent','Incremental transfer requires a parent package.');
  if(parent) {
    need(parent.m.project.id===brief.project.id,'wrong_project','Project IDs differ.');
    if(bases.has(parent.m.parentId)) parentBinding(parent,bases.get(parent.m.parentId));
    for(const id of bases.keys()) need(parent.m.lineage.includes(id),'wrong_parent','Supplied base is outside this lineage.');
    for(const p of [parent,...bases.values()]) need(!within(p.root,out),'output_scope','Place new output outside existing packages.');
  }
  const records=append(parent?.records??[],brief.records);
  for(const source of brief.sources) inspectSource(source);
  if(packageDirectory) checkSourceBoundary(packageDirectory,[...(parent?.m.artifacts??[]),...brief.sources]);
  const selectedPaths=[...latestFiles([...(parent?.m.artifacts??[]),...brief.sources]).keys()];
  const sourceEnvironment=await discover(root,opt.adapter??'generic',opt.gitReviewed,mode==='delegate',selectedPaths);
  const artifacts=[], files=new Map();
  let artifactBytes=0;
  function add(s,buf) {
    artifacts.push(s);
    if(buf) {
      artifactBytes+=buf.length;
      need(artifactBytes<=limits.total,'package_limit','Selected artifacts exceed package size limit.');
      files.set(payloadPath(s),buf);
    }
  }
  const oldIds=new Map((parent?.m.artifacts??[]).map(s=>[s.id,s]));
  for(const old of oldIds.values()) {
    let storage=old.storage,buf;
    if(['included','parent'].includes(storage)) {
      if(level==='incremental') storage='parent';
      else if(level==='context-only') storage='reference';
      else {
        buf=payload(parent,old,bases);
        need(buf,'missing_base','Supply the ancestor containing ' + old.id + ' using --base.');
        storage='included';
      }
    } else if(level==='self-contained' && old.type==='file' && old.clearance==='copy-reviewed' && old.sha256) {
      const copy=await capture(root,old,level);
      need(copy.buf && copy.info.sha256===old.sha256,'source_changed','Historical source content unavailable for ' + old.id);
      storage='included'; buf=copy.buf;
    }
    add({...old,storage},buf);
  }
  for(const s of brief.sources) {
    if(oldIds.has(s.id)) {
      const old=oldIds.get(s.id);
      need(canonical({...s,availability:old.availability})===canonical(specOf(old)),'immutable_source','Source identity changed. Assign a new ID.');
      if(s.type==='file' && old.sha256) {
        const observation=await capture(root,s,'context-only');
        need(observation.info.sha256===old.sha256,'source_changed','Selected source changed. Preserve its old ID and add a new version.');
      }
      continue;
    }
    const {info,buf}=await capture(root,s,level); add(info,buf);
  }
  checkGraph(records,artifacts);
  if(parent) {
    sourceEnvironment.workspaceChecks=[];
    for(const s of latestFiles(artifacts).values()) {
      if(!oldIds.has(s.id) || !s.sha256) continue;
      const {info}=await capture(root,s,'context-only');
      const status=info.storage==='missing'?'absent':!info.sha256?'unmeasured':info.sha256===s.sha256?'matches':'changed';
      sourceEnvironment.workspaceChecks.push({sourceId:s.id,status});
    }
  }
  const missing=[...new Set([...(parent?.m.missing??[]).filter(s=>s.includes('Redaction')), ...(canonical(brief)!==canonical(raw)?['Redaction removed credential-like text from authored fields.']:[]),
    ...artifacts.filter(s=>s.storage==='missing' || s.storage==='reference' && (['unavailable','permission-dependent','unverified'].includes(s.availability) || s.type==='file' && (!verifiedReference(s) || level==='self-contained'))).map(s=>s.id+' · '+s.storage+' · '+s.availability+' · '+s.note),
    ...active(records).filter(r=>r.kind==='gap' && !closedIssue(r)).map(r=>r.id+' · '+r.body)])];
  const m={formatVersion:'1.2',...(packageDirectory?{packageDirectory}:{}),project:brief.project,parentId:parent?.m.packageId??null,lineage:parent?[...parent.m.lineage,parent.m.packageId]:[],createdAt:new Date().toISOString(),
    sourceEnvironment,profile,level,scope:brief.scope,artifacts,missing,entryPoints:docs,compatibility:['UTF-8 Markdown and JSON','SHA-256','Reader 1.x with support for the declared format version'],contextBudget:Number(opt.budget??900)};
  Object.assign(m,quality(m,records));
  m.validation=verdict(m.coverage); m.checkpoint=checkpoint(m,records);
  need(Number.isInteger(m.contextBudget) && m.contextBudget>=160 && m.contextBudget<=32000,'invalid_budget','Budget must be an integer from 160 to 32000.');
  for(const [rel,buf] of render(m,records)) files.set(rel,buf);
  files.set(ledgerPath,Buffer.from(json(records)));
  files.set(attributesName,attributesBytes);
  m.files=[...files].map(([name,buf])=>({path:name,sha256:sha(buf),bytes:buf.length})).sort((a,b)=>a.path<b.path?-1:1);
  m.packageId=ident(m); validate('manifest',m); safeFields(m); checkLinks(files);
  files.set('manifest.json',Buffer.from(json(m))); budgetFiles(files);
  if(!opt.dryRun) await publish(out,files);
  const blockingChecks=m.coverage.filter(c=>c.outcome==='blocked');
  return {out,dryRun:!!opt.dryRun,packageId:m.packageId,checkpoint:m.checkpoint,readiness:m.validation,profile,level,missing,blockingChecks};
}
async function publish(out,files) {
  const lock=out+'.handoff-lock';
  await mkdir(lock,{mode:0o700});
  let stage;
  try {
    try { await lstat(out); need(false,'output_exists','Another writer published this destination.'); }
    catch(err) { if(err.code!=='ENOENT') throw err; }
    stage=await mkdtemp(path.join(path.dirname(out),'.handoff-'));
    for(const [rel,buf] of files) {
      const file=path.join(stage,rel);
      await mkdir(path.dirname(file),{recursive:true,mode:0o700});
      await writeFile(file,buf,{flag:'wx',mode:0o600});
    }
    await readPackage(stage);
    await rename(stage,out); stage=undefined;
  } finally {
    if(stage && path.dirname(stage)===path.dirname(out) && path.basename(stage).startsWith('.handoff-')) await rm(stage,{recursive:true,force:true});
    await rmdir(lock);
  }
}
