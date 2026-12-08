import { canonical, need, validate } from './schema.mjs';
import { inspectSource, pathKey } from './safety.mjs';

export const active = rows => {
  const replaced = new Set(rows.flatMap(r=>r.supersedes ?? []));
  return rows.filter(r=>!replaced.has(r.id));
};
export function latestFiles(sources) {
  return new Map(sources.filter(s=>s.type==='file').map(s=>[s.locator,s]));
}
export function unique(rows, label) {
  const map = new Map();
  for (const r of rows) {
    need(!map.has(r.id),'duplicate_id','Duplicate ' + label + ' ID: ' + r.id);
    map.set(r.id,r);
  }
  return map;
}
export function append(original, updates) {
  const map = unique(original,'existing');
  for (const r of updates) {
    const old = map.get(r.id);
    need(!old || canonical(old)===canonical(r),'immutable_record','Reusing an ID changes its history: ' + r.id + '. Add a revision ID and supersedes.');
    map.set(r.id,r);
  }
  return [...map.values()];
}
export function checkGraph(records,sources) {
  validate('ledger',records);
  const rows=unique(records,'record'), artifacts=unique(sources,'source'), seen=new Set(), locators=new Map();
  for (const s of sources) {
    inspectSource(s);
    need(!rows.has(s.id),'duplicate_id','Record and source IDs must be distinct.');
    if(s.type==='file') {
      const key=pathKey(s.locator);
      need(!locators.has(key) || locators.get(key)===s.locator,'path_collision','Two source paths collide on a portable filesystem.');
      locators.set(key,s.locator);
    }
  }
  for(const r of records) {
    if(r.status==='resolved') need(r.kind==='conflict' && r.sources.length,'missing_resolution','A resolved conflict needs a source for its resolution: '+r.id);
    for (const id of r.sources) need(artifacts.has(id),'broken_evidence','Missing evidence ' + id);
    for (const id of r.links ?? []) need(rows.has(id),'broken_link','Missing linked record ' + id);
    for (const id of r.supersedes ?? []) {
      const old=rows.get(id);
      need(seen.has(id) && old.kind===r.kind && (old.topic??old.id)===(r.topic??r.id),'invalid_revision','Supersession must refer to an earlier record of the same kind and topic.');
    }
    if (['observed','tool-verified','user-approved','user-stated'].includes(r.basis))
      need(r.sources.length,'missing_provenance','Evidence is required for ' + r.id);
    if(r.decision?.approval==='approved') need(r.sources.length,'missing_provenance','Approved decisions require evidence.');
    seen.add(r.id);
  }
}
export function scoped(brief,task) {
  const rows=unique(brief.records,'record'), selected=new Set();
  const root=rows.get(task);
  need(root?.kind==='task','invalid_scope','Select a task record from the delegation brief.');
  function add(id) {
    if (selected.has(id)) return;
    const row=rows.get(id);
    need(row,'broken_link','Missing delegated record.');
    selected.add(id);
    for(const next of [...row.links??[],...row.supersedes??[]]) add(next);
    for(const revision of brief.records.filter(r=>r.supersedes?.includes(id))) add(revision.id);
  }
  add(task);
  for (const row of brief.records.filter(r=>r.shared)) add(row.id);
  const records=brief.records.filter(r=>selected.has(r.id)), sources=new Set(records.flatMap(r=>r.sources));
  return {...brief,project:{...brief.project,objective:root.body},scope:root.title,profile:'delegation',records,sources:brief.sources.filter(s=>sources.has(s.id))};
}
export function topics(rows) {
  const result=new Map();
  for (const r of active(rows)) {
    const key=r.kind + '/' + (r.topic??r.id);
    result.set(key,[...(result.get(key)??[]),r.id]);
  }
  return result;
}
export function selectProfile(options,brief,parent) {
  if (options.profile || brief.profile) return options.profile || brief.profile;
  if (parent) return 'incremental-sync';
  const hints=new Set((options.target??'').split(',').filter(Boolean));
  const candidates=[['recovery','emergency-recovery'],['archive','archival'],['migration','full-migration'],['small','context-exhaustion'],['os','cross-os'],['machine','cross-machine'],['harness','cross-harness'],['model','cross-model']];
  for(const key of hints) need(candidates.some(([v])=>key===v),'unknown_target','Unknown destination difference.');
  for(const [key,profile] of candidates) if(hints.has(key)) return profile;
  if(brief.records.some(r=>r.kind==='gap' && r.critical)) return 'emergency-recovery';
  return 'session-restart';
}
export const verifiedReference = s => s.type==='file' && s.storage==='reference' && s.availability==='verified' && !!s.sha256;
export const closedIssue = r => ['completed','verified','resolved'].includes(r.status);
export function assess(m,records) {
  const current=active(records), checks=[];
  function push(dimension,outcome,mandatory,evidence,detail) { checks.push({dimension,outcome,mandatory,evidence,detail}); }
  push('project identity','pass',true,[m.project.id],m.scope);
  const state=m.sourceEnvironment.workspaceChecks??[], changed=state.filter(s=>['changed','absent'].includes(s.status));
  const measured=m.artifacts.filter(s=>s.sha256);
  push('observed project state',changed.length?'blocked':state.some(s=>s.status==='unmeasured')||!measured.length && m.sourceEnvironment.git.head==='unknown'?'limited':'pass',true,
    changed.length?changed.map(s=>s.sourceId):measured.map(s=>s.id),
    changed.length?'Inherited source differs in the current workspace. Add a new evidence version or document the discrepancy.':'Selected file digests and repository observations define the checkpoint. Recheck live services separately.');
  for (const [dimension,kinds] of [['requirements',['requirement']],['decisions and rationale',['decision','rejection']],['user intent',['preference','feedback','requirement']],['work in progress',['task']],['environment reproducibility',['dependency','component']],['verification',['verification']],['capability portability',['capability']]]) {
    const matches=current.filter(r=>kinds.includes(r.kind));
    const unverified=dimension==='verification' && matches.length && !matches.some(r=>['approved','verified'].includes(r.status) && ['observed','tool-verified'].includes(r.basis));
    push(dimension,unverified?'limited':matches.length?'pass':'limited',dimension==='work in progress',matches.map(r=>r.id),unverified?'Verification is planned or reported. No verified result was recorded.':matches.length?'Records available. Inspect their basis and status.':'No applicable evidence recorded. Confirm relevance.');
  }
  const absent=m.artifacts.filter(s=>s.storage==='missing' || ['permission-dependent','unavailable','unverified'].includes(s.availability) || (s.type==='file' && s.storage==='reference'));
  const linked=new Set(records.flatMap(r=>r.sources)), live=new Set(current.flatMap(r=>r.sources));
  const sharedReference=s=>m.formatVersion==='1.2' && m.level!=='self-contained' && verifiedReference(s);
  const missingRequired=absent.filter(s=>s.required && (!linked.has(s.id)||live.has(s.id)) && !sharedReference(s));
  const blockedSources=m.formatVersion==='1.2' && missingRequired.length>0;
  push('artifact completeness',missingRequired.length?'blocked':absent.length?'limited':'pass',true,(blockedSources?missingRequired:absent).map(s=>s.id),
    blockedSources?'Required evidence is unavailable, unverified, or absent from a requested self-contained transfer.':absent.length?'Referenced material needs a destination availability check.':'Selected material accounted for.');
  const noProof=current.filter(r=>!r.sources.length || ['unverified','agent-claim','unknown','inferred'].includes(r.basis));
  push('provenance',noProof.length?'limited':'pass',true,noProof.map(r=>r.id),'Check source locators and distinguish observation from inference.');
  const clashes=[...topics(records).values()].filter(ids=>ids.length>1).flat();
  const issues=current.filter(r=>['conflict','gap','risk'].includes(r.kind) && !closedIssue(r) || r.status==='blocked' ||
    r.critical && (r.decision?.approval==='pending' || r.kind==='requirement' && r.status==='pending'));
  const discrepancyDetail=clashes.length?'Competing revisions are active on the same topic. Reconcile their evidence.':
    m.formatVersion==='1.2' && issues.some(r=>r.kind==='conflict')?'Reconcile open conflicts. For an already settled conflict, record a resolved revision with evidence and supersede the open record.':
    issues.length?'Open '+[...new Set(issues.map(r=>r.kind))].join(', ')+' records. Check their impact on the next task.':'No unresolved discrepancy recorded.';
  push('discrepancies',clashes.length || issues.some(r=>r.critical || r.kind==='conflict')?'blocked':issues.length?'limited':'pass',true,[...new Set([...clashes,...issues.map(r=>r.id)])],discrepancyDetail);
  const pending=current.filter(r=>r.operation?.consequential && r.operation.transfer!=='completed');
  const operations=new Map(), duplicates=[];
  for(const r of current.filter(r=>r.operation?.consequential)) {
    const other=operations.get(r.operation.operationId);
    if(other) duplicates.push(other,r.id);
    operations.set(r.operation.operationId,r.id);
  }
  push('operation ownership',duplicates.length || pending.some(r=>r.critical)?'blocked':pending.length?'limited':'pass',true,[...new Set([...duplicates,...pending.map(r=>r.id)])],
    duplicates.length?'Multiple active records claim the same consequential operation ID. Reconcile ownership before any retry.':'Reconcile operation ID and present owner before any consequential retry.');
  push('context efficiency','pass',false,['COMPACT.md'],'Compact view has an estimated budget and a route to deeper evidence.');
  push('security and integrity','pass',true,['manifest.json'],'Schema, file inventory, safety checks and SHA-256 are required at validation.');
  return checks;
}
export function verdict(checks) {
  return checks.some(c=>c.outcome==='blocked')?'BLOCKED':checks.some(c=>c.outcome==='limited')?'READY_WITH_LIMITATIONS':'READY';
}
