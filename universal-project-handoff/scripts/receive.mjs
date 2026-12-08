import path from 'node:path';
import { need, sha, canonical } from './schema.mjs';
import { bounded, safeExisting } from './safety.mjs';
import { active, closedIssue, latestFiles, topics, verdict } from './model.mjs';
import { discover, available, packageOnlyAdvance } from './adapters.mjs';
import { loadBases, parentBinding, payload, readPackage } from './package.mjs';

export async function receive(opt) {
  const pkg=await readPackage(opt.package), {m,records}=pkg;
  const bases=await loadBases(opt.base), current=active(records);
  if(bases.has(m.parentId)) parentBinding(pkg,bases.get(m.parentId));
  for(const id of bases.keys()) need(m.lineage.includes(id),'wrong_parent','Supplied base is outside this lineage.');
  const checks=m.coverage.filter(c=>c.dimension!=='artifact completeness');
  const add=(dimension,outcome,mandatory,evidence,detail)=>checks.push({dimension,outcome,mandatory,evidence,detail});
  const root=opt.project?await safeExisting(opt.project,true):null;
  const packageFiles=new Set();
  if(root && m.packageDirectory && path.relative(path.join(root,m.packageDirectory),pkg.root)==='') {
    for(const name of [...pkg.files.keys(),'manifest.json']) packageFiles.add(m.packageDirectory+'/'+name);
  }
  const env=root?await discover(root,opt.adapter??'generic',opt.gitReviewed,false,[...latestFiles(m.artifacts).keys()],packageFiles):null;
  const caps=available(env,opt.cap);
  const referenced=new Set(records.flatMap(r=>r.sources)), liveSources=new Set(current.flatMap(r=>r.sources));
  const latest=latestFiles(m.artifacts);
  for(const s of m.artifacts) {
    const historical=referenced.has(s.id) && !liveSources.has(s.id) || s.type==='file' && latest.get(s.locator).id!==s.id;
    const bytes=payload(pkg,s,bases);
    let ok=!!bytes, detail=ok?'Included bytes and SHA-256 verified.':'Evidence available only by reference.';
    let drift=false, missingAtDestination=false;
    if(s.type==='file' && root && !historical) {
      try {
        const found=sha(await bounded(path.join(root,s.locator)));
        drift=s.sha256!==null && found!==s.sha256;
        ok=!drift && s.sha256!==null;
        detail=drift?'Destination bytes differ from checkpoint.':ok?'Destination bytes match checkpoint.':'No prior digest available for comparison.';
      } catch(err) {
        if(err.label==='size_or_type') { ok=false;detail='Destination file exceeds the inspection limit. Verify independently.'; }
        else {
          if(err.code!=='ENOENT') throw err;
          missingAtDestination=true;
          detail=ok?'Project file absent. Verified package copy available.':'Destination file missing.';
        }
      }
    }
    if(s.storage==='parent' && !bytes) {
      ok=false; detail='Supply --base for the exact ancestor containing these bytes.';
    }
    if(s.type==='citation') {ok=['accessible','verified'].includes(s.availability);detail='Author-attributed citation. Recheck its scope and accessibility.';}
    if(s.type==='external') {ok=false;detail='Remote access not tested. Reconnect with destination authorization.';}
    if(s.type!=='file' && (opt.source??[]).includes(s.id)) {
      ok=true; detail='Receiver explicitly attested to access and verification of the cited material.';
    }
    const recovery=['full-migration','cross-machine','cross-os','archival','emergency-recovery'].includes(m.profile);
    const requiredMissing=missingAtDestination && s.required && !(recovery && ok);
    add('source '+s.id,drift || requiredMissing || (!ok && s.required && !historical)?'blocked':ok && !missingAtDestination?'pass':'limited',s.required||drift,[s.id],detail);
  }
  if(!m.artifacts.length) add('artifact completeness','limited',false,[],'No primary artifacts selected.');
  for(const r of current.filter(v=>v.capability)) {
    const matched=caps.has(r.capability.operation);
    add('capability '+r.id,matched?'pass':r.critical?'blocked':'limited',!!r.critical,[r.id],
      matched?'Operation available through local observation or explicit destination attestation.':'Confirm a mapping. '+r.capability.fallback);
  }
  for(const r of current.filter(v=>v.kind==='dependency')) {
    const matched=(opt.dep??[]).includes(r.id);
    add('dependency '+r.id,matched?'pass':r.critical?'blocked':'limited',!!r.critical,[r.id],matched?'Destination confirmed the declared requirement.':'Verify version and access. '+r.body);
  }
  const sourceGit=m.sourceEnvironment.git;
  if(root && (sourceGit.head!=='unknown' || sourceGit.statusDigest!=='unknown')) {
    const dest=env.git, mismatches=[];
    const advanced=sourceGit.head!==dest.head && await packageOnlyAdvance(root,sourceGit.head,dest.head,packageFiles);
    for(const k of ['head','branch','statusDigest']) {
      if(k==='head' && advanced) continue;
      if(dest[k]!=='unknown' && sourceGit[k]!=='unknown' && sourceGit[k]!==dest[k]) mismatches.push(k);
    }
    if(sourceGit.selectedPaths && dest.selectedPaths && canonical(sourceGit.selectedPaths)!==canonical(dest.selectedPaths)) mismatches.push('selected index entries');
    add('repository checkpoint',mismatches.length?'blocked':dest.head==='unknown'||(sourceGit.statusDigest!=='unknown' && dest.statusDigest==='unknown')?'limited':'pass',true,[m.checkpoint],
      mismatches.length?'Destination differs in '+mismatches.join(', ')+'. Preserve both states and reconcile.':advanced?'HEAD advanced from '+sourceGit.head+' to '+dest.head+'. Only validated handoff files differ between those Git trees.':dest.detail);
  } else if(!root) add('receiving workspace','limited',false,[],'Package-only review. Live workspace was not compared.');
  const readiness=verdict(checks);
  const byId=new Map(records.map(r=>[r.id,r])),liveIds=new Set(current.map(r=>r.id));
  function operationChecks(task) {
    const seen=new Set(),checks=[],queue=[task.id];
    while(queue.length) {
      const id=queue.pop();
      if(seen.has(id)) continue;
      seen.add(id);
      const row=byId.get(id);
      if(liveIds.has(id) && row.operation?.consequential) {
        checks.push(row.operation.transfer==='completed'?'Operation '+row.operation.operationId+' already completed. Do not repeat.':row.operation.verify);
      }
      queue.push(...row.links??[]);
      if(!liveIds.has(id)) queue.push(...records.filter(r=>r.supersedes?.includes(id)).map(r=>r.id));
    }
    return checks;
  }
  const next=current.filter(r=>r.kind==='task' && ['planned','in-progress','implemented'].includes(r.status)).map(r=>({id:r.id,title:r.title,acceptance:r.acceptance??'See source records.',operationChecks:operationChecks(r)}));
  const blocking=checks.filter(c=>c.outcome==='blocked');
  return {readiness,packageId:m.packageId,project:m.project,checks,missing:m.missing,
    ownership:current.filter(r=>r.operation).map(r=>({id:r.id,...r.operation,action:r.operation.transfer==='completed'?'Do not repeat.':'Reconcile status and obtain current ownership before retry.'})),
    next,firstAction:blocking.length?blocking[0].detail:next[0]?.operationChecks[0]??next[0]?.title??'Confirm the next authorized objective with the project owner.',
    canResume:readiness!=='BLOCKED',authorization:'Current user authorization and destination permissions govern resumption. No action was executed.'};
}
export async function compare(left,right) {
  const a=await readPackage(left), b=await readPackage(right);
  need(a.m.project.id===b.m.project.id,'wrong_project','Project IDs differ.');
  const lineage=b.m.packageId===a.m.packageId?'identical':b.m.lineage.includes(a.m.packageId)?'descendant':a.m.lineage.includes(b.m.packageId)?'ancestor':'divergent';
  const first=new Map(a.records.map(r=>[r.id,r])), second=new Map(b.records.map(r=>[r.id,r]));
  const changedIds=[...first.keys()].filter(id=>second.has(id) && canonical(first.get(id))!==canonical(second.get(id)));
  const removed=[...first.keys()].filter(id=>!second.has(id)),added=b.records.filter(r=>!first.has(r.id));
  const leftTopics=topics(a.records), rightTopics=topics(b.records);
  const conflicts=[...rightTopics].filter(([key,ids])=>ids.length>1 || lineage==='divergent' && leftTopics.has(key) && canonical(leftTopics.get(key))!==canonical(ids))
    .map(([topic,right])=>({topic,left:leftTopics.get(topic)??[],right}));
  const art=new Map(a.m.artifacts.map(s=>[s.id,s]));
  const changedArtifacts=b.m.artifacts.filter(s=>!art.has(s.id)||art.get(s.id).sha256!==s.sha256||art.get(s.id).storage!==s.storage).map(s=>s.id);
  const rank={pass:0,limited:1,blocked:2};
  const regressions=b.m.coverage.filter(c=>rank[c.outcome]>rank[a.m.coverage.find(v=>v.dimension===c.dimension)?.outcome]).map(c=>c.dimension);
  const progress=['planned','in-progress','implemented','verified','approved'];
  const statusRegressions=[];
  for(const [topic,ids] of rightTopics) {
    const oldIds=leftTopics.get(topic);
    if(ids.length!==1 || oldIds?.length!==1) continue;
    const from=first.get(oldIds[0]).status,to=second.get(ids[0]).status;
    if(progress.includes(from) && (to==='blocked' || progress.includes(to) && progress.indexOf(to)<progress.indexOf(from))) statusRegressions.push({topic,from,to});
  }
  return {lineage,commonAncestor:[...a.m.lineage,a.m.packageId].reverse().find(id=>b.m.lineage.includes(id)||id===b.m.packageId)??null,
    changedIds,conflicts,regressions,statusRegressions,removed,added:added.map(r=>r.id),newDecisions:added.filter(r=>r.kind==='decision').map(r=>r.id),
    repositoryChanges:['head','branch','statusDigest','staged','unstaged','untracked','stashes','worktrees'].filter(k=>a.m.sourceEnvironment.git[k]!==b.m.sourceEnvironment.git[k]).map(k=>({field:k,from:a.m.sourceEnvironment.git[k],to:b.m.sourceEnvironment.git[k]})),
    changedArtifacts,removedArtifacts:[...art.keys()].filter(id=>!b.m.artifacts.some(s=>s.id===id)),checkpointChanged:a.m.checkpoint!==b.m.checkpoint,
    unresolved:active(b.records).filter(r=>['gap','conflict','risk'].includes(r.kind) && !closedIssue(r)||['pending','blocked'].includes(r.status)).map(r=>r.id)};
}
