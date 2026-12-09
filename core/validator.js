class Validator {
  static validate(data, schema) {
    const errors = {};

    for (const [field, rules] of schema.entries()) {
      const value = data[field];

      /*
      |--------------------------------------------------------------------------
      | Required
      |--------------------------------------------------------------------------
      */

      if (rules.required) {
        const error = this.validateRequired(
          value,
          field
        );

        if (error) {
          errors[field] = error;
          continue;
        }
      }

      /*
      |--------------------------------------------------------------------------
      | Type
      |--------------------------------------------------------------------------
      */

      if (
        rules.type &&
        value !== undefined &&
        value !== null
      ) {
        const error = this.validateType(
          value,
          rules.type,
          field
        );

        if (error) {
          errors[field] = error;
          continue;
        }
      }

      /*
      |--------------------------------------------------------------------------
      | Minimum length
      |--------------------------------------------------------------------------
      */

      if (
        rules.minLength &&
        value !== undefined &&
        value !== null
      ) {
        const error = this.validateMinLength(
          value,
          rules.minLength,
          field
        );

        if (error) {
          errors[field] = error;
          continue;
        }
      }

      /*
      |--------------------------------------------------------------------------
      | Maximum length
      |--------------------------------------------------------------------------
      */

      if (
        rules.maxLength &&
        value !== undefined &&
        value !== null
      ) {
        const error = this.validateMaxLength(
          value,
          rules.maxLength,
          field
        );

        if (error) {
          errors[field] = error;
          continue;
        }
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors
    };
  }


  // --------------------------------------------------------------------------
  // Helpers
  // --------------------------------------------------------------------------

  static validateRequired(
    value,
    field = "field"
  ) {
    if (value === undefined) {
      return `${field} is required`;
    }

    if (value === null) {
      return `${field} cannot be null`;
    }

    if (
      typeof value === "string" &&
      value.trim() === ""
    ) {
      return `${field} cannot be empty`;
    }

    if (
      Array.isArray(value) &&
      value.length === 0
    ) {
      return `${field} cannot be an empty array`;
    }

    if (
      typeof value === "object" &&
      value !== null &&
      Object.keys(value).length === 0
    ) {
      return `${field} cannot be an empty object`;
    }

    return null;
  }


  static validateType(
    value,
    type,
    field = "field"
  ) {
    if (
      type === "string" &&
      typeof value !== "string"
    ) {
      return `${field} must be a string`;
    }

    if (
      type === "number" &&
      typeof value !== "number"
    ) {
      return `${field} must be a number`;
    }

    if (
      type === "boolean" &&
      typeof value !== "boolean"
    ) {
      return `${field} must be a boolean`;
    }

    if (
      type === "array" &&
      !Array.isArray(value)
    ) {
      return `${field} must be an array`;
    }

    if (
      type === "object" &&
      (
        typeof value !== "object" ||
        value === null ||
        Array.isArray(value)
      )
    ) {
      return `${field} must be an object`;
    }

    return null;
  }


  static validateMinLength(
    value,
    minLength,
    field = "field"
  ) {
    if (
      typeof value !== "string" &&
      !Array.isArray(value)
    ) {
      return null;
    }

    if (value.length < minLength) {
      return `${field} must be at least ${minLength} characters long`;
    }

    return null;
  }


  static validateMaxLength(
    value,
    maxLength,
    field = "field"
  ) {
    if (
      typeof value !== "string" &&
      !Array.isArray(value)
    ) {
      return null;
    }

    if (value.length > maxLength) {
      return `${field} must be at most ${maxLength} characters long`;
    }

    return null;
  }
}

export default Validator;