import { createElement, Fragment } from 'react'
import { translate } from './language.js'

/**
 * t() for a sentence with elements inside, so each language keeps its own word
 * order: tNodes('이 {proof}을 제시해 주세요', { proof: <strong>…</strong> }).
 */
export function tNodes(text, nodes) {
  return translate(text).split(/\{(\w+)\}/).map((part, index) => (
    createElement(Fragment, { key: index }, index % 2 ? nodes[part] : part)
  ))
}
