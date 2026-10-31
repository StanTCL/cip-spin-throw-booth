import type { Curveball } from './missions';

/**
 * Curveball questions, set 3: seven more per mission (10 in all with the first three), so the
 * Endless shift goes 100 problems before any question repeats. DRAFTS for the course teams to
 * check: the question, the right career, a believable wrong one (another diploma) and the "why".
 * Careers: 1 Software Engineer, 2 Web & Mobile Developer, 3 Automation Engineer, 4 IT Project
 * Manager, 5 Software QA Tester, 6 Data Analyst, 7 Data Scientist, 8 AI / ML Engineer, 9 Data
 * Engineer, 10 Generative AI Developer, 11 Security Analyst, 12 Cybersecurity Engineer,
 * 13 Penetration Tester, 14 Digital Forensics Investigator, 15 Cyber Risk Analyst, 16 Cloud
 * Engineer, 17 Network Engineer, 18 Systems Administrator, 19 DevOps Engineer, 20 Cloud Solutions
 * Architect, 21 FinTech Developer, 22 Digital Payments Engineer, 23 RegTech Analyst, 24 AML Data
 * Analyst, 25 Blockchain Developer.
 */
const q = (text: string, right: number, wrong: number, why: string): Curveball => ({ text, right, wrong, why });

export const CURVEBALLS_SET3: Record<string, Curveball[]> = {
  'launch-crash': [
    q('The login page breaks on some browsers!', 2, 9, 'Web & Mobile Developers make pages work the same in every browser.'),
    q('Nobody knows which crash to fix first!', 4, 24, 'IT Project Managers decide what matters most and keep the team on track.'),
    q('The servers behind the app are overloaded!', 18, 6, 'Systems Administrators watch the servers and keep them running smoothly.'),
    q('New sign-ups aren’t saving to the database!', 9, 15, 'Data Engineers build and fix the systems that store and move data.'),
    q('Hackers are attacking the brand-new app!', 11, 7, 'Security Analysts spot attacks early and respond to stop them.'),
    q('Users are leaving angry reviews: what do they say?', 6, 13, 'Data Analysts sort through feedback to find what upsets users most.'),
    q('Release the fix to everyone without switching the app off!', 19, 14, 'DevOps Engineers release updates smoothly, with no downtime.'),
  ],
  'bug-swarm': [
    q('The same checks are typed in by hand every day!', 3, 11, 'Automation Engineers turn boring, repeated work into automatic workflows.'),
    q('A bug only happens on iPhones!', 2, 24, 'Web & Mobile Developers know how apps behave on different phones.'),
    q('Which kind of bug keeps coming up the most?', 6, 22, 'Data Analysts look at the bug reports to find patterns.'),
    q('A bug is showing users’ passwords!', 12, 7, 'Cybersecurity Engineers fix weaknesses that put people’s data at risk.'),
    q('Every fix seems to break the live app!', 19, 25, 'DevOps Engineers set up automatic checks before anything goes live.'),
    q('Make sure the fix didn’t break anything else!', 5, 20, 'Software QA Testers re-test the whole app after every change.'),
    q('The release has to move to a new date!', 4, 10, 'IT Project Managers re-plan the work and tell everyone the new date.'),
  ],
  'messy-sheet': [
    q('Thousands of rows have spelling mistakes!', 6, 17, 'Data Analysts clean data so the numbers can be trusted.'),
    q('Can a computer sort the photos into groups?', 8, 22, 'AI / ML Engineers train models that recognise what’s in pictures.'),
    q('The spreadsheet has customers’ private details!', 15, 2, 'Cyber Risk Analysts check the risks and set rules to protect personal data.'),
    q('Ask the data questions in plain English!', 10, 18, 'Generative AI Developers build AI tools that answer questions in everyday words.'),
    q('Copy the numbers into the report every morning, automatically!', 3, 13, 'Automation Engineers build bots that do routine tasks on their own.'),
    q('Move the spreadsheet into a proper database!', 9, 21, 'Data Engineers design databases that hold lots of data safely.'),
    q('Which product will sell best next season?', 7, 12, 'Data Scientists use past data to predict what happens next.'),
  ],
  chatbot: [
    q('The bot can’t understand Singlish!', 8, 17, 'AI / ML Engineers train models with new examples so they understand more.'),
    q('The bot needs to go on the school website!', 2, 24, 'Web & Mobile Developers add new features to websites and apps.'),
    q('Which questions do people ask the bot the most?', 6, 12, 'Data Analysts study the chat logs to find the most common questions.'),
    q('Can people trick the bot into misbehaving? Test it!', 13, 21, 'Penetration Testers try to trick systems safely, so weaknesses get fixed.'),
    q('The bot gets slow when everyone uses it!', 16, 4, 'Cloud Engineers add more computing power when demand goes up.'),
    q('The bot needs fresh data from the school’s systems!', 9, 5, 'Data Engineers connect systems so up-to-date data flows into the bot.'),
    q('Does the bot really help students? Run a test!', 7, 18, 'Data Scientists design experiments to measure what works.'),
  ],
  phishing: [
    q('Find out where the fake emails came from!', 14, 3, 'Digital Forensics Investigators trace digital clues back to their source.'),
    q('How much damage could this attack do to us?', 15, 2, 'Cyber Risk Analysts work out how big a risk is and what to do about it.'),
    q('Spot fake emails automatically from their patterns!', 8, 22, 'AI / ML Engineers train models that learn what fake emails look like.'),
    q('A fake page is copying our login page!', 11, 9, 'Security Analysts find fake sites and act to warn users and shut them down.'),
    q('The email server needs safer settings!', 18, 6, 'Systems Administrators configure servers so they are secure.'),
    q('Someone’s account sent money to the scammers!', 24, 1, 'AML Data Analysts follow where suspicious money goes.'),
    q('Check our own login page for weak spots!', 13, 10, 'Penetration Testers test logins the way attackers would, but safely.'),
  ],
  'night-login': [
    q('Block logins from unknown places right now!', 12, 7, 'Cybersecurity Engineers set up defences that keep intruders out.'),
    q('Check the security alerts for clues!', 11, 21, 'Security Analysts watch alerts and logs to understand an attack.'),
    q('The login came in through the office Wi-Fi!', 17, 6, 'Network Engineers check and secure the network the intruder used.'),
    q('What rules would stop this happening again?', 15, 2, 'Cyber Risk Analysts recommend rules and controls to reduce risk.'),
    q('Spot strange logins automatically in future!', 8, 19, 'AI / ML Engineers build models that flag unusual behaviour.'),
    q('Did they change any files on the server?', 14, 23, 'Digital Forensics Investigators examine systems to find what was changed.'),
    q('Reset the passwords and remove the intruder’s account!', 18, 25, 'Systems Administrators manage user accounts and access.'),
  ],
  'ticket-rush': [
    q('The payment page keeps timing out!', 22, 7, 'Digital Payments Engineers keep payments fast and reliable under pressure.'),
    q('Bots are buying up all the tickets!', 12, 6, 'Cybersecurity Engineers add protections that block bots.'),
    q('The network can’t handle all the traffic!', 17, 10, 'Network Engineers make sure the network can carry heavy traffic.'),
    q('How many fans will rush in? Predict it!', 7, 18, 'Data Scientists forecast demand from past ticket sales.'),
    q('Fans’ phones show a broken ticket page!', 2, 15, 'Web & Mobile Developers fix pages so they work on every phone.'),
    q('The cloud bill is getting far too big!', 20, 13, 'Cloud Solutions Architects design systems that cost less to run.'),
    q('Are people reselling fake tickets?', 24, 3, 'AML Data Analysts spot unusual money patterns that point to fraud.'),
  ],
  'wifi-down': [
    q('Someone plugged a strange device into the network!', 11, 9, 'Security Analysts investigate unknown devices that could be a threat.'),
    q('The school’s files must stay safe in the cloud!', 16, 5, 'Cloud Engineers set up cloud storage that is safe and reliable.'),
    q('Which classroom has the worst signal? Check the data!', 6, 21, 'Data Analysts turn signal readings into a clear picture of the problem.'),
    q('The classroom computers need updates tonight!', 18, 10, 'Systems Administrators plan and run updates on the school’s computers.'),
    q('Students’ own devices must connect safely!', 12, 4, 'Cybersecurity Engineers set up safe ways for devices to join the network.'),
    q('Plan a backup connection in case it fails again!', 20, 14, 'Cloud Solutions Architects design systems with a backup ready to take over.'),
    q('Set up Wi-Fi in every classroom automatically!', 19, 24, 'DevOps Engineers write scripts that set up many devices at once.'),
  ],
  'odd-payments': [
    q('The payment app needs a “Report fraud” button!', 21, 17, 'FinTech Developers build new features into banking and payment apps.'),
    q('Flag fraud the moment it happens!', 8, 4, 'AI / ML Engineers build models that spot fraud in real time.'),
    q('Prove which account the stolen money went to!', 14, 2, 'Digital Forensics Investigators collect evidence that can be trusted.'),
    q('Does the bank follow the anti-fraud rules?', 23, 16, 'RegTech Analysts check that systems follow financial rules.'),
    q('Hackers broke into the payment system!', 11, 9, 'Security Analysts respond fast to stop an attack spreading.'),
    q('Show the managers a chart of the odd payments!', 6, 19, 'Data Analysts present data so managers can decide quickly.'),
    q('Payment details must be scrambled so no one can read them!', 22, 5, 'Digital Payments Engineers use encryption to keep payments private.'),
  ],
  'new-rules': [
    q('Check every new customer’s ID automatically!', 23, 17, 'RegTech Analysts use technology to run identity checks the rules ask for.'),
    q('Keep a record of every check that can’t be changed!', 25, 6, 'Blockchain Developers build records that can’t be secretly edited.'),
    q('Plan the work so we finish before the deadline!', 4, 11, 'IT Project Managers plan the work and track progress to the deadline.'),
    q('Which old records break the new rules?', 6, 18, 'Data Analysts search the data to find records that need fixing.'),
    q('Customer data must be stored in Singapore!', 20, 13, 'Cloud Solutions Architects choose where data is kept in the cloud.'),
    q('How risky is it if we miss the deadline?', 15, 2, 'Cyber Risk Analysts weigh up risks so leaders can decide.'),
    q('Big payments need an extra check!', 22, 8, 'Digital Payments Engineers add checks into the payment flow.'),
  ],
  'city-outage': [
    q('The city’s main network link has been cut!', 17, 23, 'Network Engineers reroute traffic and repair network links.'),
    q('Move the apps to a backup cloud, now!', 16, 7, 'Cloud Engineers switch apps to backup cloud servers.'),
    q('Who fixes what first? Coordinate all the teams!', 4, 25, 'IT Project Managers coordinate many teams during a crisis.'),
    q('Which areas are worst hit? Map the data!', 6, 18, 'Data Analysts turn data into maps and charts that guide decisions.'),
    q('Scammers are sending fake “outage refund” messages!', 11, 9, 'Security Analysts warn people and act against scams.'),
    q('Find out exactly what caused the outage!', 14, 2, 'Digital Forensics Investigators piece together what really happened.'),
    q('Send the emergency fix to every server at once!', 19, 21, 'DevOps Engineers roll out fixes quickly and safely everywhere.'),
  ],
};
