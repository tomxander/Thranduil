/* Tranduil: profiles, as Search's (Profiles.swift): whole separate browsers, each with its own
 * spaces, sign-ins, history and bookmarks, in windows of their own. Firefox's own profiles do it
 * (its profile service, switched back on); unlike Search's, they don't share settings and passwords.
 * Until there is a second profile nothing about them shows but Settings' row; then the File menu has
 * Profile, and the column's foot the profile's badge, its first letter in a ring, which opens the
 * same list.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** More than one: only then does anything about profiles show (Profiles.several). */
export function several(list) {
  return (list?.length ?? 0) > 1;
}

/** The badge's letter: the name's first, in capitals (ProfileBadge). */
export function letter(name) {
  const first = String(name ?? "").trim()[0];
  return first ? first.toLocaleUpperCase() : "•";
}

/** The Profile menu: each profile, this one ticked, then New Profile… and Manage Profiles…
 *  (App.swift:106-118). */
export function entries(list, currentId) {
  return [
    ...list.map(profile => ({ label: profile.name, checked: profile.id == currentId, action: "open", profile })),
    { label: "-" },
    { label: "New Profile…", action: "new" },
    { label: "Manage Profiles…", action: "manage" },
  ];
}
