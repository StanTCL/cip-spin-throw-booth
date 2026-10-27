import { CIP, CAREER_INFO } from './pathwayContent';
import { Role, roleById, ROLES, TRACKS, TrackId } from './roles';

/**
 * The home unlock quiz: three questions about a career, made fresh each try from the card
 * content (what the job is, its skills, its diploma, and how CIP leads there).
 *   1. About the job: what it does, or its signature ability
 *   2. One of its career skills
 *   3. Its diploma, or how the Common ICT Programme works
 */

export interface Question {
  prompt: string;
  options: string[];
  answer: number; // index in options
  /** Shown after answering: the right answer in a sentence. */
  explain: string;
}

type Rand = () => number;

const pickOne = <T,>(list: T[], rand: Rand): T => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];

function shuffle<T>(list: T[], rand: Rand): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function sample<T>(list: T[], n: number, rand: Rand): T[] {
  return shuffle(list, rand).slice(0, n);
}

/** A question from a correct answer and wrong ones (deduplicated, shuffled). */
function make(prompt: string, right: string, wrong: string[], explain: string, rand: Rand): Question {
  const others = sample([...new Set(wrong.filter((w) => w !== right))], 3, rand);
  const options = shuffle([right, ...others], rand);
  return { prompt, options, answer: options.indexOf(right), explain };
}

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

function jobQuestion(r: Role, rand: Rand): Question {
  const others = ROLES.filter((x) => x.id !== r.id);
  const info = CAREER_INFO[r.id];
  // (Not "where could they work": many careers share banks and government, so it isn't fair.)
  const kind = pickOne(info ? ['does', 'does', 'ability'] : ['ability'], rand);
  if (kind === 'does' && info)
    return make(
      `Which career is this? “${info.day}”`,
      r.name,
      others.map((o) => o.name),
      `That's ${article(r.name)} ${r.name}.`,
      rand,
    );
  const ability = (x: Role) => x.ability.split(':')[0].trim();
  return make(
    `What is the signature ability on the ${r.name} card?`,
    ability(r),
    others.map(ability),
    `${ability(r)}: ${r.ability.split(':').slice(1).join(':').trim()}.`,
    rand,
  );
}

function skillQuestion(r: Role, rand: Rand): Question {
  const right = pickOne(r.skills, rand);
  const wrong = ROLES.filter((x) => x.track !== r.track)
    .flatMap((x) => x.skills)
    .filter((k) => !r.skills.includes(k));
  return make(`Which of these is a career skill of ${article(r.name)} ${r.name}?`, right, wrong, `${r.name} skills: ${r.skills.join(', ')}.`, rand);
}

function pathQuestion(r: Role, rand: Rand): Question {
  const track = TRACKS[r.track];
  if (rand() < 0.6) {
    const all = (Object.keys(TRACKS) as TrackId[]).map((t) => TRACKS[t].diploma);
    return make(`Which diploma would you take to become ${article(r.name)} ${r.name}?`, track.diploma, all, `${r.name} is a career from the ${track.diploma}.`, rand);
  }
  const cip = pickOne(
    [
      make(
        `In the ${CIP.name}, when do you choose your diploma?`,
        'After Semester 2',
        ['Before you start', 'After Year 3', 'You never choose'],
        'CIP students try a bit of everything first, then choose one of five diplomas after Semester 2.',
        rand,
      ),
      make(
        `How many School of Infocomm diplomas can you choose from after ${CIP.short}?`,
        '5',
        ['2', '3', '10'],
        `Five: Information Technology, Applied AI & Analytics, Cybersecurity & Digital Forensics, Enterprise Cloud Computing & Management, and Financial Technology. ${r.name} is in ${track.name}.`,
        rand,
      ),
      make(
        `What do you do in Year 1 of the ${CIP.name}?`,
        'Try programming, databases, networking, security and more',
        ['Only study maths', 'Pick one career and stay in it', 'Go straight to work'],
        CIP.tagline,
        rand,
      ),
    ],
    rand,
  );
  return cip;
}

/** Three fresh questions for unlocking career `roleId`. */
export function quizFor(roleId: number, rand: Rand = Math.random): Question[] {
  const r = roleById(roleId);
  return [jobQuestion(r, rand), skillQuestion(r, rand), pathQuestion(r, rand)];
}

/** All three right to unlock. */
export const PASS_MARK = 3;
