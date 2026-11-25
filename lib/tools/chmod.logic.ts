/**
 * chmod calculator — Unix permissions as checkboxes, octal and symbolic text.
 */

export type PermClass = "owner" | "group" | "others";

export interface Perms {
  owner: { r: boolean; w: boolean; x: boolean };
  group: { r: boolean; w: boolean; x: boolean };
  others: { r: boolean; w: boolean; x: boolean };
  setuid: boolean;
  setgid: boolean;
  sticky: boolean;
}

export function emptyPerms(): Perms {
  return {
    owner: { r: false, w: false, x: false },
    group: { r: false, w: false, x: false },
    others: { r: false, w: false, x: false },
    setuid: false,
    setgid: false,
    sticky: false,
  };
}

const digit = (p: { r: boolean; w: boolean; x: boolean }) => (p.r ? 4 : 0) + (p.w ? 2 : 0) + (p.x ? 1 : 0);

/** 3 digits, or 4 when setuid / setgid / sticky is set. */
export function permsToOctal(p: Perms): string {
  const special = (p.setuid ? 4 : 0) + (p.setgid ? 2 : 0) + (p.sticky ? 1 : 0);
  const core = `${digit(p.owner)}${digit(p.group)}${digit(p.others)}`;
  return special ? `${special}${core}` : core;
}

function fromDigit(d: number) {
  return { r: (d & 4) !== 0, w: (d & 2) !== 0, x: (d & 1) !== 0 };
}

export function octalToPerms(octal: string): Perms {
  const text = octal.trim();
  if (!/^[0-7]{3,4}$/.test(text)) throw new Error("Use three or four octal digits (0-7), for example 755 or 4755.");
  const padded = text.padStart(4, "0");
  const special = Number(padded[0]);
  return {
    owner: fromDigit(Number(padded[1])),
    group: fromDigit(Number(padded[2])),
    others: fromDigit(Number(padded[3])),
    setuid: (special & 4) !== 0,
    setgid: (special & 2) !== 0,
    sticky: (special & 1) !== 0,
  };
}

/** "rwxr-xr-x", with s/S and t/T for the special bits like ls -l. */
export function permsToSymbolic(p: Perms): string {
  const triplet = (c: { r: boolean; w: boolean; x: boolean }, special: boolean, sCh: string) => {
    const r = c.r ? "r" : "-";
    const w = c.w ? "w" : "-";
    let x = c.x ? "x" : "-";
    if (special) x = c.x ? sCh : sCh.toUpperCase();
    return r + w + x;
  };
  return (
    triplet(p.owner, p.setuid, "s") +
    triplet(p.group, p.setgid, "s") +
    triplet(p.others, p.sticky, "t")
  );
}

/** Parses a 9-character ls-style string such as "rwxr-xr-x" or "rwsr-xr-t". */
export function symbolicToPerms(text: string): Perms {
  let s = text.trim();
  // ls -l prints a leading file-type character ("-rwxr-xr-x", "drwxr-xr-x").
  if (s.length === 10 && "-dlbcps".includes(s[0])) s = s.slice(1);
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(s)) {
    throw new Error("Use nine characters such as rwxr-xr-x (r, w, x, -, and s/S/t/T for the special bits).");
  }
  const cls = (chunk: string) => ({ r: chunk[0] === "r", w: chunk[1] === "w", x: "xst".includes(chunk[2]) });
  return {
    owner: cls(s.slice(0, 3)),
    group: cls(s.slice(3, 6)),
    others: cls(s.slice(6, 9)),
    setuid: s[2] === "s" || s[2] === "S",
    setgid: s[5] === "s" || s[5] === "S",
    sticky: s[8] === "t" || s[8] === "T",
  };
}

const WORDS = ["no access", "execute only", "write only", "write + execute", "read only", "read + execute", "read + write", "read + write + execute"];

export function describePerms(p: Perms): string[] {
  const lines = [
    `Owner: ${WORDS[digit(p.owner)]}`,
    `Group: ${WORDS[digit(p.group)]}`,
    `Others: ${WORDS[digit(p.others)]}`,
  ];
  if (p.setuid) lines.push("Setuid: the file runs with its owner's privileges");
  if (p.setgid) lines.push("Setgid: runs with the group's privileges (on a directory, new files inherit the group)");
  if (p.sticky) lines.push("Sticky bit: in a directory, only a file's owner can delete or rename it");
  return lines;
}

/** Security notes worth showing next to a result. */
export function permWarnings(p: Perms): string[] {
  const out: string[] = [];
  if (p.others.w) out.push("Others can write to this file — avoid this on anything that is not a throwaway.");
  if (p.setuid && (p.owner.x || p.group.x || p.others.x)) out.push("Setuid is set: such programs run as their owner, so only use it on code you trust.");
  if (p.owner.r === false && (p.group.r || p.others.r)) out.push("The owner has fewer rights than group or others, which is unusual.");
  return out;
}

export function chmodCommand(p: Perms, path = "file"): string {
  return `chmod ${permsToOctal(p)} ${path}`;
}
