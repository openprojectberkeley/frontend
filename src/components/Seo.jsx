import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { isSnapshot } from './isSnapshot';
import { board, projectLeads, profileNamed, profilePath } from '../data/boardMembers';
import { faqList } from '../data/faqList';
import { applicationDeadline, applySteps, recruitmentTimeline } from '../data/recruitmentTimeline';
import {
  allProjects,
  logosFirst,
  projectsBySemester,
  sectionInfo,
  sectionOrder,
} from '../data/projectsData';
import { INTRO, clubPipeline, projectTracks } from '../data/clubPipeline';
import { MISSION } from '../data/aboutValues';
import PrivacyStatement from './PrivacyStatement';
import {
  CONTACT_EMAIL,
  CURRENT_SEMESTER,
  NEXT_SEMESTER,
  PORTAL_URL,
  socials,
} from '../data/site';

/*
 * What a crawler, an AI tool or a reader without JavaScript gets of each page.
 *
 * Two things, per route:
 *
 *  - The head: the tab title, description, canonical link, og tags and the
 *    page's structured data. Set on every visit, so the tab title follows the
 *    reader around the site too; react-snap keeps what it is at snapshot time.
 *
 *  - A plain summary of the page: headings, paragraphs and links, no styling.
 *    Rendered only while react-snap takes its snapshot, hidden, and then lifted
 *    out of #root into the page's <noscript> by scripts/static-html.js - so a
 *    reader with JavaScript never has it in their page at all, and the hydrated
 *    tree is the one it always was. The build fails if a page lacks one.
 *
 * The copy below is the one place to edit what those readers are told. Most of
 * it is read off the same data the pages show, so it follows them each
 * semester; the sentences around the data are written here.
 */

export const SITE_URL = 'https://openprojectberkeley.com';
const SITE_NAME = 'Open Project @ Berkeley';

const ACCEPTANCE = '100% acceptance rate';
const MEMBERS = '250+ members';
const pastSemesterCount = Object.keys(projectsBySemester).length;
const projectCount = allProjects.length;

const applicationsOpen = () => Date.now() < Date.parse(applicationDeadline.closesAt);

const currentSections = () => sectionOrder
  .map((key) => ({
    key,
    ...sectionInfo[key],
    projects: logosFirst(projectsBySemester[CURRENT_SEMESTER][key] || []),
  }))
  .filter(({ projects }) => projects.length > 0);

const paragraphs = (text) => text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);

const faqJsonLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqList.map(([question, answer]) => ({
    '@type': 'Question',
    name: question,
    acceptedAnswer: { '@type': 'Answer', text: paragraphs(answer).join('\n\n') },
  })),
});

/* ---------- The pages ---------- */

function SiteLinks() {
  return (
    <nav aria-label="Site">
      <ul>
        <li><a href="/">Home</a></li>
        <li><a href="/about">About Open Project</a></li>
        <li><a href="/projects">{CURRENT_SEMESTER} projects</a></li>
        <li><a href="/board">Board and project managers</a></li>
        <li><a href="/apply">How to apply, timeline and FAQs</a></li>
        <li><a href="/contact">Contact</a></li>
        <li><a href="/privacy">Privacy statement</a></li>
        <li><a href={PORTAL_URL}>Open Portal (coffee chats and applications)</a></li>
      </ul>
    </nav>
  );
}

function ApplyState() {
  return applicationsOpen() ? (
    <p>
      Applications for {CURRENT_SEMESTER} are open until {applicationDeadline.day} at {applicationDeadline.time}.
      Apply through <a href={PORTAL_URL}>Open Portal</a>.
    </p>
  ) : (
    <p>
      Applications for {CURRENT_SEMESTER} are closed. Recruitment for {NEXT_SEMESTER} opens at the start of next
      semester; the <a href="/apply">apply page</a> has the timeline.
    </p>
  );
}

function HomeSummary() {
  return (
    <>
      <h1>Open Project: UC Berkeley's largest tech club</h1>
      <p>
        Open Project is a student tech club at UC Berkeley with {MEMBERS} and a {ACCEPTANCE}: there is no
        gatekeeping application, and no experience is needed to join. Our motto is "Experience for all."
      </p>
      <p>{MISSION}</p>
      <h2>Why join</h2>
      <ul>
        <li>{ACCEPTANCE}: building real things in tech shouldn't depend on clearing a gatekeeping application.</li>
        <li>
          Beginner friendly: OP Launch projects and guided workshops teach the fundamentals of web development
          and data science, no experience needed.
        </li>
        <li>
          Real projects: build in teams of 5–10 on passion and client projects, matched to what you rank highest.
          {` ${projectCount} projects across ${pastSemesterCount} semesters since Spring 2023.`}
        </li>
        <li>OP Studio: client projects for returning members, working with experienced developers and PMs.</li>
        <li>Professional development: mentorship, networking and industry prep.</li>
        <li>Community: a big-little mentorship program and socials every week.</li>
      </ul>
      <h2>How to join</h2>
      <ApplyState />
      <ol>
        {applySteps.map(({ title, text }) => <li key={title}><strong>{title}.</strong> {text}</li>)}
      </ol>
      <SiteLinks />
    </>
  );
}

function AboutSummary() {
  return (
    <>
      <h1>About Open Project</h1>
      <p>{INTRO}</p>
      <h2>What we do</h2>
      <ul>
        {clubPipeline.map(({ key, title, body }) => <li key={key}><strong>{title}:</strong> {body}</li>)}
      </ul>
      <h2>Project tracks</h2>
      <ul>
        {projectTracks.map(({ key, title, body }) => <li key={key}><strong>{title}:</strong> {body}</li>)}
      </ul>
      <h2>Community</h2>
      <p>
        Every new member is paired with a big, a friend and mentor who has been around the club, and there is
        something social every week, from team hangouts to club-wide nights out.
      </p>
      <p>Open Project has {MEMBERS} and a {ACCEPTANCE}.</p>
      <SiteLinks />
    </>
  );
}

function ApplySummary() {
  return (
    <>
      <h1>Apply to Open Project ({CURRENT_SEMESTER})</h1>
      <ApplyState />
      <p>
        Open Project has a {ACCEPTANCE} and no gatekeeping application. Beginners are welcome: OP Launch projects
        and our workshops start from the fundamentals.
      </p>
      <h2>Three steps to apply</h2>
      <ol>
        {applySteps.map(({ title, text }) => <li key={title}><strong>{title}.</strong> {text}</li>)}
      </ol>
      <h2>{CURRENT_SEMESTER} recruitment timeline</h2>
      <ul>
        {recruitmentTimeline.map(({ id, date, subtitle, information }) => (
          <li key={id}>
            <strong>{date}, {subtitle}:</strong>{' '}
            {information.map(({ text, href }, i) => (href ? <a key={i} href={href}>{text}</a> : text))}
          </li>
        ))}
      </ul>
      <h2>Frequently asked questions</h2>
      {faqList.map(([question, answer]) => (
        <section key={question}>
          <h3>{question}</h3>
          {paragraphs(answer).map((part, i) => <p key={i}>{part}</p>)}
        </section>
      ))}
      <SiteLinks />
    </>
  );
}

function ProjectsSummary() {
  return (
    <>
      <h1>Open Project {CURRENT_SEMESTER} projects</h1>
      <p>
        Members rank the projects they are most interested in and are matched to one. Each project is a team of
        5–10 led by project managers. {projectCount} projects across {pastSemesterCount} semesters since Spring 2023.
      </p>
      {currentSections().map(({ key, title, description, projects }) => (
        <section key={key}>
          <h2>{title}</h2>
          <p>{description}</p>
          <ul>
            {projects.map(({ name, tagline, clientName, difficulty, tags = [], pms = [] }) => (
              <li key={name}>
                <strong>{name}</strong>
                {clientName ? ` (client: ${clientName})` : ''}
                {tagline ? `: ${tagline}.` : ''}
                {difficulty ? ` Difficulty: ${difficulty}.` : ''}
                {tags.length ? ` Topics: ${tags.join(', ')}.` : ''}
                {pms.length ? ` Project managers: ${pms.join(', ')}.` : ''}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <SiteLinks />
    </>
  );
}

function BoardSummary() {
  return (
    <>
      <h1>Open Project board, {CURRENT_SEMESTER}</h1>
      <h2>Executive team</h2>
      <ul>
        {board.map(({ name, title }) => (
          <li key={name}><a href={profilePath(name)}>{name}</a>, {title}</li>
        ))}
      </ul>
      <h2>Project managers</h2>
      <ul>
        {projectLeads.map(({ name, project }) => (
          <li key={name}><a href={profilePath(name)}>{name}</a>, {project}</li>
        ))}
      </ul>
      <SiteLinks />
    </>
  );
}

const describeMember = ({ name, title, year, major }) =>
  [title ? `${name}, ${title} at Open Project` : `${name} at Open Project`, [year, major].filter(Boolean).join(', ')]
    .filter(Boolean)
    .join('. ');

function MemberSummary({ member }) {
  const { name, link, currentProjects = [], pastProjects = [] } = member;

  return (
    <>
      <h1>{name}</h1>
      <p>{describeMember(member)}.</p>
      {link ? <p><a href={link}>{name} on LinkedIn</a></p> : null}
      {currentProjects.length > 0 && (
        <>
          <h2>Current projects ({CURRENT_SEMESTER})</h2>
          <ul>
            {currentProjects.map(({ project }) => (
              <li key={project.name}>{project.name}{project.tagline ? `: ${project.tagline}` : ''}</li>
            ))}
          </ul>
        </>
      )}
      {pastProjects.length > 0 && (
        <>
          <h2>Past projects</h2>
          <ul>
            {pastProjects.map(({ project, semester }) => (
              <li key={`${semester}-${project.name}`}>
                {project.name} ({semester}){project.tagline ? `: ${project.tagline}` : ''}
              </li>
            ))}
          </ul>
        </>
      )}
      <p><a href="/board">The rest of the board</a></p>
      <SiteLinks />
    </>
  );
}

function ContactSummary() {
  return (
    <>
      <h1>Contact Open Project</h1>
      <p>
        Questions, concerns or just want to say hello? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{' '}
        or use the contact form on this page.
      </p>
      <ul>
        {socials.map(({ name, href, handle }) => <li key={name}>{name}: <a href={href}>{handle}</a></li>)}
      </ul>
      <SiteLinks />
    </>
  );
}

function PrivacySummary() {
  return (
    <>
      <h1>Privacy statement</h1>
      <PrivacyStatement />
      <SiteLinks />
    </>
  );
}

/* ---------- Which page is which ---------- */

const normalize = (path) => (path.length > 1 ? path.replace(/\/+$/, '') : path);

const DEFAULT_DESCRIPTION =
  `UC Berkeley's largest tech club: ${MEMBERS}, a ${ACCEPTANCE}, beginner-friendly workshops and team projects for passion and industry clients.`;

function pageFor(pathname) {
  const path = normalize(pathname);

  switch (path) {
    case '/':
      return {
        title: `${SITE_NAME} | UC Berkeley's largest tech club`,
        description: DEFAULT_DESCRIPTION,
        Summary: HomeSummary,
      };
    case '/about':
      return {
        title: `About | ${SITE_NAME}`,
        description: `Founded at UC Berkeley in Spring 2023, Open Project is an open tech club: workshops, team projects and professional development, with a ${ACCEPTANCE}.`,
        Summary: AboutSummary,
      };
    case '/apply':
      return {
        title: `Apply | ${SITE_NAME}`,
        description: `How to join Open Project at UC Berkeley: three steps, a ${ACCEPTANCE} and no experience needed. ${CURRENT_SEMESTER} recruitment timeline and FAQs.`,
        Summary: ApplySummary,
        jsonLd: faqJsonLd(),
      };
    case '/projects':
      return {
        title: `${CURRENT_SEMESTER} Projects | ${SITE_NAME}`,
        description: `Open Project's ${CURRENT_SEMESTER} projects at UC Berkeley: beginner OP Launch projects and client work in OP Studio, built by student teams.`,
        Summary: ProjectsSummary,
      };
    case '/board':
      return {
        title: `Board | ${SITE_NAME}`,
        description: `Meet Open Project's ${CURRENT_SEMESTER} executive team and project managers at UC Berkeley.`,
        Summary: BoardSummary,
      };
    case '/contact':
      return {
        title: `Contact | ${SITE_NAME}`,
        description: `Get in touch with Open Project, UC Berkeley's largest tech club, at ${CONTACT_EMAIL}.`,
        Summary: ContactSummary,
      };
    case '/privacy':
      return {
        title: `Privacy | ${SITE_NAME}`,
        description: "What Open Project's website collects, and what it doesn't: no analytics, advertising or tracking cookies.",
        Summary: PrivacySummary,
      };
    default:
      break;
  }

  const member = path.startsWith('/board/') ? profileNamed(path.slice('/board/'.length)) : null;

  if (member) {
    return {
      title: `${member.name}${member.title ? `, ${member.title}` : ''} | ${SITE_NAME}`,
      description: `${describeMember(member)}.`,
      Summary: () => <MemberSummary member={member} />,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: member.name,
        ...(member.title ? { jobTitle: member.title } : {}),
        ...(member.link ? { sameAs: [member.link] } : {}),
        memberOf: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      },
    };
  }

  return { title: `404: Page not found | ${SITE_NAME}`, description: DEFAULT_DESCRIPTION, notFound: true };
}

/* ---------- The head ---------- */

function headTag(selector, create) {
  let element = document.head.querySelector(selector);

  if (!element) {
    element = create();
    document.head.appendChild(element);
  }

  return element;
}

function setMeta(attribute, key, content) {
  headTag(`meta[${attribute}="${key}"]`, () => {
    const meta = document.createElement('meta');
    meta.setAttribute(attribute, key);
    return meta;
  }).setAttribute('content', content);
}

function setHead({ title, description, jsonLd, notFound }, path) {
  // With the trailing slash: each page is a folder on GitHub Pages, which
  // redirects /about to /about/.
  const url = `${SITE_URL}${path === '/' ? '/' : `${path}/`}`;

  document.title = title;
  setMeta('name', 'description', description);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', url);

  headTag('link[rel="canonical"]', () => {
    const link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    return link;
  }).setAttribute('href', url);

  const robots = document.head.querySelector('meta[name="robots"]');
  if (notFound) setMeta('name', 'robots', 'noindex');
  else if (robots) robots.remove();

  const existing = document.getElementById('page-jsonld');
  if (existing) existing.remove();

  if (jsonLd) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'page-jsonld';
    // Kept from closing its own tag, whatever the data says.
    script.textContent = JSON.stringify(jsonLd).replace(/</g, '\\u003c');
    document.head.appendChild(script);
  }
}

export default function Seo() {
  const { pathname } = useLocation();
  const path = normalize(pathname);
  const page = pageFor(path);

  useEffect(() => {
    setHead(page, path);
    // `page` is worked out from `path` alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  if (!isSnapshot || !page.Summary) return null;

  const { Summary } = page;

  return (
    <article hidden data-static-summary={path}>
      <Summary />
    </article>
  );
}
