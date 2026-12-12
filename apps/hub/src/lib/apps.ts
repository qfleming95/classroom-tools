export type StandaloneApp = {
  kind: 'app'
  id: string
  name: string
  description: string
  href: string
  preview: string
  tags: string[]
  accent: string
}

export type HubEntry = StandaloneApp

const baseUrl = import.meta.env.BASE_URL
export const withBase = (path: string) => `${baseUrl}${path.replace(/^\/+/, '')}`

export const hubEntries: HubEntry[] = [
  {
    kind: 'app',
    id: 'class-clock',
    name: "ClassClock",
    description: "Visually show students the time and how much time is left in the current period.",
    href: withBase('class-clock/'),
    preview: withBase('images/ClassClock-screenshot.png'),
    tags: ['Classroom'],
    accent: '#7abd6e',
  },
  {
    kind: 'app',
    id: 'read-along-highlighter',
    name: "ReadAlong Highlighter",
    description: "Highlights text as someone reads.",
    href: withBase('read-along-highlighter/'),
    preview: withBase('images/ReadAlongHighlighter-screenshot.png'),
    tags: ['Classroom'],
    accent: '#5a9fe0',
  },
  {
    kind: 'app',
    id: 'class-group-shuffler',
    name: 'Class Group Shuffler',
    description: 'Shuffle class lists into balanced groups using attendance and pairing rules.',
    href: withBase('class-group-shuffler/'),
    preview: withBase('images/ClassGroupShuffler-preview.png'),
    tags: ['Classroom'],
    accent: '#6951a8',
  },
  {
    kind: 'app',
    id: 'numeracy-tools',
    name: 'Numeracy Tools',
    description: 'Play Numberle, solve Open Middle Math problems, and explore algebra, coordinates, and financial literacy.',
    href: withBase('numeracy-tools/'),
    preview: withBase('images/NumeracyTools-preview.svg'),
    tags: ['Math'],
    accent: '#1b8d98',
  },
  {
    kind: 'app',
    id: 'literacy-flashcards',
    name: 'Literacy Tools',
    description: 'Play Wordle and Connections, practise reading with flashcards, or build words on the UFLI Blending Board.',
    href: withBase('literacy-flashcards/'),
    preview: withBase('images/LiteracyFlashcards-screenshot.png'),
    tags: ['Classroom'],
    accent: '#cbbfa8',
  },
  {
    kind: 'app',
    id: 'de-tools',
    name: 'D.E. Tools',
    description: 'Fold paper airplanes and plan a drive through CityRoutes.',
    href: withBase('de-tools/'),
    preview: withBase('images/PaperAirplaneVisualizer-screenshot.png'),
    tags: ['Dev. Ed.'],
    accent: '#285d51',
  },
  {
    kind: 'app',
    id: 'book-of-questions',
    name: "Book of Questions",
    description: "Hundreds of conversation starters to better get to know someone.",
    href: withBase('book-of-questions/'),
    preview: withBase('images/BookOfQuestions-screenshot.png'),
    tags: ['Classroom'],
    accent: '#9f96ef',
  },
]

export const secondaryHubEntries: HubEntry[] = [
  {
    kind: 'app',
    id: 'launchpad-games',
    name: 'Launchpad Games',
    description: 'Play Whack-a-Mole, Snake, Reversi, Paint War, and Finger Twister.',
    href: withBase('launchpad-games/'),
    preview: withBase('images/LaunchpadPaintWar-screenshot.png'),
    tags: ['Dev. Ed.'],
    accent: '#ff4f91',
  },
  {
    kind: 'app',
    id: 'class-schedule-widget',
    name: 'Class Schedule Widget',
    description:
      'A detachable classroom schedule with live progress bars, quick editing controls, and a built-in timer panel.',
    href: withBase('class-schedule-widget/'),
    preview: withBase('images/ClassScheduleWidget-screenshot.png'),
    tags: ['Classroom'],
    accent: '#f19d5e',
  },
  {
    kind: 'app',
    id: 'fish-visualizer',
    name: 'Fish Visualizer',
    description:
      'An interactive prerequisite map of FISH skills. Explore dependencies, filter skills, and save your layout.',
    href: withBase('fish-visualizer/'),
    preview: withBase('images/FishVisualizer-screenshot.png'),
    tags: ['Dev. Ed.'],
    accent: '#4ea6b9',
  },
  {
    kind: 'app',
    id: 'oklch-visualizer',
    name: 'OKLCH Visualizer',
    description:
      'Generate equidistant palettes, inspect gamut-safe chroma paths, and map pitch ranges onto color spirals.',
    href: withBase('oklch-visualizer/'),
    preview: withBase('images/OKLCHVisualizer-screenshot.png'),
    tags: ['Classroom'],
    accent: '#4cc6ff',
  },
  {
    kind: 'app',
    id: 'rugby-play-visualizer',
    name: 'Rugby Play Visualizer',
    description:
      'Animate attacking rugby patterns with numbered jerseys, pass paths, branch choices, and mirrored field symmetry.',
    href: withBase('rugby-play-visualizer/'),
    preview: withBase('images/RugbyPlayVisualizer-screenshot.png'),
    tags: ['Sports'],
    accent: '#4c9855',
  },
]
