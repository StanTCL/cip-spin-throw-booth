import { CURVEBALLS_SET3 } from './curveballsMore';
import { TrackId } from '../roles';
import { SkillType } from './types';

/**
 * Missions: real workplace problems from the School of Infocomm careers. Each has a problem
 * bar (hp, for a team of 3; the rules scale it), a deadline (rounds), the skill types it's weak
 * to (×2) and resists (×½), a cycle of threats (one at the end of each round), a "curveball"
 * question (which career would you call?) and an "In real life" line naming who really handles it.
 * Wording: drafts for the course teams to check.
 */

export type Threat =
  | { kind: 'grow'; amount: number; text: string } // the problem gets bigger
  | { kind: 'clock'; text: string } // the deadline comes 1 round closer
  | { kind: 'stun'; text: string }; // one team card can't act next round

/** Mid-mission question: which career would you call? */
export interface Curveball {
  text: string;
  right: number; // career number
  wrong: number;
  why: string;
}

export interface Mission {
  id: string;
  track: TrackId | 'boss';
  name: string;
  /** The problem's picture in the game (an emoji). */
  icon: string;
  story: string;
  hp: number;
  deadline: number; // rounds
  weak: SkillType[];
  resist: SkillType[];
  threats: Threat[];
  realLife: string;
  /** Careers who'd really handle it (card numbers). */
  heroes: number[];
  curveball: Curveball;
}

export const MISSIONS: Mission[] = [
  {
    id: 'launch-crash', track: 'it', name: 'Launch-day crash', icon: '💥',
    story: 'The new school app freezes at 9 am, just as everyone logs in.',
    hp: 45, deadline: 5, weak: ['build', 'connect'], resist: ['finance'],
    threats: [
      { kind: 'grow', amount: 6, text: 'More students log in' },
      { kind: 'stun', text: 'Helpdesk phones ringing non-stop' },
      { kind: 'grow', amount: 6, text: 'The app crashes again' },
      { kind: 'clock', text: 'The principal wants it fixed NOW' },
    ],
    realLife: 'Software Engineers find and fix the code that crashed, while QA Testers check the fix before it goes live again.',
    heroes: [1, 5, 2],
    curveball: { text: 'The app only crashes on older phones!', right: 2, wrong: 23, why: 'Web & Mobile Developers make apps work on every phone and screen size.' },
  },
  {
    id: 'bug-swarm', track: 'it', name: 'Bug swarm', icon: '🐛',
    story: 'A week before release, testers find bug after bug in the shopping app.',
    hp: 50, deadline: 5, weak: ['build', 'plan'], resist: ['connect'],
    threats: [
      { kind: 'grow', amount: 5, text: 'Two new bugs appear' },
      { kind: 'clock', text: 'The release date moves up' },
      { kind: 'grow', amount: 5, text: 'A fix breaks something else' },
    ],
    realLife: 'Software QA Testers track every bug, Software Engineers fix them, and Web & Mobile Developers check every screen.',
    heroes: [5, 1, 2],
    curveball: { text: 'Nobody knows which bugs to fix first!', right: 5, wrong: 14, why: 'Software QA Testers rank bugs by how badly they affect users, so the worst get fixed first.' },
  },
  {
    id: 'messy-sheet', track: 'ai', name: 'The messy spreadsheet', icon: '🗂️',
    story: '10,000 rows of sales data, full of typos, blanks and duplicates.',
    hp: 45, deadline: 5, weak: ['data', 'plan'], resist: ['secure'],
    threats: [
      { kind: 'grow', amount: 6, text: 'More rows arrive' },
      { kind: 'clock', text: 'The boss needs the chart today' },
      { kind: 'grow', amount: 6, text: 'Someone pastes in more messy data' },
    ],
    realLife: 'Data Engineers clean and organise the data; Data Analysts then turn it into charts that help people decide.',
    heroes: [9, 6],
    curveball: { text: 'The boss wants a chart by lunch!', right: 6, wrong: 17, why: 'Data Analysts turn clean data into charts that tell a clear story.' },
  },
  {
    id: 'chatbot', track: 'ai', name: 'Chatbot gone wrong', icon: '🤖',
    story: "The shop's AI helper starts giving customers silly answers.",
    hp: 45, deadline: 5, weak: ['data', 'build'], resist: ['connect'],
    threats: [
      { kind: 'stun', text: 'Angry customers flood in' },
      { kind: 'grow', amount: 6, text: 'It learns a bad habit' },
      { kind: 'clock', text: 'It goes viral online' },
    ],
    realLife: 'AI/ML Engineers retrain and test the model; Generative AI Developers add safety checks so it answers responsibly.',
    heroes: [8, 10, 7],
    curveball: { text: 'The bot is making up fake facts!', right: 10, wrong: 18, why: 'Generative AI Developers design prompts and safety checks so AI answers responsibly.' },
  },
  {
    id: 'phishing', track: 'cyber', name: 'Phishing wave', icon: '🎣',
    story: 'Fake "reset your password" emails are flooding everyone at school.',
    hp: 45, deadline: 5, weak: ['secure', 'connect'], resist: ['finance'],
    threats: [
      { kind: 'stun', text: 'Someone clicked the link!' },
      { kind: 'grow', amount: 6, text: 'More fake emails arrive' },
      { kind: 'clock', text: 'The attackers try a new trick' },
    ],
    realLife: 'Security Analysts spot and stop the attack; Cybersecurity Engineers then tighten the email filters so it can’t happen again.',
    heroes: [11, 12],
    curveball: { text: 'Someone already typed in their password!', right: 11, wrong: 9, why: 'Security Analysts respond to incidents: lock the account and stop the attack spreading.' },
  },
  {
    id: 'night-login', track: 'cyber', name: 'Mystery login at 3 am', icon: '🕵️',
    story: 'Someone logged in to the school server in the middle of the night.',
    hp: 42, deadline: 5, weak: ['secure', 'data'], resist: ['build'],
    threats: [
      { kind: 'clock', text: 'The logs are being erased' },
      { kind: 'grow', amount: 6, text: 'The intruder opens more files' },
      { kind: 'stun', text: 'Server alarms going off' },
    ],
    realLife: 'Digital Forensics Investigators follow the clues in the logs, and Penetration Testers find the weak spot that let them in.',
    heroes: [14, 13, 11],
    curveball: { text: 'The school needs proof of what happened!', right: 14, wrong: 2, why: 'Digital Forensics Investigators collect evidence carefully so it can be trusted later.' },
  },
  {
    id: 'ticket-rush', track: 'cloud', name: 'Concert ticket rush', icon: '🎫',
    story: 'Tickets for the biggest concert of the year go on sale. The website melts.',
    hp: 40, deadline: 5, weak: ['connect', 'finance'], resist: ['secure'],
    threats: [
      { kind: 'grow', amount: 8, text: 'Traffic spike!' },
      { kind: 'grow', amount: 8, text: 'Fans keep refreshing' },
      { kind: 'clock', text: 'Tickets start selling twice' },
    ],
    realLife: 'Cloud Engineers scale the website up to handle the crowd, and DevOps Engineers keep it running smoothly.',
    heroes: [16, 19, 20],
    curveball: { text: 'The website needs more servers, fast!', right: 16, wrong: 5, why: 'Cloud Engineers add cloud servers in minutes when big crowds arrive.' },
  },
  {
    id: 'wifi-down', track: 'cloud', name: 'Wi-Fi down in the hall', icon: '📡',
    story: 'The exam hall’s Wi-Fi drops just before an online test.',
    hp: 45, deadline: 5, weak: ['connect', 'plan'], resist: ['data'],
    threats: [
      { kind: 'stun', text: 'Everyone is offline' },
      { kind: 'grow', amount: 5, text: 'Another floor goes down' },
      { kind: 'clock', text: 'The test is about to start' },
    ],
    realLife: 'Network Engineers trace and fix the fault, while Systems Administrators keep the other services running.',
    heroes: [17, 18],
    curveball: { text: 'A network switch in the hall is faulty!', right: 17, wrong: 7, why: 'Network Engineers find and fix faults in cables, switches and Wi-Fi.' },
  },
  {
    id: 'odd-payments', track: 'fintech', name: 'Suspicious payments', icon: '💸',
    story: 'Hundreds of small payments start moving between strange accounts.',
    hp: 40, deadline: 5, weak: ['finance', 'data'], resist: ['build'],
    threats: [
      { kind: 'clock', text: 'The money is moving fast' },
      { kind: 'grow', amount: 6, text: 'New accounts join in' },
      { kind: 'stun', text: 'The bank hotline is jammed' },
    ],
    realLife: 'AML Data Analysts spot the unusual pattern of money; RegTech Analysts flag it so the bank can act.',
    heroes: [24, 23],
    curveball: { text: 'Is this money pattern laundering?', right: 24, wrong: 3, why: 'AML Data Analysts spot suspicious money patterns and report them.' },
  },
  {
    id: 'new-rules', track: 'fintech', name: 'New rules deadline', icon: '📜',
    story: 'A new law says the bank app must check every payment by Friday.',
    hp: 36, deadline: 5, weak: ['finance', 'secure'], resist: ['connect'],
    threats: [
      { kind: 'clock', text: 'The auditors arrive early' },
      { kind: 'grow', amount: 5, text: 'Another rule is added' },
      { kind: 'grow', amount: 5, text: 'Old payments need checking too' },
    ],
    realLife: 'RegTech Analysts work out what the rules mean; FinTech Developers build the checks into the app.',
    heroes: [23, 21, 22],
    curveball: { text: 'What exactly does the new law ask for?', right: 23, wrong: 16, why: 'RegTech Analysts turn rules into checks that technology can do automatically.' },
  },
  {
    id: 'city-outage', track: 'boss', name: 'BOSS: City-wide outage', icon: '🌃',
    story: 'Banks, apps and Wi-Fi go down across the city at once. Only a team from different diplomas can fix it.',
    hp: 58, deadline: 6, weak: [], resist: [],
    threats: [
      { kind: 'grow', amount: 8, text: 'Another service goes dark' },
      { kind: 'stun', text: 'Panic in the control room' },
      { kind: 'clock', text: 'The news is reporting it' },
      { kind: 'grow', amount: 8, text: 'Hackers try to take advantage' },
    ],
    realLife: 'Big incidents need everyone: network, cloud, security, data, software and finance people working as one team. That’s why CIP lets you try every path first.',
    heroes: [17, 16, 11, 6, 1, 21],
    curveball: { text: 'Hackers are using the chaos to break in!', right: 12, wrong: 21, why: 'Cybersecurity Engineers harden systems and shut the doors attackers try to use.' },
  },
];

export const BOSS_ID = 'city-outage';

export function missionById(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.id === id);
}

/**
 * More curveballs, so a mission doesn't ask the same question every time (drafts for the course
 * teams to check). Each battle picks one, never the one asked last time for that mission.
 */
const MORE_CURVEBALLS: Record<string, Curveball[]> = {
  'launch-crash': [
    { text: 'The fix has to be checked before the app goes live again!', right: 5, wrong: 15, why: 'Software QA Testers test every fix carefully before an app goes back to users.' },
    { text: 'Too many people are using the app at once!', right: 16, wrong: 4, why: 'Cloud Engineers add more server power when big crowds arrive.' },
  ],
  'bug-swarm': [
    { text: 'The same bug keeps coming back after every fix!', right: 5, wrong: 22, why: 'Software QA Testers write tests that catch a bug if it ever comes back.' },
    { text: 'The buggy code needs to be rewritten properly!', right: 1, wrong: 17, why: 'Software Engineers fix problems at the source and keep the code clean.' },
  ],
  'messy-sheet': [
    { text: 'The data arrives in a different format every day!', right: 9, wrong: 2, why: 'Data Engineers build pipelines that clean and organise data automatically.' },
    { text: 'Can we predict next month’s numbers?', right: 7, wrong: 18, why: 'Data Scientists build models that predict what might happen next.' },
  ],
  chatbot: [
    { text: 'The bot got worse after new data was added!', right: 8, wrong: 4, why: 'AI / ML Engineers retrain and test models so they stay accurate.' },
    { text: 'The bot is keeping private details it shouldn’t!', right: 15, wrong: 3, why: 'Cyber Risk Analysts check what could go wrong and recommend controls to protect people’s data.' },
  ],
  phishing: [
    { text: 'Stop these fake emails reaching anyone else!', right: 12, wrong: 6, why: 'Cybersecurity Engineers set up filters and defences that stop attacks getting in.' },
    { text: 'Which staff would fall for a fake email?', right: 13, wrong: 21, why: 'Penetration Testers run safe practice attacks to find weak spots before real attackers do.' },
  ],
  'night-login': [
    { text: 'Is the intruder still logged in right now?', right: 11, wrong: 25, why: 'Security Analysts watch systems live and respond the moment something looks wrong.' },
    { text: 'How did they get in? Find the weak spot!', right: 13, wrong: 6, why: 'Penetration Testers think like attackers to find weaknesses, so they can be fixed.' },
  ],
  'ticket-rush': [
    { text: 'An update must go live without stopping ticket sales!', right: 19, wrong: 14, why: 'DevOps Engineers release updates smoothly without taking the site down.' },
    { text: 'Next year the site must cope with any crowd!', right: 20, wrong: 24, why: 'Cloud Solutions Architects design systems that grow and stay reliable.' },
  ],
  'wifi-down': [
    { text: 'The server for the exam login has crashed!', right: 18, wrong: 10, why: 'Systems Administrators keep servers running and bring them back online.' },
    { text: 'The hall needs Wi-Fi for 500 students at once!', right: 17, wrong: 23, why: 'Network Engineers plan where Wi-Fi goes so everyone gets a good signal.' },
  ],
  'odd-payments': [
    { text: 'Customers were charged twice for one payment!', right: 22, wrong: 13, why: 'Digital Payments Engineers make sure each payment goes through once, safely.' },
    { text: 'We need a record of payments nobody can secretly change!', right: 25, wrong: 18, why: 'Blockchain Developers build shared records that can’t be quietly edited.' },
  ],
  'new-rules': [
    { text: 'The banking app needs a new check before money is sent!', right: 21, wrong: 7, why: 'FinTech Developers build new features, like safety checks, into banking apps.' },
    { text: 'Can the daily checks run by themselves?', right: 3, wrong: 14, why: 'Automation Engineers turn repeated tasks into workflows that run on their own.' },
  ],
  'city-outage': [
    { text: 'Hundreds of servers must restart in the right order!', right: 18, wrong: 6, why: 'Systems Administrators know how servers depend on each other and restart them safely.' },
    { text: 'Payments are failing all over the city!', right: 22, wrong: 2, why: 'Digital Payments Engineers keep payment systems running and fix them fast.' },
  ],
};

/** All of a mission's curveballs: its first one and the extra ones. */
export function curveballsOf(m: Mission): Curveball[] {
  return [m.curveball, ...(MORE_CURVEBALLS[m.id] ?? []), ...(CURVEBALLS_SET3[m.id] ?? [])];
}
