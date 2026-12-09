import UserSchema from "../schemas/userSchema.js";
import UserLoginSchema from "../schemas/userLoginSchema.js";
import Sanitizer from "../core/sanitizer.js";
import Validator from "../core/validator.js";
import bcrypt from "bcryptjs";

class User {
  static process(data, schema) {
    const sanitized = Sanitizer.sanitize(
      data,
      schema.rules
    );

    const validation = Validator.validate(
      sanitized,
      schema
    );

    return {
      data: sanitized,
      ...validation
    };
  }

  static async hashPassword(password) {
    return await bcrypt.hash(password, 12);
  }

  static async verifyPassword(password, hash) {
    return await bcrypt.compare(password, hash);
  }

  static async prepare(data) {
    const result = this.process(data, UserSchema);

    if (!result.valid) {
      return result;
    }

    const password = await this.hashPassword(
      result.data.password
    );

    return {
      valid: true,
      errors: {},
      data: {
        ...result.data,
        password
      }
    };
  }

  static prepareLogin(data) {
    return this.process(data, UserLoginSchema);
  }
}

export default User;