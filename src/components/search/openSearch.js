export const OPEN_EVENT = 'kuraline:ara';

/** Her yerden aramayı açar (üst menüdeki düğme bunu çağırır). */
export function openSearch() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}
