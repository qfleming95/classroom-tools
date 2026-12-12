/// <reference types="vite/client" />
import { ufliTexts } from './ufli-texts'
import generatedScenes from './generated-picture-scenes.json'
import { ufliSupplementalTexts } from './ufli-supplemental-texts'

type Scene = { end: number; src: string; alt: string }
export const scenesByText = new Map<string, Scene[]>()

const generatedImages = import.meta.glob<string>(['./pictures/ufli-*.webp', './pictures/lost-case-*.webp'], {
  eager: true, query: '?url', import: 'default',
})
type GeneratedPassage = {
  type: string
  title: string
  id: string
  scenes: { file: string; end: number; alt: string }[]
}
const illustratedPassages: GeneratedPassage[] = generatedScenes
for (const { type, title, id, scenes } of illustratedPassages) {
  const passages = type === 'original' ? ufliTexts : ufliSupplementalTexts
  const passage = passages.find((candidate) => candidate.id === id && candidate.title === title)
  if (!passage) continue
  scenesByText.set(passage.text, scenes.map(({ file, end, alt }) => ({
    end, alt, src: generatedImages['./pictures/' + file],
  })))
}
