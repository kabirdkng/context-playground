const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'before', 'by', 'do', 'for', 'from', 'has', 'have', 'how',
  'i', 'if', 'in', 'into', 'is', 'it', 'of', 'on', 'or', 'our', 'that', 'the', 'their', 'there', 'this',
  'to', 'was', 'we', 'what', 'when', 'which', 'who', 'will', 'with', 'would', 'you', 'your'
]);

const VALUE_TERMS = new Set(['amount', 'consideration', 'cost', 'fee', 'fees', 'price', 'pricing', 'total', 'value']);
const AGREEMENT_TERMS = ['agreement', 'buyer', 'seller', 'purchase', 'sale', 'ownership', 'installment', 'payment', 'schedule'];
const DISTRACTOR_TERMS = ['revenue', 'maintenance', 'operational', 'operations', 'monthly', 'hosting', 'gateway', 'consultation'];

function normalizeText(rawText) {
  return rawText
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\u0000/g, '')
    .trim();
}

function splitSentences(text) {
  const sentences = text.match(/[^.!?\n]+[.!?]?|\n+/g) || [];
  return sentences
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function significantTerms(text) {
  const terms = tokenize(text).filter((term) => !STOP_WORDS.has(term) && (term.length > 2 || /\d/.test(term)));
  return terms.length ? terms : tokenize(text);
}

function estimateTokens(text) {
  return Math.ceil(tokenize(text).length * 1.15);
}

function keywordOverlapScore(question, candidate) {
  const questionTerms = significantTerms(question);
  const questionTermSet = new Set(questionTerms);
  const candidateTerms = significantTerms(candidate);
  if (!questionTerms.length || !candidateTerms.length) {
    return 0;
  }

  let overlapWeight = 0;
  const seen = new Set();
  for (const term of candidateTerms) {
    if (questionTermSet.has(term) && !seen.has(term)) {
      overlapWeight += Math.min(term.length / 4, 2);
      seen.add(term);
    }
  }

  const phraseBoost = phraseMatchScore(question, candidate);
  const numericBoost = numericIntentScore(questionTerms, candidate);
  const valueLabelBoost = valueLabelMatchScore(question, candidate);
  const relevancePenalty = valueDistractorPenalty(question, candidate);

  return overlapWeight / Math.max(questionTerms.length, 1) + phraseBoost + numericBoost + valueLabelBoost - relevancePenalty;
}

function phraseMatchScore(question, candidate) {
  const terms = significantTerms(question);
  if (terms.length < 2) {
    return 0;
  }

  const candidateLower = candidate.toLowerCase();
  let matches = 0;
  for (let index = 0; index < terms.length - 1; index += 1) {
    const phrase = `${terms[index]} ${terms[index + 1]}`;
    if (candidateLower.includes(phrase)) {
      matches += 1;
    }
  }

  return matches * 0.18;
}

function numericIntentScore(questionTerms, candidate) {
  const asksForValue = questionTerms.some((term) => VALUE_TERMS.has(term));
  if (!asksForValue) {
    return 0;
  }

  const hasCurrency = /(?:₹|\$|€|£)|\b\d[\d,]*(?:\.\d+)?\b/.test(candidate);
  const hasValueLabel = /(consideration|amount|price|fee|fees|total|cost)/i.test(candidate);
  const hasTotalConsideration = /(total\s+sale\s+consideration|total\s+consideration)/i.test(candidate);

  if (hasTotalConsideration && hasCurrency) {
    return 2.25;
  }

  if (hasCurrency && hasValueLabel) {
    return 1.2;
  }

  if (hasCurrency) {
    return 0.75;
  }

  if (hasValueLabel) {
    return 0.05;
  }

  return 0;
}

function valueLabelMatchScore(question, candidate) {
  const label = extractQuestionValueLabel(question);
  if (!label) {
    return 0;
  }

  const candidateLower = candidate.toLowerCase();
  let score = 0;

  if (candidateLower.includes(label)) {
    score += 2.8;
  }

  if (label.includes('consideration')) {
    if (/(total\s+sale\s+consideration|total\s+consideration)/i.test(candidate)) {
      score += 2.7;
    }

    if (AGREEMENT_TERMS.some((term) => candidateLower.includes(term))) {
      score += 0.45;
    }
  }

  if (label.includes('development cost') && /total\s+development\s+cost/i.test(candidate)) {
    score += 1.8;
  }

  return score;
}

function valueDistractorPenalty(question, candidate) {
  const label = extractQuestionValueLabel(question);
  if (!label) {
    return 0;
  }

  const candidateLower = candidate.toLowerCase();
  const hasDistractor = DISTRACTOR_TERMS.some((term) => candidateLower.includes(term));
  const hasTargetLabel = candidateLower.includes(label);

  if (label.includes('consideration') && hasDistractor && !hasTargetLabel) {
    return 0.9;
  }

  if (label.includes('development cost') && hasDistractor && !/development\s+cost/i.test(candidate)) {
    return 0.7;
  }

  return 0;
}

function extractQuestionValueLabel(question) {
  const questionLower = question.toLowerCase();

  if (questionLower.includes('total development cost')) {
    return 'total development cost';
  }

  if (questionLower.includes('total sale consideration')) {
    return 'total sale consideration';
  }

  if (questionLower.includes('total consideration')) {
    return 'total consideration';
  }

  if (questionLower.includes('consideration value')) {
    return 'consideration value';
  }

  if (questionLower.includes('consideration')) {
    return 'consideration';
  }

  if (questionLower.includes('development cost')) {
    return 'development cost';
  }

  if (questionLower.includes('cost')) {
    return 'cost';
  }

  if (questionLower.includes('price')) {
    return 'price';
  }

  if (questionLower.includes('fee')) {
    return 'fee';
  }

  if (questionLower.includes('value')) {
    return 'value';
  }

  return '';
}

function pickEvidenceSentences(question, content, limit = 2) {
  const sentences = splitSentences(content);
  return sentences
    .map((sentence) => ({
      sentence,
      score: keywordOverlapScore(question, sentence)
    }))
    .sort((left, right) => right.score - left.score)
    .filter((entry, index, entries) => entries.findIndex((candidate) => candidate.sentence === entry.sentence) === index)
    .slice(0, limit)
    .map((entry) => entry.sentence);
}

module.exports = {
  normalizeText,
  splitSentences,
  tokenize,
  significantTerms,
  estimateTokens,
  keywordOverlapScore,
  pickEvidenceSentences,
  extractQuestionValueLabel
};