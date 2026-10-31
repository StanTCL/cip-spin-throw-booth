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

/**
 * Each skill's type: what the skill is mostly about. A few skills that could go either way are
 * typed to spread careers across types (e.g. Monitoring is reading the numbers: Data;
 * Troubleshooting is problem solving: Plan), so no career is good at only one kind of mission.
 */
const SKILL_TYPE: Record<string, SkillType> = {
  'AI APIs': 'build', APIs: 'build', 'App Development': 'build', Coding: 'build', 'Frontend Coding': 'build', Programming: 'build',
  Prototyping: 'build', Python: 'build', Scripting: 'build', 'Smart Contracts': 'build', Debugging: 'build', 'Responsive Design': 'build',
  'CI/CD': 'build', 'Prompt Design': 'build', Automation: 'build', 'RPA Tools': 'build',
  Analytics: 'data', 'Data Cleaning': 'data', 'Data Pipelines': 'data', 'Data Review': 'data', Databases: 'data', Evaluation: 'data',
  Experiments: 'data', 'Machine Learning': 'data', 'Model Training': 'data', Modelling: 'data', 'Pattern Detection': 'data', SQL: 'data',
  Statistics: 'data', Visualisation: 'data', 'Log Analysis': 'data', Logs: 'data', Monitoring: 'data',
  Encryption: 'secure', 'Ethical Hacking': 'secure', 'Evidence Handling': 'secure', Firewalls: 'secure', Forensics: 'secure', Hardening: 'secure',
  'Incident Response': 'secure', Investigation: 'secure', Reconnaissance: 'secure', 'Secure Design': 'secure', Security: 'secure',
  'Threat Monitoring': 'secure', Mitigation: 'secure', 'Risk Assessment': 'secure',
  'Cloud Services': 'connect', Containers: 'connect', Linux: 'connect', Networking: 'connect', Deployment: 'connect',
  Networks: 'connect', Reliability: 'connect', Routing: 'connect', Scalability: 'connect', Scaling: 'connect', Servers: 'connect',
  Virtualisation: 'connect', Wireless: 'connect', Architecture: 'connect',
  'Bug Tracking': 'plan', Communication: 'plan', Delivery: 'plan', Planning: 'plan', 'Problem Solving': 'plan', Troubleshooting: 'plan',
  'Process Design': 'plan', 'Quality Checks': 'plan', Teamwork: 'plan', 'Test Planning': 'plan', Testing: 'plan', Maintenance: 'plan',
  Reporting: 'plan', 'Responsible AI': 'plan', 'Game Design': 'plan', Playtesting: 'plan', 'Game Engines': 'build', '3D Graphics': 'build', Storytelling: 'plan', 'UI Thinking': 'plan',
  Blockchain: 'finance', Compliance: 'finance', 'Financial APIs': 'finance', Governance: 'finance', Payments: 'finance', 'Cost Planning': 'finance',
};

/**
 * Signature skill: one skill per career that no other career has (on its card). It hits ×1.5,
 * is never resisted, and needs 3 rounds to recharge instead of 2.
 */
export const SIGNATURE: Record<number, string> = {
  1: 'Debugging', 2: 'Responsive Design', 3: 'RPA Tools', 4: 'Game Engines', 5: 'Bug Tracking',
  6: 'Visualisation', 7: 'Modelling', 8: 'Model Training', 9: 'Data Pipelines', 10: 'Prompt Design',
  11: 'Incident Response', 12: 'Firewalls', 13: 'Ethical Hacking', 14: 'Forensics', 15: 'Risk Assessment',
  16: 'Scaling', 17: 'Routing', 18: 'Linux', 19: 'CI/CD', 20: 'Architecture',
  21: 'Financial APIs', 22: 'Payments', 23: 'Data Review', 24: 'Pattern Detection', 25: 'Smart Contracts',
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
