import { useCallback, useEffect, useRef, useState } from 'react'
import { shakeElement } from '../lib/fieldShake'

/** Shakes the box each time it gets an error; `attempt` restarts it for the same error. */
export function useFieldShake(error, attempt) {
  const boxRef = useRef(null)
  useEffect(() => {
    if (error) shakeElement(boxRef.current)
  }, [error, attempt])
  return boxRef
}

/**
 * The error of one form box, as [text, setText, boxRef]. Give the box boxRef,
 * INVALID_FIELD_CLASS while there is a text, and show the text with FieldError.
 * `focus` also puts the cursor in the box, for a save button far away from it.
 */
export function useFieldError({ focus = false } = {}) {
  const [{ text, attempt }, setState] = useState({ text: '', attempt: 0 })
  const boxRef = useFieldShake(text, attempt)
  const setText = useCallback((next) => setState((current) => (
    next || current.text ? { text: next, attempt: current.attempt + 1 } : current
  )), [])
  useEffect(() => {
    if (focus && text) boxRef.current?.focus()
  }, [focus, text, attempt, boxRef])
  return [text, setText, boxRef]
}
