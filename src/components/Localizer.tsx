"use client";

import { useEffect, useState } from "react";
import { translateToArabic } from "@/lib/i18n/ar";
import {
  applyDocumentLanguage,
  LANGUAGE_KEY,
  readStoredLanguage,
  persistLanguage,
  type Language,
} from "@/lib/i18n/language";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "TEXTAREA"]);
const ATTRS = ["placeholder", "aria-label", "title", "alt", "label"] as const;

const textState = new WeakMap<Text, { source: string; shown: string; lang: Language }>();
const attrState = new WeakMap<Element, Map<string, { source: string; shown: string; lang: Language }>>();

let currentLanguage: Language = "en";
let observer: MutationObserver | null = null;
const listeners = new Set<(lang: Language) => void>();

function inSkipped(el: Element | null): boolean {
  let node = el;
  while (node) {
    if (SKIP_TAGS.has(node.tagName)) return true;
    if (node.getAttribute("data-no-i18n") === "true") return true;
    node = node.parentElement;
  }
  return false;
}

function translateNode(text: Text): void {
  const parent = text.parentElement;
  if (!parent || inSkipped(parent)) return;
  const current = text.nodeValue ?? "";
  if (!current.trim()) return;
  let state = textState.get(text);
  if (!state || current !== state.shown) {
    state = { source: current, shown: current, lang: "en" };
  }
  if (currentLanguage === "ar") {
    const translated = translateToArabic(state.source);
    const next = translated ?? state.source;
    if (next !== current) text.nodeValue = next;
    textState.set(text, { ...state, shown: next, lang: "ar" });
  } else {
    if (state.source !== current) text.nodeValue = state.source;
    textState.set(text, { ...state, shown: state.source, lang: "en" });
  }
}

function translateAttrs(el: Element): void {
  if (inSkipped(el)) return;
  let map = attrState.get(el);
  if (!map) {
    map = new Map();
    attrState.set(el, map);
  }
  for (const attr of ATTRS) {
    const current = el.getAttribute(attr);
    if (current === null || !current.trim()) continue;
    let state = map.get(attr);
    if (!state || current !== state.shown) {
      state = { source: current, shown: current, lang: "en" };
    }
    if (currentLanguage === "ar") {
      const next = translateToArabic(state.source) ?? state.source;
      if (next !== current) el.setAttribute(attr, next);
      map.set(attr, { ...state, shown: next, lang: "ar" });
    } else {
      if (current !== state.source) el.setAttribute(attr, state.source);
      map.set(attr, { ...state, shown: state.source, lang: "en" });
    }
  }
}

function translateTree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    translateNode(root as Text);
    return;
  }
  if (!(root instanceof Element) && !(root instanceof Document)) return;
  if (root instanceof Element && inSkipped(root)) return;
  if (root instanceof Element) translateAttrs(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        if (SKIP_TAGS.has(el.tagName) || el.getAttribute("data-no-i18n") === "true") {
          return NodeFilter.FILTER_REJECT;
        }
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) translateNode(node as Text);
    else if (node.nodeType === Node.ELEMENT_NODE) translateAttrs(node as Element);
    node = walker.nextNode();
  }
}

function coreTitle(title: string): { prefix: string; suffix: string } {
  if (title.endsWith(" · CreaseOS")) return { prefix: title.slice(0, -10), suffix: " · CreaseOS" };
  return { prefix: title, suffix: "" };
}

function translateDocumentMeta(lang: Language): void {
  const ds = document.documentElement.dataset;
  if (lang === "en") {
    if (ds.metaBaseTitle) document.title = ds.metaBaseTitle;
    const desc = document.querySelector('meta[name="description"]');
    if (desc && ds.metaBaseDescription !== undefined) desc.setAttribute("content", ds.metaBaseDescription);
    return;
  }
  const title = document.title;
  if (title !== ds.metaShownTitle) {
    ds.metaBaseTitle = title;
    const { prefix, suffix } = coreTitle(title);
    const translated = translateToArabic(prefix) ?? prefix;
    const next = `${translated}${suffix}`;
    ds.metaShownTitle = next;
    if (next !== title) document.title = next;
  }
  const desc = document.querySelector('meta[name="description"]');
  if (desc) {
    const content = desc.getAttribute("content") ?? "";
    if (content !== ds.metaShownDescription) {
      ds.metaBaseDescription = content;
      const translated = translateToArabic(content) ?? content;
      ds.metaShownDescription = translated;
      if (translated !== content) desc.setAttribute("content", translated);
    }
  }
}

function syncMetaFromHead(): void {
  if (currentLanguage === "ar") {
    const ds = document.documentElement.dataset;
    const title = document.title;
    if (title !== ds.metaShownTitle) {
      const { prefix, suffix } = coreTitle(title);
      const translated = translateToArabic(prefix);
      if (translated) {
        const next = `${translated}${suffix}`;
        ds.metaShownTitle = next;
        document.title = next;
      } else {
        ds.metaShownTitle = title;
      }
    }
  }
}

function setLanguageInternal(lang: Language, persist = true): void {
  currentLanguage = lang;
  applyDocumentLanguage(lang);
  if (persist) persistLanguage(lang);
  document.documentElement.dataset.metaShownTitle = "";
  document.documentElement.dataset.metaShownDescription = "";
  if (observer) observer.disconnect();
  try {
    translateTree(document.body);
    translateDocumentMeta(lang);
  } finally {
    if (observer) observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
  }
  listeners.forEach((listener) => listener(lang));
}

export function setLanguage(lang: Language): void {
  setLanguageInternal(lang, true);
}

export function useLanguage(): [Language, (lang: Language) => void] {
  const [lang, set] = useState<Language>(currentLanguage);
  useEffect(() => {
    const listener = (next: Language) => set(next);
    listeners.add(listener);
    set(currentLanguage);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return [lang, (next) => setLanguage(next)];
}

export default function Localizer() {
  useEffect(() => {
    currentLanguage = readStoredLanguage();
    setLanguageInternal(currentLanguage, false);
    observer = new MutationObserver((mutations) => {
      if (observer) observer.disconnect();
      try {
        for (const mutation of mutations) {
          if (mutation.type === "characterData") {
            translateNode(mutation.target as Text);
          } else if (mutation.type === "attributes") {
            translateAttrs(mutation.target as Element);
          } else {
            mutation.addedNodes.forEach((node) => translateTree(node));
          }
        }
      } finally {
        if (observer) observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
    const headObserver = new MutationObserver(syncMetaFromHead);
    headObserver.observe(document.head, { childList: true, subtree: true, characterData: true });
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LANGUAGE_KEY) return;
      const lang = event.newValue === "ar" ? "ar" : "en";
      currentLanguage = lang;
      setLanguageInternal(lang, false);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      observer?.disconnect();
      observer = null;
      headObserver.disconnect();
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return null;
}
