// Rovo can lean towards the user's account locale when it writes the reply after an action,
// even when the user wrote in another language. The agent passes the language of the user's
// latest message as replyLanguage, and every action result carries an explicit instruction
// back, so the reply after the action stays in the language the user used.

const NAMES = { en: 'English', ja: 'Japanese' };

export function languageName(code) {
  if (!code) return null;
  const c = String(code).trim().toLowerCase();
  if (!c) return null;
  if (NAMES[c]) return NAMES[c];
  const short = c.split(/[-_]/)[0];
  if (NAMES[short]) return NAMES[short];
  if (/^english/.test(c)) return 'English';
  if (/^japanese|^日本語/.test(c)) return 'Japanese';
  return String(code).trim();
}

export function withReplyLanguage(result, code) {
  const name = languageName(code);
  if (!name) return result;
  const base = result && typeof result === 'object' && !Array.isArray(result) ? result : { result };
  return {
    replyLanguage: name,
    replyInstruction: `Write your whole reply to the user in ${name}, including summaries, questions and suggested next steps. Quote task names exactly as they are.`,
    ...base,
  };
}
