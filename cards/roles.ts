/**
 * The career cards: ./level_upIT, School of Infocomm. 25 careers, 5 for each of the 5
 * diplomas, so every diploma has equal standing (more careers can be added later; the draw
 * picks a diploma first, so diplomas stay equal even if one gets more careers).
 *
 * Wording follows the card production set (level-upit-career-cards repository:
 * production/CAREER_CONTENT_V10_ORIGINAL.md with OWNER_OVERRIDES_AND_APPROVALS.json).
 * The finished card images carry this text themselves; the game uses it for the reveal
 * screen, the phone page, the wall and the placeholder shown until an image is approved.
 *
 * Card images: public/cards/NN.webp (or NN.png) for career NN, back.webp for the shared back.
 * Made from the approved PNGs in the repository's final/ folder (smaller .webp copies for phones).
 */

export type TrackId = 'it' | 'ai' | 'cyber' | 'cloud' | 'fintech';

export interface Track {
  id: TrackId;
  /** Short name (wall legend, labels). */
  name: string;
  /** The diploma's abbreviation (collection page). */
  abbr: string;
  /** Full diploma name. */
  diploma: string;
  /** Colour for this diploma on the wall, placeholders and glows. */
  colour: string;
}

export const TRACKS: Record<TrackId, Track> = {
  it: { id: 'it', abbr: 'DTECH', name: 'Information Technology', diploma: 'Diploma in Information Technology', colour: '#3b82f6' },
  ai: { id: 'ai', abbr: 'DAAA', name: 'Applied AI & Analytics', diploma: 'Diploma in Applied AI & Analytics', colour: '#a855f7' },
  cyber: { id: 'cyber', abbr: 'DCDF', name: 'Cybersecurity & Digital Forensics', diploma: 'Diploma in Cybersecurity & Digital Forensics', colour: '#ef4444' },
  cloud: { id: 'cloud', abbr: 'DECM', name: 'Enterprise Cloud Computing & Management', diploma: 'Diploma in Enterprise Cloud Computing & Management', colour: '#14b8a6' },
  fintech: { id: 'fintech', abbr: 'DFT', name: 'Financial Technology', diploma: 'Diploma in Financial Technology', colour: '#f59e0b' },
};

export interface Role {
  id: number; // card number, 1-25 (up to 31 fits in the card code)
  track: TrackId;
  name: string;
  does: string;
  skills: [string, string, string, string];
  ability: string; // "Name: effect"
  /** Image file in public/cards/ (the .webp of the same name is tried first). */
  art: string;
}

const r = (id: number, track: TrackId, name: string, does: string, skills: string, ability: string): Role => ({
  id,
  track,
  name,
  does,
  skills: skills.split(' | ') as Role['skills'],
  ability,
  art: `${String(id).padStart(2, '0')}.png`,
});

export const ROLES: Role[] = [
  r(1, 'it', 'Software Engineer', 'Designs and builds the programs people use every day.', 'Programming | Problem Solving | App Development | Debugging', 'Clean Code: fixes one bug instantly'),
  r(2, 'it', 'Web & Mobile Developer', 'Builds websites and apps that work beautifully on every screen.', 'Responsive Design | Frontend Coding | App Development | UI Thinking', 'Responsive: fits any screen'),
  r(3, 'it', 'Automation Engineer', 'Builds digital workflows that save time and reduce repetitive work.', 'Process Design | RPA Tools | Problem Solving | Testing', 'Auto Flow: gets routine work done fast'),
  r(4, 'it', 'Game Developer', 'Creates interactive and immersive digital experiences.', 'Programming | Game Design | Creativity | Testing', 'Game On: brings virtual worlds to life'),
  r(5, 'it', 'Software QA Tester', 'Checks software carefully before it reaches users.', 'Test Planning | Bug Tracking | Automation | Quality Checks', 'Bug Hunt: reveals hidden flaws'),
  r(6, 'ai', 'Data Analyst', 'Turns data into clear insights.', 'Data Cleaning | Visualisation | Analytics | Storytelling', 'Insight: spots the hidden trend'),
  r(7, 'ai', 'Data Scientist', 'Uses models to explore and predict outcomes.', 'Statistics | Python | Modelling | Experiments', 'Forecast: sees one turn ahead'),
  r(8, 'ai', 'AI / ML Engineer', 'Builds and deploys machine-learning solutions.', 'Machine Learning | Model Training | Evaluation | Deployment', 'Neural Boost: improves with new data'),
  r(9, 'ai', 'Data Engineer', 'Builds pipelines that move and prepare data.', 'SQL | Data Pipelines | Databases | Automation', 'Pipeline: keeps data flowing'),
  r(10, 'ai', 'Generative AI Developer', 'Creates practical applications powered by generative AI.', 'Prompt Design | AI APIs | Prototyping | Responsible AI', 'Co-Create: turns ideas into prototypes'),
  r(11, 'cyber', 'Security Analyst', 'Monitors systems and responds to threats.', 'Threat Monitoring | Incident Response | Logs | Investigation', 'Threat Radar: detects intruders'),
  // Owner override: "Cybersecurity Engineer" replaces "Security Engineer".
  r(12, 'cyber', 'Cybersecurity Engineer', 'Builds protection into computer systems.', 'Secure Design | Firewalls | Networks | Hardening', 'Firewall: blocks one attack'),
  r(13, 'cyber', 'Penetration Tester', 'Tests systems ethically to uncover weaknesses.', 'Ethical Hacking | Reconnaissance | Testing | Reporting', 'Exploit Finder: spots a weakness'),
  r(14, 'cyber', 'Digital Forensics Investigator', 'Examines digital evidence to uncover what happened.', 'Evidence Handling | Log Analysis | Forensics | Reporting', 'Traceback: follows the clues'),
  r(15, 'cyber', 'Cyber Risk Analyst', 'Evaluates security risks and recommends controls.', 'Risk Assessment | Compliance | Governance | Mitigation', 'Risk Shield: reduces the impact'),
  r(16, 'cloud', 'Cloud Engineer', 'Builds and manages cloud platforms.', 'Cloud Services | Virtualisation | Scaling | Monitoring', 'Auto-Scale: grows when needed'),
  r(17, 'cloud', 'Network Engineer', 'Connects people, devices and systems.', 'Networking | Routing | Wireless | Troubleshooting', 'Uplink: connects every ally'),
  r(18, 'cloud', 'Systems Administrator', 'Keeps infrastructure reliable and secure.', 'Servers | Linux | Maintenance | Monitoring', 'Uptime: stays online'),
  // Owner override: newer description.
  r(19, 'cloud', 'DevOps Engineer', 'Streamlines software builds, testing and deployment.', 'CI/CD | Scripting | Containers | Monitoring', 'Pipeline Deploy: ships faster'),
  r(20, 'cloud', 'Cloud Solutions Architect', 'Designs reliable, scalable cloud systems.', 'Architecture | Security | Scalability | Cost Planning', 'Blueprint: sees the whole system'),
  r(21, 'fintech', 'FinTech Developer', 'Builds technology for financial services.', 'Programming | Financial APIs | Security | Testing', 'Digital Pay: completes a safe transaction'),
  // Owner override: first skill "Payments" (not "Payment Systems").
  r(22, 'fintech', 'Digital Payments Engineer', 'Designs systems that move payments securely.', 'Payments | APIs | Reliability | Encryption', 'Secure Transfer: connects payments'),
  r(23, 'fintech', 'RegTech Analyst', 'Uses technology to support regulatory compliance.', 'Compliance | Automation | Data Review | Reporting', 'Compliance Check: flags exceptions'),
  r(24, 'fintech', 'AML Data Analyst', 'Analyses patterns to detect suspicious financial activity.', 'Pattern Detection | Analytics | Investigation | Reporting', 'Pattern Finder: spots unusual flows'),
  r(25, 'fintech', 'Blockchain Developer', 'Builds applications using distributed ledgers.', 'Smart Contracts | Blockchain | Coding | Security', 'Chain Link: verifies the record'),
];

/** The shared card back. */
export const BACK_ART = 'back.png';

export function roleById(id: number): Role {
  return ROLES.find((x) => x.id === id) ?? ROLES[0];
}

/**
 * The career is never picked from the score, so no career looks worth less. A diploma is
 * picked first (each equally likely), then a career within it: diplomas stay equal even if
 * one later has more careers than another.
 */
export function randomRole(rand: () => number = Math.random): Role {
  const ids = Object.keys(TRACKS) as TrackId[];
  const track = ids[Math.min(ids.length - 1, Math.floor(rand() * ids.length))];
  const list = ROLES.filter((x) => x.track === track);
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
}
