/** Turns the home form into casting inputs, and says what is missing before entering. */
import type { MethodInputs } from '../domain/methods';
import { questionById, questionWording } from '../domain/questionCatalog';
import type { CastRequest } from '../domain/cast';
import type { CalendarPolicy } from '../domain/calendar';
import type { EntryForm } from './HomeOverlay';

const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

/** The interview question (求职录用 reads it): it asks for the interview day (2026-12-04 用户定). */
const INTERVIEW = 'career.interview.interview-pass';
export const asksInterviewDate = (questionId: string | null | undefined) => {
  const q = questionById(questionId);
  return !!q && (q.content_id ?? q.question_id) === INTERVIEW;
};

/** The interview day as given, when the question asks for it and it is a day after `today`. */
export function interviewDateOf(f: Pick<EntryForm, 'questionId' | 'eventDate'>, today: string): string | undefined {
  return asksInterviewDate(f.questionId) && /^\d{4}-\d{2}-\d{2}$/.test(f.eventDate) && f.eventDate > today ? f.eventDate : undefined;
}

export function entryInputs(f: EntryForm): MethodInputs {
  switch (f.method) {
    case 'classical-time':
      return f.surname ? { surnameStrokes: num(f.surname) } : {};
    case 'object-count':
    case 'sound-count':
      return { count: num(f.count) };
    case 'text':
      // 字占 needs words the asker wrote; questions are chosen, not written, so it is not offered.
      return {};
    case 'chi-cun':
    case 'zhang-chi':
      return { major: num(f.major), minor: num(f.minor) };
    case 'object-direction':
      return { objectTrigram: f.objectTrigram || undefined, directionTrigram: f.directionTrigram || undefined };
  }
}

const pos = (v: string) => /^\d+$/.test(v) && Number(v) >= 1;

/** null when the form can be cast (or, for a reference question, read); otherwise what is missing. */
export function entryProblem(f: EntryForm): 'question' | 'conditions' | 'numbers' | 'method' | 'time' | null {
  const q = questionById(f.questionId);
  if (!q || !q.enabled) return 'question';
  if (q.conditions?.some((c) => !c.options.some((o) => o.option_id === f.conditions[c.condition_id]))) return 'conditions';
  // Reference and guidance questions are read at once: no method, numbers or time.
  if (q.mode !== 'narrative') return null;
  if (f.customTime && (!f.customAt || Number.isNaN(new Date(f.customAt).getTime()))) return 'time';
  switch (f.method) {
    case 'classical-time':
      return f.surname === '' || pos(f.surname) ? null : 'numbers';
    case 'object-count':
    case 'sound-count':
      return pos(f.count) ? null : 'numbers';
    case 'text':
      return 'method';
    case 'chi-cun':
    case 'zhang-chi':
      return pos(f.major) && pos(f.minor) ? null : 'numbers';
    case 'object-direction':
      return f.objectTrigram && f.directionTrigram ? null : 'numbers';
  }
}

/**
 * The one cast request for a form. The full ritual and 简洁问事 both cast through this (pace is
 * not an input), so they reach the same 排盘 and the same 断语 lookup.
 */
export function castRequest(f: EntryForm, o: { lang: 'zh' | 'en'; timeZone: string; calendarPolicy: Partial<CalendarPolicy>; now?: Date }): CastRequest {
  const q = questionById(f.questionId);
  const custom = f.customTime && f.customAt ? new Date(f.customAt) : null;
  const instant = custom ?? o.now ?? new Date();
  // The casting day on this device; an interview day not after it is an interview already over.
  const castDay = new Intl.DateTimeFormat('en-CA', { timeZone: o.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
  const eventDate = interviewDateOf(f, castDay);
  return {
    method: f.method,
    questionId: f.questionId ?? undefined,
    // The wording as shown when it was chosen (kept with the record).
    question: q ? questionWording(q, f.conditions, o.lang) : '',
    conditions: f.conditions,
    ...(eventDate ? { eventDate } : {}),
    inputs: entryInputs(f),
    instant,
    customInstant: !!custom,
    timeZone: o.timeZone,
    calendarPolicy: o.calendarPolicy,
  };
}
