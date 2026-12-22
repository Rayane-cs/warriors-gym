import { gymInfo } from './gymInfo.js'

/**
 * Fallback content matching the exact GET /api/content response shape.
 * Used when the API is unreachable or during initial render.
 */
export const DEFAULT_CONTENT = {
  hours: [
    {
      key: 'sat',
      menClosed: false,
      slots: [
        { type: 'men', start: '07:00', end: '11:30' },
        { type: 'women', start: '12:00', end: '16:30' },
        { type: 'men', start: '16:30', end: '23:30' }
      ]
    },
    {
      key: 'sun',
      menClosed: false,
      slots: [
        { type: 'men', start: '07:00', end: '11:30' },
        { type: 'women', start: '12:00', end: '16:30' },
        { type: 'men', start: '16:30', end: '23:30' }
      ]
    },
    {
      key: 'mon',
      menClosed: false,
      slots: [
        { type: 'women', start: '08:00', end: '12:00' },
        { type: 'men', start: '12:00', end: '23:30' }
      ]
    },
    {
      key: 'tue',
      menClosed: false,
      slots: [
        { type: 'men', start: '07:00', end: '11:30' },
        { type: 'women', start: '12:00', end: '16:30' },
        { type: 'men', start: '16:30', end: '23:30' }
      ]
    },
    {
      key: 'wed',
      menClosed: false,
      slots: [
        { type: 'men', start: '07:00', end: '11:30' },
        { type: 'women', start: '12:00', end: '16:30' },
        { type: 'men', start: '16:30', end: '23:30' }
      ]
    },
    {
      key: 'thu',
      menClosed: false,
      slots: [
        { type: 'women', start: '08:00', end: '12:00' },
        { type: 'men', start: '12:00', end: '23:30' }
      ]
    },
    {
      key: 'fri',
      menClosed: true,
      slots: [
        { type: 'women', start: '14:00', end: '17:00' }
      ]
    }
  ],
  plans: [
    { id: '8', sessions: 8, standard: 2500, student: 2200, bestValue: false },
    { id: '12', sessions: 12, standard: 3000, student: 2600, bestValue: false },
    { id: '16', sessions: 16, standard: 3500, student: 3000, bestValue: true }
  ],
  registrationFee: 500,
  gymInfo: {
    address: {
      en: '66HP+92C Warriors gym, Ouled Fares 02000, Algeria',
      fr: gymInfo.address,
      ar: '66HP+92C ووريورز جيم، أولاد فارس 02000، الجزائر'
    },
    landmark: {
      en: '~1 km from Hassiba Benbouali University of Chlef',
      fr: gymInfo.landmark,
      ar: 'على بعد ~1 كم من جامعة حسيبة بن بوعلي بالشلف'
    },
    phoneDisplay: gymInfo.phoneDisplay,
    phoneHref: gymInfo.phoneHref,
    whatsappHref: gymInfo.whatsappHref || '',
    mapsUrl: gymInfo.links.maps,
    instagramUrl: gymInfo.links.instagram,
    facebookUrl: gymInfo.links.facebook,
    youtubeUrl: 'https://www.youtube.com/watch?v=z-18H6qlFbY'
  }
}
