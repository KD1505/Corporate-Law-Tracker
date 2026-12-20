// Draft-only selected scenario workspace schema. No reference answers or legal conclusions.
const freezeSchema = schema => Object.freeze({...schema, evidence:Object.freeze(schema.evidence), fields:Object.freeze(schema.fields)});
export const selectedScenarios = Object.freeze({
  'PL-05': freezeSchema({ revision: 'alder-meridian-v1', evidence: Array.from({length:8},(_,i)=>'E0'+(i+1)), fields: ['ownership','evidenceGaps','riskRegister','informationRequest','recommendation','screening','decisionTrail'] }),
  'PL-06': freezeSchema({ revision: 'alder-fen-v1', evidence: Array.from({length:8},(_,i)=>'E'+(i+1)), fields: ['metrics','decisionMemo','customerCommunication','monitoringPlan'] })
});
export function restoreSelectedDraft(project, raw) {
  const schema = Object.hasOwn(selectedScenarios,project) ? selectedScenarios[project] : null;
  if (!schema || typeof raw !== 'string' || raw.length > 200000) throw new Error('Invalid draft');
  const draft = JSON.parse(raw);
  if (!draft || draft.project !== project || draft.revision !== schema.revision || !draft.answers || typeof draft.answers !== 'object' || Array.isArray(draft.answers)) throw new Error('Incompatible draft');
  if (Object.keys(draft).some(key => !['project','revision','answers'].includes(key))) throw new Error('Unexpected draft property');
  const answers = {};
  for (const [key,value] of Object.entries(draft.answers)) {
    if (!schema.fields.includes(key) || typeof value !== 'string' || value.length > 30000) throw new Error('Invalid answer');
    answers[key] = value;
  }
  return {project, revision:schema.revision, answers};
}
