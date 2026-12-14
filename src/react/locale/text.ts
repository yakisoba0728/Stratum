// Helpers for the built-in text: an element in a text (a rolling count, a bold phrase) without JSX, and English plurals.
import { createElement, Fragment, type ReactNode } from "react";

export const frag = (...children: ReactNode[]) => createElement(Fragment, null, ...children);
export const plural = (n: number, one: string, other: string) => (n === 1 ? one : other);
