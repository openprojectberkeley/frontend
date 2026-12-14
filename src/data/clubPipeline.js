/*
 * The about page's words, kept apart from its components so they are easy to
 * find and change: the intro, the club's structure (in the order a member
 * moves through it, each stage in one of the values' colours, with its
 * mascot), the project tracks, and what the club does together, each with a
 * photo from the community strip.
 *
 * Read by About, ClubPipeline and AboutSections.
 */
import star from '../images/star.png';
import triangle from '../images/triangle.png';
import square from '../images/square.png';
import bigLittle from '../images/community/thumb/big_little_3-4-26.webp';
import socialNight from '../images/community/thumb/squid_game_4-17-26.webp';
import midsems from '../images/community/thumb/midsems_fa26_10-15-26.webp';
import midsemsGroup from '../images/community/thumb/midsems_fa26_10-15-26_1.webp';
import speakerPanel from '../images/community/thumb/ibm_speaker_panel_10-20-26.webp';
import banquet from '../images/community/thumb/banquet_5-5-26_3.webp';

export const INTRO =
  "Open Project was founded at UC Berkeley in Spring 2023 by students who felt that building real things in tech shouldn't depend on clearing a gatekeeping application. We set out to make an open space where anyone curious about tech can learn the fundamentals, join a team working on something they care about, and grow into the industry alongside friends. Everything we run serves that same goal: an open community for creators working on the projects most meaningful to them.";

/*
 * Phrases of the intro marked as it types in - see About: the two squiggled
 * under, and the mission it ends on highlighted. Found by their words.
 */
export const INTRO_MARKS = [
  { text: 'open space', kind: 'squiggle' },
  { text: 'fundamentals', kind: 'squiggle' },
  {
    text: 'an open community for creators working on the projects most meaningful to them',
    kind: 'highlight',
  },
];

export const clubPipeline = [
  {
    key: 'education',
    title: 'Education',
    colour: '#F9C12C',
    image: star,
    body:
      'Learn the fundamentals of web development and data science in guided workshops, no experience needed.',
  },
  {
    key: 'projects',
    title: 'Projects',
    colour: '#4DB6AC',
    image: triangle,
    body:
      'Build in teams of 5–10 on passion and client projects, matched to what you care about most.',
    link: { label: 'Browse Projects', to: '/projects' },
  },
  {
    key: 'professional',
    title: 'Professional Development',
    colour: '#AB8FF3',
    image: square,
    body: 'Turn that work into a career through mentorship, networking, and industry prep.',
  },
];

/* Kept short on purpose: the tracks are still being worked out. */
export const projectTracks = [
  {
    key: 'clients',
    title: 'Industry Track',
    glyph: 'gear',
    glyphLabel: 'A turning gear',
    body: 'Build for real organisations and open-source communities outside Berkeley.',
  },
  {
    key: 'startup',
    title: 'Startup Track',
    glyph: 'bulb',
    glyphLabel: 'A turning lightbulb',
    body: 'Work alongside early-stage founders to take an idea toward a first product.',
  },
  {
    key: 'research',
    title: 'Research Track',
    glyph: 'book',
    glyphLabel: 'A turning book with a pencil on it',
    body: 'Support faculty and student research with engineering and data work.',
  },
];

export const socials = [
  {
    key: 'big-little',
    title: 'Big-Little Program',
    image: bigLittle,
    alt: 'Two bigs posing over their littles at the Spring 2026 big/little reveal',
    body: 'Every new member is paired with a big: a friend and mentor who has been around the club.',
  },
  {
    key: 'weekly',
    title: 'Weekly Socials',
    image: socialNight,
    alt: 'Members at the Spring 2026 squid game social',
    body: 'Something every week, from team hangouts to club-wide nights out.',
  },
];

export const events = [
  {
    key: 'midsems',
    title: 'Mid-Semester Presentations',
    image: midsems,
    alt: 'A team presenting its project at Fall 2026 midsems',
    body: 'Teams show where their projects are halfway through the semester.',
  },
  {
    key: 'finals',
    title: 'Final Presentations',
    /* Stand-in until there is a photo from finals: the club at midsems. */
    image: midsemsGroup,
    alt: 'The whole club in a lecture hall after presentations',
    body: 'Every team presents what it built to the whole club and guests.',
  },
  {
    key: 'panels',
    title: 'Speaker Panels',
    image: speakerPanel,
    alt: 'A speaker from IBM presenting its partner ecosystem to the club',
    body: 'Engineers, founders, and alumni talk about their paths through tech.',
  },
  {
    key: 'banquet',
    title: 'Banquet',
    image: banquet,
    alt: 'Members gathered for a group photo in the restaurant at the Spring 2026 banquet',
    body: 'We close out every semester together over dinner, celebrating what every team built.',
  },
];
