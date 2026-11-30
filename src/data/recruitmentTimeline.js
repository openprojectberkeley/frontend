import { CURRENT_SEMESTER, PORTAL_URL } from "./site";

/*
 * When applications close. The recruitment timeline's "Application Due!"
 * entry and the foot of the home page both read this, so the
 * deadline is only ever written here.
 *
 *   date      the short date on the timeline card
 *   day       the long date, e.g. "Saturday, Sep 5th"
 *   time      the time of day it closes
 *   closesAt  the same moment as a timestamp, with its offset from UTC: what
 *             the home page counts down to, and past which it stops
 */
export const applicationDeadline = {
  date: "9/5",
  day: "Saturday, Sep 5th",
  time: "12:00 PM (noon)",
  closesAt: "2026-09-05T12:00:00-07:00",
};

/*
 * The three steps on the apply page, beside the timeline. `events` are the
 * ids of the timeline entries each one is done at, which the page draws a
 * line to from the step - keep them in step with recruitmentTimeline below.
 */
export const applySteps = [
  {
    title: "Book a coffee chat",
    text: "Schedule a coffee chat with a board member through Open Portal.",
    events: ["02"],
  },
  {
    title: "Attend an infosession",
    text: "Attend one of our two infosessions and enter the unique code a board member gives you in Open Portal.",
    events: ["04", "05"],
  },
  {
    title: "Rank projects & apply",
    text: "Rank the projects by interest and apply to the ones that excite you most.",
    events: ["06"],
  },
];

export const recruitmentTimeline = [
  {
    "id": "01",
    "date": "8/28",
    "subtitle": "Application Opens!",
    "information": [
      { "text": `Applications are now open for ${CURRENT_SEMESTER}!` }
    ]
  },
  {
    "id": "02",
    "date": "8/26 – 9/6",
    "subtitle": "Coffee Chats",
    "information": [
      { "text": "Schedule through " },
      { "text": "Open Portal", "href": PORTAL_URL },
      { "text": ". Coffee chats can be duo or individual, so bring a friend if you would like!" }
    ]
  },
  {
    "id": "03",
    "date": "8/28",
    "subtitle": "DataBytes",
    "information": [
      { "text": "Join us for DataBytes on " },
      { "text": "Friday, Aug 28th in Hearst Field Annex A1 @ 8PM", "highlight": true },
      { "text": "!" }
    ]
  },
  {
    "id": "04",
    "date": "8/31",
    "subtitle": "Infosession #1",
    "information": [
      { "text": "Our first infosession is on " },
      { "text": "Monday, Aug 31st in GPBB 100 @ 8PM", "highlight": true },
      { "text": "." }
    ]
  },
  {
    "id": "05",
    "date": "9/4",
    "subtitle": "Infosession #2",
    "information": [
      { "text": "Our second infosession is on " },
      { "text": "Friday, Sep 4th in VLSB 2040 @ 8PM", "highlight": true },
      { "text": "." }
    ]
  },
  {
    "id": "06",
    "date": applicationDeadline.date,
    "subtitle": "Application Due!",
    "information": [
      { "text": "Applications are due " },
      { "text": `@${applicationDeadline.time}`, "highlight": true },
      { "text": ` on ${applicationDeadline.day}.` }
    ]
  },
  {
    "id": "07",
    "date": "9/11",
    "subtitle": "Welcome Night",
    "information": [
      { "text": "Welcome Night is on " },
      { "text": "Friday, Sep 11th", "highlight": true },
      { "text": " (invite only)." }
    ]
  }
];
