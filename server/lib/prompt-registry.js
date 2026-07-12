const fs = require('fs');
const path = require('path');

class PromptRegistry {
  constructor(promptDir) {
    this.promptDir = promptDir;
    this.cache = new Map();
  }

  get(name) {
    if (this.cache.has(name)) {
      return this.cache.get(name);
    }

    const filePath = path.join(this.promptDir, `${name}.txt`);
    const prompt = fs.readFileSync(filePath, 'utf8').trim();
    this.cache.set(name, prompt);
    return prompt;
  }
}

module.exports = { PromptRegistry };