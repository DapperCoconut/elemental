/**
 * A basic word filter for Hub chat and names. There is no server to moderate anyone, so this runs on both ends: on
 * what you send, and again on everything that arrives. Anyone can also be muted from their card.
 */

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '!': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '+': 't', '8': 'b', '9': 'g' };

/** Hidden wherever they turn up, even inside a longer word. */
const ANYWHERE = ['fuck', 'shit', 'cunt', 'nigger', 'nigga', 'faggot', 'bitch', 'whore', 'asshole', 'bastard', 'retard', 'porn', 'dickhead', 'jizz', 'tranny'];
/** Only as whole words: ordinary words contain them. */
const WHOLE = new Set(['ass', 'arse', 'dick', 'cock', 'cum', 'slut', 'fag', 'rape', 'rapist', 'tits', 'penis', 'vagina', 'piss', 'crap', 'sex', 'sexy', 'nude', 'nudes', 'kys', 'spic', 'kike', 'chink', 'coon', 'nazi', 'hoe', 'wank', 'stfu', 'wtf']);

/** A word as it reads, one letter per character of the original, so a match can be starred out in place. */
const plain = (s: string): string => [...s.toLowerCase()].map((ch) => LEET[ch] ?? ch).join('');

function hide(word: string): string {
  const p = plain(word), letters = p.replace(/[^a-z]/g, ''), once = letters.replace(/(.)\1+/g, '$1');
  const bad = WHOLE.has(letters) || WHOLE.has(once) || ANYWHERE.some((w) => letters.includes(w) || once.includes(w.replace(/(.)\1+/g, '$1')));
  return bad ? '*'.repeat(word.length) : word;
}

/** Control characters out, whitespace squeezed, bad words and anything that looks like a link or a phone number starred out. */
export function cleanText(s: string): string {
  const flat = s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
  const words = flat.split(' ').map(hide);
  // Spelled out with gaps: "f u c k".
  const singles = words.filter((w) => w.length === 1).map(plain).join('');
  const spaced = ANYWHERE.some((w) => singles.includes(w));
  return (spaced ? words.map((w) => (w.length === 1 ? '*' : w)) : words).join(' ')
    .replace(/\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|net|org|gg|io|co|tv|me|xyz|ru|app|dev)\b\S*/gi, '***')
    .replace(/\S+@\S+\.\S+/g, '***')
    .replace(/(?:\d[\s().-]?){7,}/g, '*** ');
}

export const CHAT_MAX = 90;
