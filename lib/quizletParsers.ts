/**
 * Parse Quizlet flashcard and test page HTML.
 * Strategy 1: embedded JSON (__NEXT_DATA__, etc.). Strategy 2: Cheerio DOM fallback.
 */
import * as cheerio from "cheerio";
import { htmlToText } from "./sanitize";

export type ParsedCard = {
  termHtml: string;
  definitionHtml: string;
  termText: string;
  definitionText: string;
  imageUrls: string[];
};

export type ParseFlashcardsResult = {
  title: string | null;
  description: string | null;
  cards: ParsedCard[];
};

export type ParseTestResult = {
  distractorMap: Record<string, string[]>;
};

/** Extract JSON from script#__NEXT_DATA__ or script type="application/json" */
function extractNextData(html: string): unknown {
  const nextMatch = html.match(/<script\s+id="__NEXT_DATA__"\s+type="application\/json"\s*>([\s\S]*?)<\/script>/i);
  if (nextMatch) {
    try {
      return JSON.parse(nextMatch[1]);
    } catch {
      // ignore
    }
  }
  const ldMatch = html.match(/<script\s+type="application\/ld\+json"\s*>([\s\S]*?)<\/script>/i);
  if (ldMatch) {
    try {
      return JSON.parse(ldMatch[1]);
    } catch {
      // ignore
    }
  }
  return null;
}

/** Recursively find objects that look like a card: have term/definition or word/definition or side1/side2 */
function findCardLikeObjects(obj: unknown, out: Array<{ term: string; definition: string; termHtml?: string; definitionHtml?: string; imageUrls?: string[] }>, seen: Set<unknown>): void {
  if (obj === null || typeof obj !== "object" || seen.has(obj)) return;
  seen.add(obj);
  const o = obj as Record<string, unknown>;
  const keys = Object.keys(o);
  const hasTerm = keys.some((k) => /term|word|side1|prompt|front/i.test(k));
  const hasDef = keys.some((k) => /definition|side2|answer|back/i.test(k));
  if (hasTerm && hasDef) {
    const termKey = keys.find((k) => /term|word|side1|prompt|front/i.test(k))!;
    const defKey = keys.find((k) => /definition|side2|answer|back/i.test(k))!;
    let term = String(o[termKey] ?? "").trim();
    let definition = String(o[defKey] ?? "").trim();
    const termHtml = typeof o[termKey] === "string" ? o[termKey] as string : term;
    const definitionHtml = typeof o[defKey] === "string" ? o[defKey] as string : definition;
    if (term || definition) {
      const imageUrls: string[] = [];
      for (const k of keys) {
        const v = o[k];
        if (k.toLowerCase().includes("image") && typeof v === "string" && /^https?:\/\//i.test(v)) imageUrls.push(v);
        if (Array.isArray(v)) for (const item of v) if (typeof item === "string" && /^https?:\/\//i.test(item)) imageUrls.push(item);
      }
      out.push({ term, definition, termHtml, definitionHtml, imageUrls });
    }
  }
  if (Array.isArray(o)) {
    for (const item of o) findCardLikeObjects(item, out, seen);
  } else {
    for (const v of Object.values(o)) findCardLikeObjects(v, out, seen);
  }
}

/** Extract set title and description from __NEXT_DATA__ */
function extractSetMeta(data: unknown): { title: string | null; description: string | null } {
  const anyData = data as any;
  const props = anyData?.props;
  const pageProps = props?.pageProps;
  const set = pageProps?.set;
  const title = (set?.title ?? pageProps?.title ?? anyData?.title) as string | undefined;
  const description = (set?.description ?? pageProps?.description ?? anyData?.description) as
    | string
    | undefined;
  return {
    title: title != null ? String(title).trim() || null : null,
    description: description != null ? String(description).trim() || null : null,
  };
}

/** Get studiable items from Quizlet __NEXT_DATA__ (common shape) */
function getStudiableItems(
  data: unknown
): Array<{
  term?: string;
  definition?: string;
  word?: string;
  definitionHtml?: string;
  termHtml?: string;
  imageUrls?: string[];
}> {
  const anyData = data as any;
  const props = anyData?.props;
  const pageProps = props?.pageProps;
  const set = pageProps?.set;
  const items = (set?.studiableItems ??
    set?.terms ??
    pageProps?.studiableItems ??
    pageProps?.terms) as unknown[] | undefined;
  if (Array.isArray(items) && items.length > 0)
    return items as Array<{
      term?: string;
      definition?: string;
      word?: string;
      definitionHtml?: string;
      termHtml?: string;
      imageUrls?: string[];
    }>;
  return [];
}

export function parseFlashcardsHTML(html: string): ParseFlashcardsResult {
  const cards: ParsedCard[] = [];
  const data = extractNextData(html);
  let title: string | null = null;
  let description: string | null = null;

  if (data) {
    const meta = extractSetMeta(data);
    title = meta.title;
    description = meta.description;
    const studiable = getStudiableItems(data);
    if (studiable.length > 0) {
      for (const item of studiable) {
        const term = (item.term ?? item.word ?? "").trim();
        const definition = (item.definition ?? "").trim();
        const termHtml = (item.termHtml ?? item.term ?? item.word ?? "").trim();
        const definitionHtml = (item.definitionHtml ?? item.definition ?? "").trim();
        const imageUrls = Array.isArray(item.imageUrls) ? item.imageUrls : (item as Record<string, unknown>).image ? [(item as Record<string, unknown>).image as string].filter(Boolean) : [];
        if (term || definition || termHtml || definitionHtml) {
          cards.push({
            termHtml: termHtml || term,
            definitionHtml: definitionHtml || definition,
            termText: htmlToText(termHtml || term),
            definitionText: htmlToText(definitionHtml || definition),
            imageUrls: imageUrls.filter((u): u is string => typeof u === "string" && /^https?:\/\//i.test(u)),
          });
        }
      }
    }
    if (cards.length === 0) {
      const found: Array<{ term: string; definition: string; termHtml?: string; definitionHtml?: string; imageUrls?: string[] }> = [];
      findCardLikeObjects(data, found, new Set());
      for (const f of found) {
        cards.push({
          termHtml: f.termHtml ?? f.term,
          definitionHtml: f.definitionHtml ?? f.definition,
          termText: htmlToText(f.termHtml ?? f.term),
          definitionText: htmlToText(f.definitionHtml ?? f.definition),
          imageUrls: f.imageUrls ?? [],
        });
      }
    }
  }

  if (cards.length === 0) {
    const $ = cheerio.load(html);
    const metaTitle = $("title").text().trim() || null;
    if (metaTitle && !title) title = metaTitle.replace(/\s*\|\s*Quizlet\s*$/i, "").trim() || null;
    const container = $("[class*='SetPage'], [class*='Flashcard'], [data-testid='set-page'], .SetPage, .SetPage-main").first();
    const candidates = container.length ? container.find("[class*='Card'], [class*='Term'], .SetPage-term").toArray() : $("[class*='card'], [class*='term']").toArray();
    const seen = new Set<string>();
    for (const el of candidates) {
      const $el = $(el);
      const text = $el.text().trim();
      if (text.length < 2 || seen.has(text)) continue;
      const children = $el.children().toArray();
      if (children.length >= 2) {
        const t = $(children[0]).html()?.trim() ?? $(children[0]).text().trim();
        const d = $(children[1]).html()?.trim() ?? $(children[1]).text().trim();
        if (t || d) {
          seen.add(t + "|" + d);
          const imgs = $el.find("img").map((_, e) => $(e).attr("src")).get().filter((u): u is string => !!u && /^https?:\/\//.test(u));
          cards.push({
            termHtml: t,
            definitionHtml: d,
            termText: htmlToText(t),
            definitionText: htmlToText(d),
            imageUrls: imgs,
          });
        }
      }
    }
    if (cards.length === 0) {
      const pairs = $("div, section, article").filter((_, e) => $(e).children().length === 2 && $(e).find("div, p").length >= 2).slice(0, 50).toArray();
      for (const el of pairs) {
        const $el = $(el);
        const first = $el.children().first();
        const second = first.next();
        const t = first.html()?.trim() ?? first.text().trim();
        const d = second.html()?.trim() ?? second.text().trim();
        if (t && d && t.length > 1 && d.length > 1 && !seen.has(t + "|" + d)) {
          seen.add(t + "|" + d);
          cards.push({
            termHtml: t,
            definitionHtml: d,
            termText: htmlToText(t),
            definitionText: htmlToText(d),
            imageUrls: $el.find("img").map((_, e) => $(e).attr("src")).get().filter((u): u is string => !!u && /^https?:\/\//.test(u)),
          });
        }
      }
    }
  }

  return { title, description, cards };
}

/** Build distractor map from test page: prompt text -> array of choice texts */
export function parseTestHTML(html: string): ParseTestResult {
  const distractorMap: Record<string, string[]> = {};
  const data = extractNextData(html);
  if (data) {
    const props = (data as Record<string, unknown>)?.props as Record<string, unknown> | undefined;
    const pageProps = props?.pageProps as Record<string, unknown> | undefined;
    const questions = (pageProps?.questions ?? pageProps?.testQuestions ?? props?.questions) as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(questions)) {
      for (const q of questions) {
        const prompt = (q.prompt ?? q.term ?? q.question ?? q.word ?? "").toString().trim();
        const choices = (q.choices ?? q.answers ?? q.options ?? q.distractors) as unknown[] | undefined;
        const correct = (q.correctAnswer ?? q.correct ?? q.answer) as string | undefined;
        if (!prompt) continue;
        let texts: string[] = [];
        if (Array.isArray(choices)) {
          texts = choices
            .map((c) => {
              if (typeof c === "string") return c;
              const obj = c as Record<string, unknown>;
              return (obj.text as string | undefined) ?? (obj.definition as string | undefined) ?? "";
            })
            .filter((t): t is string => typeof t === "string" && t.length > 0);
        }
        if (correct && !texts.includes(correct)) texts.push(correct);
        if (texts.length >= 2) distractorMap[prompt] = [...new Set(texts)];
      }
    }
    if (Object.keys(distractorMap).length === 0) {
      const found: Array<{ prompt: string; choices: string[] }> = [];
      function walk(obj: unknown, seen: Set<unknown>) {
        if (obj === null || typeof obj !== "object" || seen.has(obj)) return;
        seen.add(obj);
        const o = obj as Record<string, unknown>;
        if (o.prompt != null || o.question != null || o.term != null) {
          const prompt = String(o.prompt ?? o.question ?? o.term ?? "").trim();
          const choices = (o.choices ?? o.answers ?? o.options) as unknown[] | undefined;
          if (prompt && Array.isArray(choices) && choices.length >= 2) {
            found.push({ prompt, choices: choices.map((c) => String(c)).filter(Boolean) });
          }
        }
        for (const v of Object.values(o)) walk(v, seen);
      }
      walk(data, new Set());
      for (const f of found) distractorMap[f.prompt] = [...new Set(f.choices)];
    }
  }

  const $ = cheerio.load(html);
  if (Object.keys(distractorMap).length === 0) {
    $("[class*='question'], [class*='Question'], [data-testid='question']").each((_, el) => {
      const $el = $(el);
      const prompt = $el.find("[class*='prompt'], [class*='term'], [class*='question-text']").first().text().trim();
      const opts = $el.find("[class*='choice'], [class*='option'], [class*='answer']").map((__, e) => $(e).text().trim()).get().filter(Boolean);
      if (prompt && opts.length >= 2) distractorMap[prompt] = [...new Set(opts)];
    });
  }
  return { distractorMap };
}
