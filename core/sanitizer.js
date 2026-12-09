class Sanitizer {
  static sanitize(data, rules) {
    const sanitized = {};

    for (const [field, rule] of Object.entries(rules)) {
      if (data[field] !== undefined) {
        let value = data[field];

        if (rule.trim && typeof value === "string") {
          value = value.trim();
        }

        sanitized[field] = value;
      }
    }

    return sanitized;
  }
}

export default Sanitizer;
