import { CRITERIA_LABEL_MAX, normalizeReviewCriteria } from './reviewCriteria.js'

// English versions of the texts administrators type, stored in
// events.texts_en and restaurants.texts_en under the name of the column they
// translate. A text missing in one language is shown in the other.

export const EVENT_TEXTS = ['title', 'description', 'location', 'location_description']
export const PLACE_TEXTS = ['name', 'map_label', 'description', 'discount_info', 'discount_terms', 'one_line_review']

/** False for empty text, also when an emptied rich-text box left tags behind. */
export function hasText(value) {
  return typeof value === 'string' && value.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, '').trim() !== ''
}

function criteriaNames(texts) {
  const names = Array.isArray(texts?.review_criteria) ? texts.review_criteria : []
  return [0, 1, 2, 3].map((index) => (hasText(names[index]) ? names[index].trim().slice(0, CRITERIA_LABEL_MAX) : ''))
}

/** The texts to save: only the filled-in ones. reviewCriteria: the place's own 평가 항목, if any. */
export function cleanEnglishTexts(texts, fields, reviewCriteria = null) {
  const clean = {}
  fields.forEach((field) => {
    if (hasText(texts?.[field])) clean[field] = texts[field].trim()
  })
  const names = criteriaNames(texts)
  if (normalizeReviewCriteria(reviewCriteria) && names.some(Boolean)) clean.review_criteria = names
  return clean
}

/** How many of the item's texts have English: { done, total }. */
export function englishProgress(item, fields) {
  const texts = item.texts_en
  const used = fields.filter((field) => hasText(item[field]) || hasText(texts?.[field]))
  const custom = fields === PLACE_TEXTS && normalizeReviewCriteria(item.review_criteria)
  return {
    done: used.filter((field) => hasText(texts?.[field])).length + (custom ? criteriaNames(texts).filter(Boolean).length : 0),
    total: used.length + (custom ? custom.length : 0),
  }
}

/**
 * The title or name to save. Lists, check-ins and sheets read this column, so
 * one typed only in English is stored there too.
 */
export function requiredText(form, field) {
  if (hasText(form[field])) return form[field]
  return hasText(form.texts_en?.[field]) ? form.texts_en[field].trim() : ''
}

function inLanguage(item, fields, language) {
  const shown = { ...item }
  fields.forEach((field) => {
    const english = item.texts_en?.[field]
    if (hasText(english) && (language === 'en' || !hasText(item[field]))) shown[field] = english
  })
  return shown
}

export function eventInLanguage(event, language) {
  const shown = inLanguage(event, EVENT_TEXTS, language)
  // Pictures follow the same rule: the English ones are in texts_en.image_urls.
  const english = event.texts_en?.image_urls
  if (english?.length && (language === 'en' || !event.image_urls?.length)) shown.image_urls = english
  return shown
}

export function placeInLanguage(place, language) {
  // Without a Korean map label the map shows the place name, not the English label.
  if (language !== 'en') return inLanguage(place, PLACE_TEXTS.filter((field) => field !== 'map_label'), language)
  const shown = inLanguage(place, PLACE_TEXTS, language)
  // Google Maps searches for the name the place was registered with.
  shown.registered_name = place.name
  const custom = normalizeReviewCriteria(place.review_criteria)
  if (custom) {
    const names = criteriaNames(place.texts_en)
    shown.review_criteria = custom.map((entry, index) => ({ ...entry, label: names[index] || entry.label }))
  }
  return shown
}
