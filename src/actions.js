import { createPortCall, updateEta, getStatus, listPortCalls, recordEvent } from './portcall';
import { withReplyLanguage } from './language';

// Rovo actions return a string or JSON. Errors are returned as data so the agent
// can explain the problem to the user instead of failing silently. Every result
// carries the reply language back to the agent (see language.js).
const safe = (fn) => async (payload) => {
  const input = payload || {};
  try {
    return withReplyLanguage(await fn(input), input.replyLanguage);
  } catch (e) {
    return withReplyLanguage({ error: String(e.message || e) }, input.replyLanguage);
  }
};

export const createPortCallAction = safe(createPortCall);
export const updateEtaAction = safe(updateEta);
export const statusAction = safe(getStatus);
export const listAction = safe(async () => ({ portCalls: await listPortCalls() }));
export const recordEventAction = safe(recordEvent);
