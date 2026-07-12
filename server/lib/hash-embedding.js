const { tokenize } = require('./text');

function hashToken(token, dimension) {
  let hash = 0;
  for (let index = 0; index < token.length; index += 1) {
    hash = (hash * 31 + token.charCodeAt(index)) >>> 0;
  }
  return hash % dimension;
}

function buildHashedEmbedding(text, dimension = 128) {
  const tokens = tokenize(text);
  const vector = new Array(dimension).fill(0);

  for (const token of tokens) {
    vector[hashToken(token, dimension)] += 1;
  }

  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  return vector.map((value) => value / magnitude);
}

function cosineSimilarity(left, right) {
  if (!left || !right || left.length !== right.length) {
    return 0;
  }

  let total = 0;
  for (let index = 0; index < left.length; index += 1) {
    total += left[index] * right[index];
  }

  return total;
}

module.exports = {
  buildHashedEmbedding,
  cosineSimilarity
};