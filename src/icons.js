// Inline icons inherit their surrounding ink color.
const paths = {
  tape:'<path fill-rule="evenodd" d="M1 5h22v14H1zm2 2v2h18V7zm4 4a2.7 2.7 0 1 0 .01 0zm10 0a2.7 2.7 0 1 0 .01 0z"/>',
  arrows: '<path d="M1 3h6l7 9-7 9H1l7-9zm10 0h6l7 9-7 9h-6l7-9z"/>',
  back: '<path d="M22 10H9l5-5-3-3L1 12l10 10 3-3-5-5h13z"/>',
  sound: '<path d="M2 8h4l6-5v18l-6-5H2z"/><path d="M15 8a5 5 0 0 1 0 8m3-12a10 10 0 0 1 0 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  mute: '<path d="M1 8h4l6-5v18l-6-5H1zm12 1 2-2 3 3 3-3 2 2-3 3 3 3-2 2-3-3-3 3-2-2 3-3z"/>',
  expand:'<path d="M2 2h8v3H5v5H2zm20 0v8h-3V5h-5V2zM2 22v-8h3v5h5v3zm20 0h-8v-3h5v-5h3z"/>',
  shrink:'<path d="M10 10H2V7h5V2h3zm4 0V2h3v5h5v3zM10 14v8H7v-5H2v-3zm4 0h8v3h-5v5h-3z"/>',
  pause:'<path d="M5 3h5v18H5zm9 0h5v18h-5z"/>',
  bolt:'<path d="M12 1 1 14h9L7 24 23 9h-10l7-8z"/>',
  flag:'<path fill-rule="evenodd" d="M4 2h18l-3 14H4.5L3 23H0zm2.4 2-.7 3.3h4.5l-.7 3.3H5l-.7 3.3h4.5l.7-3.3H14l-.7 3.3h4.5l.7-3.3H14l.7-3.3h4.5l.7-3.3h-4.5l-.7 3.3h-4.5l.7-3.3z"/>',
  skate:'<path d="M4 1h8v5l-4 .3v1.5l4.9-.1 1.2 1.2-4 .7.4 1.5 5.2-.9C18 12 23 10 23 15H2V9zm-1 15h19v1.5H3z"/><circle cx="3" cy="20.5" r="2.1"/><circle cx="9" cy="20.5" r="2.1"/><circle cx="15" cy="20.5" r="2.1"/><circle cx="21" cy="20.5" r="2.1"/>',
  pad:'<path fill-rule="evenodd" d="M1 10Q2 3 8 5h8q6-2 7 5l1 7q0 6-6 1l-2-2H8l-2 2q-6 5-6-1zM5.4 8v2H3.2v2.2h2.2v2h2.2v-2h2V10h-2V8zM15 10.5a1.4 1.4 0 1 0 .01 0M19 8a1.4 1.4 0 1 0 .01 0"/>',
  star:'<path d="m12 0 3.4 7.3 8.2.9-6 5.9 1.5 8.1-7.1-4-7.1 4 1.5-8.1-6-5.9 8.2-.9z"/>',
  pin:'<path fill-rule="evenodd" d="M12 24S3 14.5 3 9a9 9 0 1 1 18 0c0 5.5-9 15-9 15zm0-19a4 4 0 1 0 .01 0z"/>',
}
export const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">${paths[name]}</svg>`
