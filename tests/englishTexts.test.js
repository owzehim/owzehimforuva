import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cleanEnglishTexts, englishProgress, EVENT_TEXTS, eventInLanguage, hasText, PLACE_TEXTS, placeInLanguage, requiredText,
} from '../src/domain/englishTexts.js'
import { isZoomedIn, viewChanged } from '../src/lib/zoomIndicator.js'

const criteria = ['커피 맛', '와이파이', '조용함', '좌석'].map((label) => ({ label, icon: 'Coffee' }))
const place = {
  name: '서울 키친', map_label: '서울', description: '한식', address: 'Dam 1',
  texts_en: { name: 'Seoul Kitchen', review_criteria: ['Coffee', '', 'Quiet', ''] }, review_criteria: criteria,
}

test('an emptied rich-text box counts as no English', () => {
  for (const empty of ['', '  ', '<br>', '<b>&nbsp;</b>', null, undefined]) assert.equal(hasText(empty), false)
  assert.deepEqual(cleanEnglishTexts({ title: ' New Year ', location: '<br>', other: 'x' }, EVENT_TEXTS), { title: 'New Year' })
})

test('English members see the English texts, and Korean where there is none', () => {
  const event = { title: '신년회', location: '서울 키친', texts_en: { title: 'New Year Dinner' } }
  assert.equal(eventInLanguage(event, 'ko').title, '신년회')
  assert.equal(eventInLanguage(event, 'en').title, 'New Year Dinner')
  assert.equal(eventInLanguage(event, 'en').location, '서울 키친')
  assert.equal(eventInLanguage({ title: '신년회' }, 'en').title, '신년회')

  const shown = placeInLanguage(place, 'en')
  assert.equal(shown.name, 'Seoul Kitchen')
  assert.equal(shown.map_label, '서울')
  assert.equal(shown.registered_name, '서울 키친')
  assert.deepEqual(shown.review_criteria.map((entry) => entry.label), ['Coffee', '와이파이', 'Quiet', '좌석'])
  assert.equal(place.name, '서울 키친', 'the loaded place is not changed')
})

test('Korean members see the English text where there is no Korean', () => {
  const event = { title: '신년회', description: '<br>', location: null, texts_en: { title: 'New Year', description: 'Dinner', location: 'Dam' } }
  const shown = eventInLanguage(event, 'ko')
  assert.deepEqual([shown.title, shown.description, shown.location], ['신년회', 'Dinner', 'Dam'])
  const spot = placeInLanguage({ name: '서울 키친', map_label: '', description: '', texts_en: { map_label: 'Seoul', description: 'Korean food' } }, 'ko')
  assert.deepEqual([spot.description, spot.map_label], ['Korean food', ''])
})

test('event pictures follow the same rule as the texts', () => {
  const shown = (korean, english, language) =>
    eventInLanguage({ title: 'a', image_urls: korean, texts_en: { image_urls: english } }, language).image_urls
  assert.deepEqual([shown(['k'], ['e'], 'ko'), shown(['k'], ['e'], 'en')], [['k'], ['e']])
  assert.deepEqual([shown(['k'], undefined, 'en'), shown(['k'], [], 'en')], [['k'], ['k']])
  assert.deepEqual([shown([], ['e'], 'ko'), shown(null, ['e'], 'ko')], [['e'], ['e']])
  assert.equal(eventInLanguage({ title: 'a', image_urls: null }, 'en').image_urls, null)
})

test('a title typed in one language is enough', () => {
  assert.equal(requiredText({ title: '신년회', texts_en: { title: 'New Year' } }, 'title'), '신년회')
  assert.equal(requiredText({ title: ' ', texts_en: { title: ' New Year ' } }, 'title'), 'New Year')
  assert.equal(requiredText({ title: '' }, 'title'), '')
})

test('English review names are kept only for a place with its own names', () => {
  assert.deepEqual(cleanEnglishTexts(place.texts_en, PLACE_TEXTS, criteria).review_criteria, ['Coffee', '', 'Quiet', ''])
  assert.equal('review_criteria' in cleanEnglishTexts(place.texts_en, PLACE_TEXTS, null), false)
})

test('the count leaves out texts that are empty in both languages', () => {
  assert.deepEqual(englishProgress(place, PLACE_TEXTS), { done: 3, total: 7 })
  assert.deepEqual(englishProgress({ title: '', location: '' }, EVENT_TEXTS), { done: 0, total: 0 })
})

test('the zoom indicator stays away after zooming out, and for a tap while zoomed', () => {
  const view = (scale, offsetLeft = 0) => ({ scale, layoutWidth: 390, visibleWidth: 390 / scale, offsetLeft, offsetTop: 0 })
  assert.equal(isZoomedIn(view(1.06)), false)
  assert.equal(isZoomedIn({ ...view(1.5), visibleWidth: 390 }), false)
  assert.equal(isZoomedIn(view(1.5)), true)
  assert.equal(viewChanged(view(1.5), view(1.5)), false)
  assert.equal(viewChanged(view(1.5), view(1.5, 40)), true)
  assert.equal(viewChanged(view(1), view(1.5)), true)
})
