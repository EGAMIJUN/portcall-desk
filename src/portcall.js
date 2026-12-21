import * as jira from './jira';
import {
  TEMPLATE, parseWhen, defaultEtd, dueFor, fmtDate, fmtDateTime,
  epicSummary, taskSummary, taskLabel, templateByLabel, parseEpicSummary, EVENTS, findEvent,
} from './schedule';

const DAY = 24 * 3600 * 1000;

async function pickProject(projectKey) {
  const projects = await jira.listProjects();
  if (projects.length === 0) throw new Error('No Jira project is visible to this user. Create a Jira project first.');
  if (projectKey) {
    const p = projects.find((x) => x.key.toLowerCase() === String(projectKey).toLowerCase());
    if (!p) throw new Error(`Project "${projectKey}" not found. Available: ${projects.map((x) => x.key).join(', ')}`);
    return p;
  }
  return projects.find((p) => /port|vessel|ship/i.test(`${p.key} ${p.name}`)) || projects[0];
}

function pickTypes(project) {
  const types = project.issueTypes || [];
  const epic = types.find((t) => t.hierarchyLevel === 1) || types.find((t) => /epic/i.test(t.name));
  const task = types.find((t) => !t.subtask && t.hierarchyLevel === 0 && /^task$/i.test(t.name))
    || types.find((t) => !t.subtask && t.hierarchyLevel === 0);
  const sub = types.find((t) => t.subtask);
  if (epic && task) return { parent: epic, child: task };
  if (task && sub) return { parent: task, child: sub };
  throw new Error('This Jira project needs an Epic and Task issue type (or Task and Sub-task).');
}

// Optional vessel / call details kept on the port call (Epic issue property and description).
export const DETAIL_FIELDS = [
  ['principal', 'Principal'],
  ['callSign', 'Call sign'],
  ['flag', 'Flag'],
  ['grossTonnage', 'Gross tonnage'],
  ['loa', 'LOA'],
  ['lastPort', 'Last port'],
  ['nextPort', 'Next port'],
  ['cargo', 'Cargo'],
];

// The Rovo action takes the less common particulars as one text input ("Call sign: ABCD; Flag: Panama; ...")
// because a Forge action may declare at most 10 inputs. The Jira page sends the separate keys instead.
function parseParticulars(text) {
  const out = {};
  if (typeof text !== 'string') return out;
  const norm = (s) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z]/g, '');
  const byName = new Map();
  for (const [key, label] of DETAIL_FIELDS) {
    byName.set(norm(key), key);
    byName.set(norm(label), key);
  }
  for (const part of text.split(/[;\n]+/)) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const key = byName.get(norm(part.slice(0, i)));
    const value = part.slice(i + 1).trim();
    if (key && value) out[key] = value;
  }
  return out;
}

function pickDetails(input) {
  const out = parseParticulars(input.particulars);
  for (const [key] of DETAIL_FIELDS) {
    const v = input[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') out[key] = String(v).trim();
  }
  return out;
}

function epicDescription({ vessel, imo, berth, eta, etd, details = {} }) {
  const lines = [
    `Vessel: ${vessel}${imo ? ` (IMO ${imo})` : ''}`,
    `Berth / terminal: ${berth || 'to be confirmed'}`,
    `ETA: ${fmtDateTime(eta)} JST`,
    `ETD: ${fmtDateTime(etd)} JST`,
  ];
  for (const [key, label] of DETAIL_FIELDS) if (details[key]) lines.push(`${label}: ${details[key]}`);
  return jira.adf(lines.join('\n'));
}

function whenOrThrow(value, label) {
  const d = parseWhen(value);
  if (!d) throw new Error(`${label} "${value}" is not a valid date-time. Use e.g. 2026-11-12 09:00 (Japan time).`);
  return d;
}

// Creates all tasks in one bulk call. If the project's screens lack a due-date field, retry without it.
async function createChildren(list) {
  const attempt = async (items) => {
    const res = await jira.createIssues(items);
    return { issues: res.issues || [], errors: res.errors || [] };
  };
  let out = await attempt(list);
  if (out.issues.length === 0 && out.errors.length && JSON.stringify(out.errors).match(/due ?date/i)) {
    out = await attempt(list.map(({ duedate, ...rest }) => rest));
  }
  return out;
}

const RECENT_MS = 10 * 60 * 1000;
const CREATED_PROP = 'portcall-created';
const RECORD_WAIT_TRIES = 8;
const RECORD_WAIT_MS = 1000;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

export async function createPortCall(input) {
  const { vesselName, eta, etd, berth, imo, projectKey } = input;
  const details = pickDetails(input);
  if (!vesselName || !String(vesselName).trim()) throw new Error('vesselName is required.');
  const etaDate = whenOrThrow(eta, 'ETA');
  const etdDate = etd ? whenOrThrow(etd, 'ETD') : defaultEtd(etaDate);
  if (etdDate <= etaDate) throw new Error('ETD must be after ETA.');

  const projectRef = await pickProject(projectKey);
  const project = await jira.getProject(projectRef.key);
  const types = pickTypes(project);
  const vessel = String(vesselName).trim();

  // Guard against double submits (e.g. the approval card confirmed twice): same vessel + same ETA = same port call.
  const wanted = epicSummary(vessel, etaDate);
  const existing = (await jira.search(`labels = portcall AND summary ~ "\\"${vessel.replace(/["\\]/g, '')}\\""`, ['summary', 'labels', 'created']))
    .find((i) => i.fields.summary === wanted && !i.fields.labels.some((l) => l.startsWith('pc-')));
  if (existing) {
    // Rovo can run the same confirmed action twice. If the matching port call was made in the last
    // few minutes, this is that same request: report it as created instead of as a conflict.
    const age = Date.now() - Date.parse(existing.fields.created || '');
    if (age >= 0 && age < RECENT_MS) {
      // Jira search can lag a few seconds behind just-created subtasks, so read the record the first
      // call saved instead of counting search results. Wait briefly if that call is still running.
      let record = await jira.getProperty(existing.key, CREATED_PROP);
      for (let n = 0; !record && n < RECORD_WAIT_TRIES; n += 1) {
        await sleep(RECORD_WAIT_MS);
        record = await jira.getProperty(existing.key, CREATED_PROP);
      }
      const base = {
        portCall: existing.key, project: existing.key.split('-')[0], vessel,
        eta: fmtDateTime(etaDate), etd: fmtDateTime(etdDate),
      };
      if (record) {
        return {
          ...base, tasksCreated: record.tasks.length, tasksFailed: record.failed || 0, failed: [], tasks: record.tasks,
          note: 'This port call was created moments ago by the same request; it was not duplicated.',
        };
      }
      return {
        ...base, tasksCreated: null, tasksFailed: 0, failed: [], tasks: [],
        note: 'This port call was created moments ago by the same request and its tasks are still being added; it was not duplicated. Do not state a task count.',
      };
    }
    throw new Error(`${existing.key} already exists for ${vessel} with ETA ${fmtDateTime(etaDate)} JST. Nothing was created. Use the ETA update to change it.`);
  }

  const epic = await jira.createIssue({
    project: { key: project.key },
    issuetype: { id: types.parent.id },
    summary: epicSummary(vessel, etaDate),
    description: epicDescription({ vessel, imo, berth, eta: etaDate, etd: etdDate, details }),
    labels: ['portcall'],
  });
  await jira.setProperty(epic.key, 'portcall', {
    vessel, imo: imo || null, berth: berth || null, eta: etaDate.toISOString(), etd: etdDate.toISOString(), details,
  });

  const items = TEMPLATE.map((item) => {
    const due = dueFor(item, etaDate, etdDate);
    return {
      project: { key: project.key },
      issuetype: { id: types.child.id },
      parent: { key: epic.key },
      summary: taskSummary(item),
      description: jira.adf(`${item.note}\nTarget: ${fmtDateTime(due)} JST (${item.anchor}${item.hours >= 0 ? '+' : ''}${item.hours}h)\nVessel: ${vessel}`),
      labels: ['portcall', taskLabel(item)],
      duedate: fmtDate(due),
      _meta: { en: item.en, due: fmtDateTime(due) },
    };
  });
  const { issues, errors } = await createChildren(items.map(({ _meta, ...fields }) => fields));
  const created = issues.map((i, n) => ({ key: i.key, task: items[n]._meta.en, due: items[n]._meta.due }));
  const failed = errors.map((e) => ({ error: JSON.stringify(e).slice(0, 200) }));
  await jira.setProperty(epic.key, CREATED_PROP, { tasks: created, failed: failed.length });
  return {
    portCall: epic.key, project: project.key, vessel,
    eta: fmtDateTime(etaDate), etd: fmtDateTime(etdDate),
    tasksCreated: created.length, tasksFailed: failed.length, failed, tasks: created,
  };
}

async function findEpic({ epicKey, vesselName }) {
  if (epicKey) return String(epicKey).trim().toUpperCase();
  if (!vesselName) throw new Error('Give either epicKey (e.g. PORT-12) or vesselName.');
  const term = String(vesselName).replace(/["\\]/g, '');
  const hits = await jira.search(`labels = portcall AND summary ~ "\\"${term}\\"" ORDER BY created DESC`, ['summary', 'labels']);
  const epic = hits.find((i) => !i.fields.labels.some((l) => l.startsWith('pc-')));
  if (!epic) throw new Error(`No port call found for vessel "${vesselName}".`);
  return epic.key;
}

async function childrenOf(epicKey) {
  return jira.search(`parent = ${epicKey} ORDER BY created ASC`, ['summary', 'status', 'duedate', 'labels']);
}

export async function updateEta({ epicKey, vesselName, newEta, newEtd }) {
  if (!newEta && !newEtd) throw new Error('Give a new ETA, a new ETD, or both.');
  const key = await findEpic({ epicKey, vesselName });
  const prop = await jira.getProperty(key, 'portcall');
  if (!prop) throw new Error(`${key} is not a PortCall Desk port call.`);
  const oldEta = new Date(prop.eta);
  const oldEtd = new Date(prop.etd);
  const eta = newEta ? whenOrThrow(newEta, 'New ETA') : oldEta;
  // If only ETA moved, keep the same length of stay.
  const etd = newEtd ? whenOrThrow(newEtd, 'New ETD') : new Date(eta.getTime() + (oldEtd - oldEta));
  if (etd <= eta) throw new Error('ETD must be after ETA.');

  const kids = await childrenOf(key);
  let skippedDone = 0;
  const updates = [];
  for (const k of kids) {
    const tpl = k.fields.labels.map(templateByLabel).find(Boolean);
    if (!tpl) continue;
    if (k.fields.status?.statusCategory?.key === 'done') { skippedDone += 1; continue; }
    const date = fmtDate(dueFor(tpl, eta, etd));
    if (date !== k.fields.duedate) updates.push({ key: k.key, date });
  }
  // Update in parallel batches (sequential updates of ~20 tasks take 30s+).
  let shifted = 0;
  for (let i = 0; i < updates.length; i += 12) {
    const batch = updates.slice(i, i + 12);
    const results = await Promise.allSettled(batch.map((u) => jira.updateIssue(u.key, { duedate: u.date })));
    shifted += results.filter((r) => r.status === 'fulfilled').length;
  }
  await jira.setProperty(key, 'portcall', { ...prop, eta: eta.toISOString(), etd: etd.toISOString() });
  // Keep the Epic title and description in step with the new dates. If a project's screen has no description field, change the title only.
  const summary = epicSummary(prop.vessel, eta);
  try {
    await jira.updateIssue(key, { summary, description: epicDescription({ vessel: prop.vessel, imo: prop.imo, berth: prop.berth, eta, etd, details: prop.details || {} }) });
  } catch (e) {
    await jira.updateIssue(key, { summary });
  }
  await jira.addComment(key, `ETA changed: ${fmtDateTime(oldEta)} -> ${fmtDateTime(eta)} JST; ETD ${fmtDateTime(etd)} JST. ${shifted} task due date(s) moved, ${skippedDone} completed task(s) left as they were.`);
  return {
    portCall: key, vessel: prop.vessel,
    previousEta: fmtDateTime(oldEta), eta: fmtDateTime(eta), etd: fmtDateTime(etd),
    tasksShifted: shifted, completedTasksUnchanged: skippedDone,
  };
}

function summarize(epic, tasks, now) {
  const info = parseEpicSummary(epic.fields.summary) || { vessel: epic.fields.summary, eta: null };
  const today = fmtDate(now);
  const tomorrow = fmtDate(new Date(now.getTime() + DAY));
  const open = tasks.filter((t) => t.fields.status?.statusCategory?.key !== 'done');
  const overdue = open.filter((t) => t.fields.duedate && t.fields.duedate < today);
  const dueSoon = open.filter((t) => t.fields.duedate && (t.fields.duedate === today || t.fields.duedate === tomorrow));
  const brief = (t) => ({ key: t.key, summary: t.fields.summary, due: t.fields.duedate || null, status: t.fields.status?.name });
  return {
    portCall: epic.key, vessel: info.vessel, eta: info.eta,
    total: tasks.length, done: tasks.length - open.length,
    overdue: overdue.map(brief), dueSoon: dueSoon.map(brief),
  };
}

export async function getStatus({ epicKey, vesselName }) {
  const key = await findEpic({ epicKey, vesselName });
  const [epicHits, kids] = await Promise.all([
    jira.search(`key = ${key}`, ['summary', 'status', 'labels']),
    childrenOf(key),
  ]);
  if (epicHits.length === 0) throw new Error(`${key} not found.`);
  const result = summarize(epicHits[0], kids, new Date());
  const prop = await jira.getProperty(key, 'portcall');
  result.actualTimes = timeline(prop);
  result.nextTasks = kids
    .filter((t) => t.fields.status?.statusCategory?.key !== 'done')
    .sort((a, b) => String(a.fields.duedate || '9999').localeCompare(String(b.fields.duedate || '9999')))
    .slice(0, 5)
    .map((t) => ({ key: t.key, summary: t.fields.summary, due: t.fields.duedate || null }));
  return result;
}

export async function listPortCalls() {
  const issues = await jira.search('labels = portcall ORDER BY created DESC', ['summary', 'status', 'duedate', 'parent', 'labels'], 5000);
  const isTask = (i) => i.fields.labels.some((l) => l.startsWith('pc-'));
  const epics = issues.filter((i) => !isTask(i));
  const tasks = issues.filter(isTask);
  const now = new Date();
  return epics
    .map((e) => summarize(e, tasks.filter((t) => t.fields.parent?.key === e.key), now))
    .sort((a, b) => String(a.eta).localeCompare(String(b.eta)));
}

export async function listProjectChoices() {
  const projects = await jira.listProjects();
  return projects.map((p) => ({ key: p.key, name: p.name }));
}


function timeline(prop) {
  const recorded = (prop && prop.events) || {};
  return EVENTS.filter((e) => recorded[e.id]).map((e) => ({ event: e.en, time: fmtDateTime(new Date(recorded[e.id])) }));
}

/** Record an actual time (arrival, all fast, cargo start, departure...) on a port call. */
export async function recordEvent({ epicKey, vesselName, event, time }) {
  const ev = findEvent(event);
  if (!ev) throw new Error(`Unknown event "${event}". Use one of: ${EVENTS.map((e) => e.id).join(', ')}.`);
  const when = time ? whenOrThrow(time, 'Time') : new Date();
  const key = await findEpic({ epicKey, vesselName });
  const prop = await jira.getProperty(key, 'portcall');
  if (!prop) throw new Error(`${key} is not a PortCall Desk port call.`);
  const events = { ...(prop.events || {}), [ev.id]: when.toISOString() };
  await jira.setProperty(key, 'portcall', { ...prop, events });
  await jira.addComment(key, `${ev.en} / ${ev.ja}: ${fmtDateTime(when)} JST`);
  return { portCall: key, vessel: prop.vessel, event: ev.en, time: fmtDateTime(when), actualTimes: timeline({ events }) };
}
