import { CONTACT_EMAIL } from '../data/site';

export const PRIVACY_UPDATED = 'December 16, 2026';

const EMAIL = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

function Elsewhere({ href, children }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}

/*
 * The privacy statement itself: plain headings, paragraphs and links, so the
 * privacy page can style it and Seo.jsx can give it, as it is, to readers
 * without JavaScript. Keep it true to what the site does - a new form, embed,
 * font service or analytics tool means a change here, and a new date.
 */
export default function PrivacyStatement({ headingLevel = 2 }) {
  const Heading = `h${headingLevel}`;

  return (
    <>
      <Heading>Who we are</Heading>
      <p>
        This website is run by Open Project @ Berkeley, a student group acting independently of the
        University of California. This statement covers this website only.
      </p>

      <Heading>What we don't do</Heading>
      <p>
        We don't use analytics, advertising or tracking cookies, and we don't sell or share your
        personal information.
      </p>

      <Heading>The contact form</Heading>
      <p>
        If you use the contact form, we receive your name, email address, subject and message. It's
        delivered to our club inbox ({EMAIL}) through{' '}
        <Elsewhere href="https://www.emailjs.com/legal/privacy-policy/">EmailJS</Elsewhere>. We use
        what you send only to reply to you, and we'll delete it if you ask.
      </p>

      <Heading>Services that load with the page</Heading>
      <p>
        A few services receive basic technical details, such as your IP address and browser, when
        this site loads:
      </p>
      <ul>
        <li>
          <Elsewhere href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
            GitHub Pages
          </Elsewhere>{' '}
          hosts the site and keeps server logs for security.
        </li>
        <li>
          <Elsewhere href="https://www.adobe.com/privacy/policies/adobe-fonts.html">Adobe Fonts</Elsewhere>{' '}
          serves our title typeface. It counts which fonts are used so type designers get paid, and
          sets no cookies.
        </li>
        <li>
          <Elsewhere href="https://developers.google.com/fonts/faq/privacy">Google Fonts</Elsewhere>{' '}
          serves one more typeface.
        </li>
      </ul>

      <Heading>Your browser</Heading>
      <p>
        If you switch lite mode on or off, your browser remembers that choice in session storage
        for the tab you're using. It's cleared when you close the tab and is never sent to us.
      </p>

      <Heading>Other sites</Heading>
      <p>
        Links to Open Portal, Instagram, LinkedIn and GitHub take you to sites with their own
        privacy practices.
      </p>

      <Heading>Questions</Heading>
      <p>
        Have a question, or want something you sent us deleted? Email {EMAIL}. If this statement
        changes, we'll update it here along with the date below.
      </p>
      <p>Last updated {PRIVACY_UPDATED}.</p>
    </>
  );
}
