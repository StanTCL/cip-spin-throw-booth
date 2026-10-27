/**
 * Missions: skill types and signature-ability effects.
 *
 * Every career skill on the cards has one of six types, like a trading-card game. Missions
 * (real workplace problems) are weak to some types, so picking the right career for the job
 * is how you win, which is the lesson.
 */

export type SkillType = 'build' | 'data' | 'secure' | 'connect' | 'plan' | 'finance';

export const TYPES: Record<SkillType, { name: string; icon: string; colour: string; blurb: string }> = {
  build: { name: 'Build', icon: '🛠️', colour: '#3b82f6', blurb: 'coding and making apps' },
  data: { name: 'Data', icon: '📊', colour: '#a855f7', blurb: 'data, analytics and AI' },
  secure: { name: 'Secure', icon: '🛡️', colour: '#ef4444', blurb: 'security and investigation' },
  connect: { name: 'Connect', icon: '🌐', colour: '#14b8a6', blurb: 'networks, servers and cloud' },
  plan: { name: 'Plan', icon: '🧭', colour: '#f97316', blurb: 'planning, testing and teamwork' },
  finance: { name: 'Finance', icon: '💳', colour: '#eab308', blurb: 'payments, rules and money' },
};

const SKILL_TYPE: Record<string, SkillType> = {
  'AI APIs': 'build', APIs: 'build', 'App Development': 'build', Coding: 'build', 'Frontend Coding': 'build', Programming: 'build',
  Prototyping: 'build', Python: 'build', Scripting: 'build', 'Smart Contracts': 'build', Debugging: 'build', 'Responsive Design': 'build',
  'UI Thinking': 'build', Deployment: 'build', 'CI/CD': 'build', 'Prompt Design': 'build',
  Analytics: 'data', 'Data Cleaning': 'data', 'Data Pipelines': 'data', 'Data Review': 'data', Databases: 'data', Evaluation: 'data',
  Experiments: 'data', 'Machine Learning': 'data', 'Model Training': 'data', Modelling: 'data', 'Pattern Detection': 'data', SQL: 'data',
  Statistics: 'data', Storytelling: 'data', Visualisation: 'data', 'Log Analysis': 'data',
  Encryption: 'secure', 'Ethical Hacking': 'secure', 'Evidence Handling': 'secure', Firewalls: 'secure', Forensics: 'secure', Hardening: 'secure',
  'Incident Response': 'secure', Investigation: 'secure', Logs: 'secure', Reconnaissance: 'secure', 'Secure Design': 'secure', Security: 'secure',
  'Threat Monitoring': 'secure', Mitigation: 'secure', 'Risk Assessment': 'secure',
  'Cloud Services': 'connect', Containers: 'connect', Linux: 'connect', Maintenance: 'connect', Monitoring: 'connect', Networking: 'connect',
  Networks: 'connect', Reliability: 'connect', Routing: 'connect', Scalability: 'connect', Scaling: 'connect', Servers: 'connect',
  Troubleshooting: 'connect', Virtualisation: 'connect', Wireless: 'connect', Architecture: 'connect',
  Automation: 'plan', 'Bug Tracking': 'plan', Communication: 'plan', Delivery: 'plan', Planning: 'plan', 'Problem Solving': 'plan',
  'Process Design': 'plan', 'Quality Checks': 'plan', 'RPA Tools': 'plan', Teamwork: 'plan', 'Test Planning': 'plan', Testing: 'plan',
  Reporting: 'plan', 'Responsible AI': 'plan', 'Cost Planning': 'plan',
  Blockchain: 'finance', Compliance: 'finance', 'Financial APIs': 'finance', Governance: 'finance', Payments: 'finance',
};

export function skillType(skill: string): SkillType {
  return SKILL_TYPE[skill] ?? 'plan';
}

export type AbilityKind = 'strike' | 'block' | 'weaken' | 'boost' | 'time';

export const ABILITY_EFFECT: Record<AbilityKind, string> = {
  strike: 'Big hit: 3× power, whatever the mission',
  block: 'Blocks the next threat',
  weaken: 'Finds a weak spot: your next 3 hits do +50%',
  boost: 'Whole team +3 power this round and next',
  time: '+1 round before the deadline',
};

/** What each card's signature ability does in a mission (by career number). */
export const ABILITY_KIND: Record<number, AbilityKind> = {
  1: 'strike', 2: 'strike', 3: 'time', 4: 'boost', 5: 'weaken', 6: 'weaken', 7: 'block', 8: 'boost', 9: 'boost', 10: 'strike',
  11: 'block', 12: 'block', 13: 'weaken', 14: 'weaken', 15: 'block', 16: 'boost', 17: 'boost', 18: 'time', 19: 'strike', 20: 'weaken',
  21: 'strike', 22: 'block', 23: 'weaken', 24: 'weaken', 25: 'strike',
};
