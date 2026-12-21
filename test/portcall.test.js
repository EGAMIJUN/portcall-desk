import test from 'node:test';
import assert from 'node:assert/strict';
import { createPortCall, updateEta, getStatus, listPortCalls, db } from '../build-test/bundle.mjs';
import { TEMPLATE } from '../src/schedule.js';

test('create, status, list and ETA update against a fake Jira', async () => {
  const res = await createPortCall({ vesselName: 'MV TEST', eta: '2026-12-01 09:00', berth: 'Berth 5', principal: 'ACME Lines', cargo: 'Containers 300 TEU' });
  assert.equal(res.tasksCreated, TEMPLATE.length);
  assert.equal(res.tasksFailed, 0);
  assert.equal(res.portCall, 'PORT-1');
  const pilot = db.issues.find((i) => i.fields.labels.includes('pc-pilot-in'));
  assert.equal(pilot.fields.duedate, '2026-11-30');
  assert.equal(pilot.fields.parent.key, 'PORT-1');

  const status = await getStatus({ epicKey: 'PORT-1' });
  assert.equal(status.total, TEMPLATE.length);
  assert.equal(status.done, 0);

  const list = await listPortCalls();
  assert.equal(list.length, 1);
  assert.equal(list[0].vessel, 'MV TEST');

  // one task done, then move ETA by +2 days
  db.issues.find((i) => i.fields.labels.includes('pc-berth')).fields.status = { name: 'Done', statusCategory: { key: 'done' } };
  const upd = await updateEta({ epicKey: 'PORT-1', newEta: '2026-12-03 09:00' });
  assert.equal(upd.completedTasksUnchanged, 1);
  assert.equal(upd.tasksShifted, TEMPLATE.length - 1);
  assert.equal(pilot.fields.duedate, '2026-12-02');
  assert.match(db.issues[0].fields.summary, /ETA 2026-12-03 09:00 JST/);
  assert.match(db.issues[0].fields.description.text, /ETA: 2026-12-03 09:00 JST/);
  assert.match(db.issues[0].fields.description.text, /Berth \/ terminal: Berth 5/);
  assert.match(db.issues[0].fields.description.text, /Principal: ACME Lines/);
  assert.match(db.issues[0].fields.description.text, /Cargo: Containers 300 TEU/);
  assert.equal(db.comments.length, 1);
});

test('the same vessel and ETA is not created twice', async () => {
  const before = db.issues.length;
  // Right after creation (Rovo running the same action twice) the existing call comes back as the result.
  // Jira search may not list every new subtask yet; the count must come from what the first call saved.
  const hidden = db.issues.splice(db.issues.length - 10, 10);
  const again = await createPortCall({ vesselName: 'MV TEST', eta: '2026-12-03 09:00' });
  db.issues.push(...hidden);
  assert.equal(again.portCall, 'PORT-1');
  assert.equal(again.tasksCreated, TEMPLATE.length);
  assert.equal(again.tasks.length, TEMPLATE.length);
  assert.match(again.note, /not duplicated/);
  assert.equal(db.issues.length, before);
  // Later on, the same vessel and ETA is a conflict.
  db.issues.find((i) => i.key === 'PORT-1').fields.created = new Date(Date.now() - 3600e3).toISOString();
  await assert.rejects(() => createPortCall({ vesselName: 'MV TEST', eta: '2026-12-03 09:00' }), /already exists/);
  assert.equal(db.issues.length, before);
  // A different ETA is a different port call.
  const other = await createPortCall({ vesselName: 'MV TEST', eta: '2026-12-10 09:00' });
  assert.equal(other.tasksCreated, TEMPLATE.length);
});

test('bad input is rejected with a clear message', async () => {
  await assert.rejects(() => createPortCall({ vesselName: 'X', eta: 'soon' }), /not a valid date-time/);
  await assert.rejects(() => createPortCall({ vesselName: '', eta: '2026-12-01 09:00' }), /vesselName is required/);
  await assert.rejects(() => createPortCall({ vesselName: 'X', eta: '2026-12-01 09:00', etd: '2026-11-30 09:00' }), /ETD must be after ETA/);
});

test('actual times are recorded and shown in the status', async () => {
  const { recordEvent } = await import('../build-test/bundle.mjs');
  const res = await recordEvent({ epicKey: 'PORT-1', event: 'all-fast', time: '2026-12-03 10:30' });
  assert.equal(res.time, '2026-12-03 10:30');
  await recordEvent({ epicKey: 'PORT-1', event: 'Cargo operations started', time: '2026-12-03 11:00' });
  const status = await getStatus({ epicKey: 'PORT-1' });
  assert.deepEqual(status.actualTimes.map((t) => t.event), ['All fast (berthed)', 'Cargo operations started']);
  // Next tasks are the earliest open deadlines, whatever order Jira lists the subtasks in.
  const dues = status.nextTasks.map((t) => t.due);
  assert.equal(dues.length, 5);
  assert.deepEqual(dues, [...dues].sort());
  const open = db.issues.filter((i) => i.fields.parent?.key === 'PORT-1' && i.fields.status?.statusCategory?.key !== 'done');
  assert.equal(dues[0], open.map((i) => i.fields.duedate).sort()[0]);
  await assert.rejects(() => recordEvent({ epicKey: 'PORT-1', event: 'lunch' }), /Unknown event/);
});

test('only the ETD can be changed', async () => {
  const upd = await updateEta({ epicKey: 'PORT-1', newEtd: '2026-12-06 09:00' });
  assert.equal(upd.eta, '2026-12-03 09:00');
  assert.equal(upd.etd, '2026-12-06 09:00');
  await assert.rejects(() => updateEta({ epicKey: 'PORT-1' }), /Give a new ETA/);
});

test('particulars text is split into the vessel details', async () => {
  const res = await createPortCall({
    vesselName: 'MV PARTICULARS', eta: '2027-01-05 09:00', flag: 'Liberia',
    particulars: 'Call sign: 3FXY9; Flag: Panama; Gross tonnage: 32000\nLOA (metres): 190; Last port: Busan; Next port: Singapore; Nonsense: x',
  });
  const epic = db.issues.find((i) => i.key === res.portCall);
  const text = epic.fields.description.text;
  assert.match(text, /Call sign: 3FXY9/);
  assert.match(text, /Flag: Liberia/); // an explicit field wins over the text
  assert.match(text, /Gross tonnage: 32000/);
  assert.match(text, /LOA: 190/);
  assert.match(text, /Last port: Busan/);
  assert.match(text, /Next port: Singapore/);
  assert.doesNotMatch(text, /Nonsense/);
});
