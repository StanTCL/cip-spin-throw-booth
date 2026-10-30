import { TrackId } from './roles';

/**
 * The "Pathway of Light": Common ICT Programme → diploma → career. Shown on the phone card
 * page, on the booth's reveal screen and as a scene on the participant wall.
 *
 * Facts about CIP and the diplomas follow Republic Polytechnic's own pages (checked 26 Oct 2026):
 *   https://www.rp.edu.sg/education/diplomas/common-ict-programme/
 *   https://www.rp.edu.sg/education/schools/infocomm/
 * The "a day in the job" and "where" lines are DRAFTS written for 13–16-year-olds: please have
 * the course teams check them. Edit freely here; nothing else needs to change.
 */

export const CIP = {
  name: 'Common ICT Programme',
  short: 'CIP',
  code: 'R58',
  tagline: 'Try a bit of everything first, then choose your path.',
  /** What Year 1 gives you (from RP's module list). */
  tryOut: ['Programming', 'Databases', 'Networking & operating systems', 'IT security', 'Business automation'],
  points: [
    'Hands-on projects in your first year',
    'Career talks and learning journeys to find your fit',
    'Choose one of five School of Infocomm diplomas after Semester 2',
  ],
  url: 'https://www.rp.edu.sg/education/diplomas/common-ict-programme/',
};

export interface DiplomaInfo {
  code: string;
  /** What you learn, in one or two short lines. */
  learn: string;
  majors?: string[];
  url: string;
}

const COURSES = 'https://www.rp.edu.sg/education/schools/infocomm/';

export const DIPLOMA_INFO: Record<TrackId, DiplomaInfo> = {
  it: {
    code: 'R47',
    learn: 'Become a software developer who builds the apps and systems people use every day.',
    majors: ['Full Stack Development', 'IT Solutions Management', 'Business Digitalisation'],
    url: COURSES,
  },
  ai: {
    code: 'R13',
    learn: 'Use AI and data to solve real problems by building smart software applications.',
    url: COURSES,
  },
  cyber: {
    code: 'R55',
    learn: 'Learn to secure IT, OT, networks and cloud services, analyse malware and respond to cyber attacks.',
    url: COURSES,
  },
  cloud: {
    code: 'R12',
    learn: 'Learn cloud computing, networks and systems administration, plus the software development to run them.',
    url: COURSES,
  },
  fintech: {
    code: 'R18',
    learn: 'Build large-scale business systems and apps for banks and the FinTech sector.',
    url: COURSES,
  },
};

export interface CareerInfo {
  /** A day in the job (draft). */
  day: string;
  /** Where people in this role work (draft). */
  where: string;
}

/** By career number (cards/roles.ts). */
export const CAREER_INFO: Record<number, CareerInfo> = {
  1: { day: 'Turns ideas into working apps: plans features, writes and tests code, and fixes bugs with the team.', where: 'Tech companies, banks, government agencies, start-ups' },
  2: { day: 'Builds websites and phone apps, making sure they look good and work smoothly on every screen size.', where: 'Digital agencies, online shops, start-ups, media companies' },
  3: { day: 'Spots slow, repetitive tasks and builds bots and workflows that do them automatically.', where: 'Banks, logistics, hospitals, government offices' },
  4: { day: 'Plans the work, keeps the team on schedule and makes sure the finished system is what users need.', where: 'IT consultancies, banks, government, large companies' },
  5: { day: 'Tries to break apps before users do: writes test plans, hunts down bugs and checks the fixes.', where: 'Software companies, game studios, banks, app makers' },
  6: { day: 'Cleans and explores data, then turns it into charts and stories that help people make decisions.', where: 'Retail, healthcare, transport, government' },
  7: { day: 'Builds models that learn from data to predict things like demand or risk, and tests how accurate they are.', where: 'Tech companies, banks, research labs, healthcare' },
  8: { day: 'Trains machine-learning models, puts them inside real apps and keeps them working well.', where: 'AI start-ups, tech companies, manufacturing, finance' },
  9: { day: 'Builds the pipelines that collect, clean and move data, so analysts and AI have what they need.', where: 'Tech companies, banks, telcos, online shops' },
  10: { day: 'Creates apps that use generative AI, like chatbots and design helpers, and makes them safe and useful.', where: 'Tech companies, agencies, start-ups, education' },
  11: { day: 'Watches systems around the clock for cyber attacks, then investigates and responds fast.', where: 'Security operations centres, banks, government, telcos' },
  12: { day: 'Designs and sets up defences like firewalls and secure networks, so attacks are stopped early.', where: 'Cybersecurity firms, banks, government agencies, MNCs' },
  13: { day: 'Hacks systems ethically, with permission, to find weak spots before criminals do.', where: 'Cybersecurity consultancies, banks, government' },
  14: { day: 'Collects and examines digital evidence from phones and computers to find out what happened.', where: 'Investigation units, consultancies, banks' },
  15: { day: 'Works out how likely and how serious cyber risks are, and advises on the right protections.', where: 'Banks, insurance companies, audit firms, government' },
  16: { day: 'Sets up and runs systems on cloud platforms, making sure they grow when needed and stay online.', where: 'Cloud providers, tech companies, banks, government' },
  17: { day: 'Designs, builds and fixes the networks that connect people, devices and offices.', where: 'Telcos, data centres, schools, large companies' },
  18: { day: 'Looks after servers and computers: updates, backups, user accounts and keeping everything secure.', where: 'Schools, hospitals, companies: every organisation with IT' },
  19: { day: 'Automates how software is built, tested and released, so updates go out faster and safer.', where: 'Tech companies, banks, start-ups, government tech teams' },
  20: { day: 'Plans how a whole cloud system fits together so it is reliable, secure and good value.', where: 'Cloud providers, consultancies, banks, large companies' },
  21: { day: 'Builds the apps and systems behind digital banking, payments and investing.', where: 'Banks, FinTech start-ups, payment companies' },
  22: { day: 'Makes tap-to-pay, QR and online payments work quickly and securely.', where: 'Payment networks, banks, FinTech firms' },
  23: { day: 'Uses technology to check that financial companies follow the rules, and flags anything unusual.', where: 'Banks, regulators, compliance technology firms' },
  24: { day: 'Studies patterns in transactions to spot money laundering and other suspicious activity.', where: 'Banks, payment companies, financial investigation teams' },
  25: { day: 'Builds apps on blockchains, like smart contracts and records that cannot be secretly changed.', where: 'FinTech start-ups, banks, digital asset firms' },
};
