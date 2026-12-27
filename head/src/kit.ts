// The field kit — a starting package over the base head (ADR-0011).
// It is not a mode of the engine and not a locked bundle. It is: a frame (a slightly different chrome),
// a row of primes (the field's first words), and tabs for a few suites — Feed, Board, Make — on top of the
// open field and the workshop that every room already has. Turning it off removes the frame; everything it made stays.
import { Suite } from "./suite.js";
import { feedSuite } from "./kit-feed.js";
import { boardSuite } from "./kit-board.js";
import { makeSuite } from "./kit-make.js";
import { bridgeSuite } from "./bridge-suite.js";
import { vibeMathSuite } from "./vibemath-suite.js";
import { studioSuite } from "./studio-suite.js";
import { coreMapSuite } from "./coremap-suite.js";

export const KIT = { id: "field", name: "field kit", blurb: "an open field with a feed, a board, and a place to make things" };
export const KIT_SUITES: Suite[] = [feedSuite, boardSuite, makeSuite, bridgeSuite, vibeMathSuite, studioSuite, coreMapSuite];

export interface Prime { id: string; label: string; group: string; lib?: string; note: string }
/** the primes: what the field is built from, as a row of buttons. Each one is an ordinary library unit placed on the field. */
export const PRIMES: Prime[] = [
  { id: "note", label: "note", group: "say", lib: "note", note: "a text you type — the simplest thing in a room" },
  { id: "number", label: "number", group: "say", lib: "number", note: "a number you type" },
  { id: "button", label: "button", group: "do", lib: "button", note: "a press; wire it to anything" },
  { id: "toggle", label: "toggle", group: "do", lib: "toggle", note: "on and off" },
  { id: "slider", label: "slider", group: "do", lib: "slider", note: "a number you slide" },
  { id: "script", label: "script", group: "make", note: "write a small unit directly: an empty pane with the author panel open (ports, body, run)" },
  { id: "page", label: "page", group: "fetch", note: "a url as a page — use the field to the right" },
  { id: "get", label: "get", group: "fetch", lib: "get", note: "fetch a url (config: {\"url\":\"…\",\"every\":300})" },
  { id: "json", label: "json", group: "shape", lib: "jparse", note: "text into a value" },
  { id: "where", label: "where", group: "shape", lib: "jget", note: "pick a field out of json by path" },
  { id: "counter", label: "counter", group: "widgets", lib: "counter", note: "a button and a running total, as one chip" },
  { id: "todo", label: "todo", group: "widgets", lib: "todo", note: "a list you add to" },
  { id: "stopwatch", label: "stopwatch", group: "widgets", lib: "stopwatch", note: "seconds since the room started" },
];
