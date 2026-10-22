/**
 * The 24 IT career roles on the cards (plan: Rewards, "24 IT roles"; art prompts in
 * cip-card-art-prompts.md). Art files go in public/cards/ with the names below; until a
 * file is there, the card shows a placeholder figure in the track's colour.
 */

export type TrackId = 'software' | 'data' | 'infra' | 'security' | 'support' | 'services' | 'sales';

export interface Track {
  id: TrackId;
  name: string;
  /** Accent colour (the glow colour used in the art prompts). */
  colour: string;
}

export const TRACKS: Record<TrackId, Track> = {
  software: { id: 'software', name: 'Software & Applications', colour: '#3b82f6' },
  data: { id: 'data', name: 'Data & AI', colour: '#8b5cf6' },
  infra: { id: 'infra', name: 'Infrastructure', colour: '#14b8a6' },
  security: { id: 'security', name: 'Security', colour: '#ef4444' },
  support: { id: 'support', name: 'Support', colour: '#f97316' },
  services: { id: 'services', name: 'Professional Services', colour: '#eab308' },
  sales: { id: 'sales', name: 'Sales & Marketing', colour: '#ec4899' },
};

export interface Role {
  id: number; // 1-24
  track: TrackId;
  name: string;
  does: string;
  ability: string; // "Name: effect"
  /** File name in public/cards/. */
  art: string;
}

const r = (id: number, track: TrackId, name: string, does: string, ability: string): Role => ({
  id,
  track,
  name,
  does,
  ability,
  art: `role-${String(id).padStart(2, '0')}-${name
    .toLowerCase()
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}.png`,
});

export const ROLES: Role[] = [
  r(1, 'software', 'Software Engineer', 'Designs and builds the programs people use every day', 'Clean Code: fixes one bug instantly'),
  r(2, 'software', 'Web & Mobile Developer', 'Builds websites and phone apps', 'Responsive: fits any screen'),
  r(3, 'software', 'Game Developer', 'Turns ideas into playable games', 'Level Up: bonus XP each round'),
  r(4, 'software', 'UI/UX Designer', 'Makes apps easy and pleasant to use', 'User Empathy: sees what users need'),
  r(5, 'software', 'QA / Test Engineer', 'Finds problems before customers do', 'Bug Hunt: reveals hidden flaws'),
  r(6, 'data', 'Data Analyst', 'Turns raw numbers into clear insights', 'Insight: spots the hidden trend'),
  r(7, 'data', 'Data Engineer', 'Builds pipelines that move and clean data', 'Pipeline: data flows non-stop'),
  r(8, 'data', 'Data Scientist', 'Uses statistics and models to predict outcomes', 'Forecast: sees one turn ahead'),
  r(9, 'data', 'AI/ML Engineer', 'Trains and deploys AI models', 'Neural Boost: learns from every throw'),
  r(10, 'infra', 'Network Engineer', 'Connects devices, offices and the internet', 'Uplink: connects every ally'),
  r(11, 'infra', 'Cloud Engineer', 'Runs systems on cloud platforms', 'Auto-Scale: grows when needed'),
  r(12, 'infra', 'Systems Administrator', 'Keeps servers and computers running smoothly', 'Uptime: never goes down'),
  r(13, 'infra', 'DevOps Engineer', 'Automates building and releasing software', 'Pipeline Deploy: ships in seconds'),
  r(14, 'infra', 'IoT / Robotics Engineer', 'Connects sensors, devices and robots', 'Swarm: controls many bots at once'),
  r(15, 'security', 'Security Analyst', 'Monitors systems and responds to attacks', 'Threat Radar: detects intruders'),
  r(16, 'security', 'Security Engineer', 'Designs defences into systems', 'Firewall: blocks one attack'),
  r(17, 'security', 'Penetration Tester', 'Ethically hacks systems to find weaknesses', 'Exploit Finder: opens a locked door'),
  r(18, 'security', 'Cyber Risk Analyst', 'Assesses risks and advises on protection', 'Risk Shield: reduces damage'),
  r(19, 'support', 'Technical Support Specialist', 'Helps users solve tech problems', 'Have You Tried…: fixes anything once'),
  r(20, 'support', 'IT Operations Engineer', "Keeps day-to-day IT services running", 'Patch Day: restores full health'),
  r(21, 'services', 'Business Analyst', 'Translates business needs into tech requirements', 'Translate: speaks both languages'),
  r(22, 'services', 'IT Project Manager', 'Leads teams to deliver projects on time', 'Sprint: the whole team moves faster'),
  r(23, 'services', 'Solutions Architect', 'Designs how whole systems fit together', 'Blueprint: sees the big picture'),
  r(24, 'sales', 'Pre-Sales Consultant', 'Shows customers how tech solves their problems', 'Demo Day: wins over the crowd'),
];

export function roleById(id: number): Role {
  return ROLES.find((x) => x.id === id) ?? ROLES[0];
}

/** The role is picked evenly at random, never from the score, so no career looks worth less. */
export function randomRole(rand: () => number = Math.random): Role {
  return ROLES[Math.min(ROLES.length - 1, Math.floor(rand() * ROLES.length))];
}
