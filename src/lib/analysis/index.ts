export {
  findBaseFormCandidates,
  matchingAdjectiveForm,
  matchingVerbForm,
  type BaseFormCandidate,
} from './base-forms'
export {
  detectTemplateCheck,
  type TemplateCheck,
} from './template-match'
export {
  dictionaryAdjectiveClass,
  dictionaryVerbClass,
  lookupDictionaryReadings,
  preloadPosDictionary,
  type DictionaryReading,
} from './pos-dictionary'
export {
  analyzeWordHint,
  type HintTranscription,
  type WordHint,
  type WordHintReading,
} from './word-hint'
export {
  lookupWordBase,
  lookupWordIdentity,
  normalizeWordReading,
  readingForWordBase,
  type WordBaseIdentity,
  type WordIdentity,
} from './word-identity'
export { lookupDerivedReading } from './reading-fallback'
export { type TextToken } from './text-tokens'
