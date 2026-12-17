import { getTemplateById, TEMPLATE_REGISTRY } from './templates.js';
export function getPopulatedFamilies(content) {
    const families = [];
    if (content.questions.length > 0)
        families.push('mcq');
    if (content.pairs.length > 0)
        families.push('pairs');
    if (content.groups.length >= 2)
        families.push('groups');
    if (content.sequence.length >= 2)
        families.push('sequence');
    if (content.clozeItems.length > 0)
        families.push('cloze');
    if (content.wordItems.length > 0)
        families.push('words');
    if (content.diagramPoints.length >= 2)
        families.push('diagram');
    if (content.equations.length > 0)
        families.push('equations');
    if (content.speakingPrompts.length > 0)
        families.push('speaking');
    return families;
}
/**
 * Determines which templates can run immediately from an activity's existing content
 * using direct data or cross-family content transformation.
 */
export function getCompatibleTemplates(content) {
    const populated = new Set(getPopulatedFamilies(content));
    // Cross-family transform bridges:
    // mcq <-> pairs <-> words, sequence -> pairs/mcq, cloze -> mcq/words, speaking -> pairs/mcq
    const derivable = new Set(populated);
    if (populated.has('mcq')) {
        derivable.add('pairs');
        derivable.add('words');
        derivable.add('speaking');
        derivable.add('sequence');
        derivable.add('cloze');
    }
    if (populated.has('pairs')) {
        derivable.add('mcq');
        derivable.add('words');
        derivable.add('speaking');
        derivable.add('sequence');
        derivable.add('groups');
    }
    if (populated.has('words')) {
        derivable.add('pairs');
        derivable.add('mcq');
        derivable.add('speaking');
        derivable.add('sequence');
    }
    if (populated.has('sequence')) {
        derivable.add('pairs');
        derivable.add('mcq');
        derivable.add('cloze');
    }
    if (populated.has('groups')) {
        derivable.add('pairs');
        derivable.add('mcq');
    }
    if (populated.has('cloze')) {
        derivable.add('mcq');
        derivable.add('words');
        derivable.add('sequence');
    }
    if (populated.has('diagram')) {
        derivable.add('pairs');
        derivable.add('mcq');
    }
    if (populated.has('speaking')) {
        derivable.add('pairs');
        derivable.add('mcq');
    }
    return TEMPLATE_REGISTRY.filter((tpl) => tpl.compatibleFamilies.some((fam) => derivable.has(fam)));
}
export function isTemplateCompatible(content, targetTemplateId) {
    const compatible = getCompatibleTemplates(content);
    return compatible.some((t) => t.id === targetTemplateId);
}
/**
 * Ensures any target template receives usable items in its native content family,
 * transforming cleanly from whatever data the teacher authored.
 */
export function resolveContentForTemplate(content, targetTemplateId) {
    const tpl = getTemplateById(targetTemplateId);
    const cloned = {
        ...content,
        questions: [...content.questions],
        pairs: [...content.pairs],
        groups: content.groups.map((g) => ({ ...g, items: [...g.items] })),
        sequence: [...content.sequence],
        clozeItems: [...content.clozeItems],
        wordItems: [...content.wordItems],
        diagramPoints: [...content.diagramPoints],
        equations: [...content.equations],
        speakingPrompts: [...content.speakingPrompts],
    };
    if (tpl.primaryFamily === 'mcq' && cloned.questions.length === 0) {
        cloned.questions = deriveMcqFromContent(cloned);
    }
    if (tpl.primaryFamily === 'pairs' && cloned.pairs.length === 0) {
        cloned.pairs = derivePairsFromContent(cloned);
    }
    if (tpl.primaryFamily === 'words' && cloned.wordItems.length === 0) {
        cloned.wordItems = deriveWordsFromContent(cloned);
    }
    if (tpl.primaryFamily === 'groups' && cloned.groups.length < 2) {
        cloned.groups = deriveGroupsFromContent(cloned);
    }
    if (tpl.primaryFamily === 'sequence' && cloned.sequence.length < 2) {
        cloned.sequence = deriveSequenceFromContent(cloned);
    }
    if (tpl.primaryFamily === 'cloze' && cloned.clozeItems.length === 0) {
        cloned.clozeItems = deriveClozeFromContent(cloned);
    }
    if (tpl.primaryFamily === 'speaking' && cloned.speakingPrompts.length === 0) {
        cloned.speakingPrompts = deriveSpeakingFromContent(cloned);
    }
    if (tpl.primaryFamily === 'diagram' && cloned.diagramPoints.length === 0) {
        cloned.diagramPoints = deriveDiagramFromContent(cloned);
    }
    return cloned;
}
function deriveMcqFromContent(content) {
    if (content.pairs.length > 0) {
        const allMatches = content.pairs.map((p) => p.match);
        return content.pairs.map((p, idx) => {
            const distractors = allMatches.filter((m) => m !== p.match).slice(0, 3);
            while (distractors.length < 3) {
                distractors.push(`خيار ${distractors.length + 2}`);
            }
            const options = [p.match, ...distractors];
            return {
                id: `tr-mcq-${idx}-${p.id}`,
                prompt: p.term,
                options,
                correctIndex: 0,
                explanation: p.hint,
                imageUrl: p.imageUrl,
            };
        });
    }
    if (content.wordItems.length > 0) {
        const allWords = content.wordItems.map((w) => w.word);
        return content.wordItems.map((w, idx) => {
            const distractors = allWords.filter((other) => other !== w.word).slice(0, 3);
            while (distractors.length < 3) {
                distractors.push(`إجابة ${distractors.length + 2}`);
            }
            return {
                id: `tr-wmcq-${idx}-${w.id}`,
                prompt: w.clue,
                options: [w.word, ...distractors],
                correctIndex: 0,
            };
        });
    }
    if (content.diagramPoints.length > 0) {
        const allLabels = content.diagramPoints.map((d) => d.label);
        return content.diagramPoints.map((d, idx) => {
            const distractors = allLabels.filter((l) => l !== d.label).slice(0, 3);
            return {
                id: `tr-dmcq-${idx}-${d.id}`,
                prompt: d.hint ?? `حدّد العنصر رقم ${idx + 1}`,
                options: [d.label, ...distractors],
                correctIndex: 0,
                imageUrl: content.diagramImageUrl,
            };
        });
    }
    if (content.groups.length >= 2) {
        const groupNames = content.groups.map((g) => g.name);
        const items = [];
        content.groups.forEach((g, gIdx) => {
            g.items.forEach((item, iIdx) => {
                items.push({
                    id: `tr-gmcq-${gIdx}-${iIdx}`,
                    prompt: `إلى أي مجموعة ينتمي "${item}"؟`,
                    options: groupNames,
                    correctIndex: gIdx,
                });
            });
        });
        return items;
    }
    if (content.clozeItems.length > 0) {
        const allAns = content.clozeItems.map((c) => c.answers[0] ?? '').filter(Boolean);
        return content.clozeItems.map((c, idx) => {
            const target = c.answers[0] ?? 'الإجابة';
            const dist = [
                ...(c.distractors ?? []),
                ...allAns.filter((a) => a !== target),
            ].slice(0, 3);
            while (dist.length < 3)
                dist.push(`خيار ${dist.length + 2}`);
            return {
                id: `tr-cmcq-${idx}-${c.id}`,
                prompt: c.sentence,
                options: [target, ...dist],
                correctIndex: 0,
            };
        });
    }
    return [];
}
function derivePairsFromContent(content) {
    if (content.questions.length > 0) {
        return content.questions.map((q, idx) => ({
            id: `tr-pair-${idx}-${q.id}`,
            term: q.prompt,
            match: q.options[q.correctIndex] ?? q.options[0] ?? '',
            hint: q.explanation,
            imageUrl: q.imageUrl,
        }));
    }
    if (content.wordItems.length > 0) {
        return content.wordItems.map((w, idx) => ({
            id: `tr-wpair-${idx}-${w.id}`,
            term: w.word,
            match: w.clue,
        }));
    }
    if (content.diagramPoints.length > 0) {
        return content.diagramPoints.map((d, idx) => ({
            id: `tr-dpair-${idx}-${d.id}`,
            term: d.label,
            match: d.hint ?? `الموقع (${Math.round(d.x)}%, ${Math.round(d.y)}%)`,
        }));
    }
    if (content.sequence.length > 0) {
        return content.sequence.map((s, idx) => ({
            id: `tr-spair-${idx}-${s.id}`,
            term: s.dateOrStep ?? `الخطوة ${idx + 1}`,
            match: s.label,
            hint: s.detail,
        }));
    }
    return [];
}
function deriveWordsFromContent(content) {
    if (content.pairs.length > 0) {
        return content.pairs
            .map((p, idx) => ({
            id: `tr-word-${idx}-${p.id}`,
            word: p.term.trim().split(/\s+/).length <= 2 ? p.term.trim() : p.match.trim(),
            clue: p.term.trim().split(/\s+/).length <= 2 ? p.match : p.term,
        }))
            .filter((w) => w.word.length >= 2 && w.word.length <= 22);
    }
    if (content.questions.length > 0) {
        return content.questions
            .map((q, idx) => ({
            id: `tr-qword-${idx}-${q.id}`,
            word: (q.options[q.correctIndex] ?? '').trim(),
            clue: q.prompt,
        }))
            .filter((w) => w.word.length >= 2 && w.word.length <= 22);
    }
    if (content.clozeItems.length > 0) {
        return content.clozeItems
            .map((c, idx) => ({
            id: `tr-cword-${idx}-${c.id}`,
            word: (c.answers[0] ?? '').trim(),
            clue: c.sentence,
        }))
            .filter((w) => w.word.length >= 2 && w.word.length <= 22);
    }
    return [];
}
function deriveGroupsFromContent(content) {
    if (content.pairs.length >= 2) {
        const firstHalf = content.pairs.slice(0, Math.ceil(content.pairs.length / 2));
        const secondHalf = content.pairs.slice(Math.ceil(content.pairs.length / 2));
        return [
            { id: 'grp-1', name: 'المجموعة الأولى', items: firstHalf.map((p) => p.term) },
            { id: 'grp-2', name: 'المجموعة الثانية', items: secondHalf.map((p) => p.term) },
        ];
    }
    return [];
}
function deriveSequenceFromContent(content) {
    if (content.pairs.length >= 2) {
        return content.pairs.map((p, idx) => ({
            id: `tr-seq-${idx}-${p.id}`,
            label: p.term,
            dateOrStep: `${idx + 1}`,
            detail: p.match,
        }));
    }
    if (content.questions.length >= 2) {
        return content.questions.map((q, idx) => ({
            id: `tr-qseq-${idx}-${q.id}`,
            label: q.options[q.correctIndex] ?? q.prompt,
            dateOrStep: `س${idx + 1}`,
            detail: q.prompt,
        }));
    }
    return [];
}
function deriveClozeFromContent(content) {
    if (content.questions.length > 0) {
        return content.questions.map((q, idx) => ({
            id: `tr-cloze-${idx}-${q.id}`,
            sentence: `${q.prompt} — ___`,
            answers: [q.options[q.correctIndex] ?? ''],
            distractors: q.options.filter((_, i) => i !== q.correctIndex),
        }));
    }
    return [];
}
function deriveSpeakingFromContent(content) {
    if (content.questions.length > 0) {
        return content.questions.map((q, idx) => ({
            id: `tr-spk-${idx}-${q.id}`,
            prompt: q.prompt,
            sampleResponse: q.options[q.correctIndex],
            keywords: q.options,
        }));
    }
    if (content.pairs.length > 0) {
        return content.pairs.map((p, idx) => ({
            id: `tr-pspk-${idx}-${p.id}`,
            prompt: `اشرح مفهوم "${p.term}" بأسلوبك الخاص.`,
            sampleResponse: p.match,
        }));
    }
    return [];
}
function deriveDiagramFromContent(content) {
    if (content.pairs.length >= 2) {
        return content.pairs.slice(0, 6).map((p, idx) => ({
            id: `tr-diag-${idx}-${p.id}`,
            label: p.term,
            x: 18 + ((idx * 24) % 68),
            y: 25 + (idx >= 3 ? 42 : 0),
            hint: p.match,
        }));
    }
    return [];
}
export function createEmptyContent(primaryFamily = 'mcq') {
    return {
        primaryFamily,
        questions: [],
        pairs: [],
        groups: [],
        sequence: [],
        clozeItems: [],
        wordItems: [],
        diagramPoints: [],
        equations: [],
        speakingPrompts: [],
    };
}
