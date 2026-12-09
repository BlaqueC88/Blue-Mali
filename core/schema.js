class Schema {
  constructor(rules) {
    this.rules = rules;
  }

  entries() {
    return Object.entries(this.rules);
  }
}

export default Schema;